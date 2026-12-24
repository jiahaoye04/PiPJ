"""Programa de apoyo de mentira para Linux: el de verdad, con las llamadas a Windows cambiadas
por X11. La conversación con la extensión y todas las cuentas son las del programa real.

Los atajos globales llegan por el fichero de PIPJ_ORDENES, una acción por línea.
"""

import ctypes
import ctypes.util
import os
import pathlib
import sys
import threading
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / "host"))

import pipj_host as ph  # noqa: E402

VID = ctypes.c_ulong
PTR = ctypes.c_void_p
x11 = ctypes.CDLL(ctypes.util.find_library("X11") or "libX11.so.6")
x11.XOpenDisplay.restype = PTR
x11.XDefaultRootWindow.restype = VID
x11.XDefaultRootWindow.argtypes = [PTR]
x11.XSetErrorHandler.argtypes = [PTR]
FALLO = ctypes.CFUNCTYPE(ctypes.c_int, PTR, PTR)(lambda _d, _e: 0)  # una ventana que ya no está
x11.XSetErrorHandler(ctypes.cast(FALLO, PTR))
pantalla = PTR(x11.XOpenDisplay(None))
raiz = x11.XDefaultRootWindow(pantalla)
cerrojo = threading.RLock()


class Atributos(ctypes.Structure):
    _fields_ = [("x", ctypes.c_int), ("y", ctypes.c_int), ("width", ctypes.c_int), ("height", ctypes.c_int),
                ("border_width", ctypes.c_int), ("depth", ctypes.c_int), ("visual", PTR), ("root", VID),
                ("class_", ctypes.c_int), ("bit_gravity", ctypes.c_int), ("win_gravity", ctypes.c_int),
                ("backing_store", ctypes.c_int), ("backing_planes", VID), ("backing_pixel", VID),
                ("save_under", ctypes.c_int), ("colormap", VID), ("map_installed", ctypes.c_int),
                ("map_state", ctypes.c_int), ("resto", ctypes.c_char * 64)]


def atributos(w):
    a = Atributos()
    with cerrojo:
        return a if x11.XGetWindowAttributes(pantalla, VID(w), ctypes.byref(a)) else None


def hijos():
    r, p, l, n = VID(), VID(), ctypes.POINTER(VID)(), ctypes.c_uint()
    with cerrojo:
        x11.XQueryTree(pantalla, VID(raiz), ctypes.byref(r), ctypes.byref(p), ctypes.byref(l), ctypes.byref(n))
        return [l[i] for i in range(n.value)]


def rect_de(w):
    a = atributos(w)
    return (a.x, a.y, a.x + a.width, a.y + a.height) if a else (0, 0, 0, 0)


def mover(w, x, y, ancho, alto):
    with cerrojo:
        x11.XMoveResizeWindow(pantalla, VID(w), x, y, ancho, alto)
        x11.XSync(pantalla, 0)


def mapear(w, si):
    with cerrojo:
        (x11.XMapWindow if si else x11.XUnmapWindow)(pantalla, VID(w))
        x11.XSync(pantalla, 0)


ph.rect_de = rect_de
ph.mover = mover
ph.existe = lambda w: atributos(w) is not None
ph.visible = lambda w: bool((atributos(w) or Atributos()).map_state)
ph.esconder = lambda w: mapear(w, False)
ph.mostrar = lambda w: mapear(w, True)
ph.area_trabajo = lambda w: rect_de(raiz)
ph.dpi_consciente = lambda: None
ph.log = lambda m: None


class Ventana(ph.Ventana):
    def identificar(self):
        e = self.esperado
        for w in hijos():
            l, t, r, b = rect_de(w)
            if e and abs(l - e["x"]) + abs(t - e["y"]) + abs(r - l - e["w"]) + abs(b - t - e["h"]) < 8:
                return w
        return None


class Atajos(ph.Atajos):
    def run(self):
        hechas = 0
        while True:
            try:
                lineas = pathlib.Path(os.environ["PIPJ_ORDENES"]).read_text().split("\n")[:-1]
            except OSError:
                lineas = []
            for accion in lineas[hechas:]:
                self.ejecutar(accion)
            hechas = len(lineas)
            time.sleep(0.05)

    def configurar(self, atajos, tamanos):
        self.tamanos.update(tamanos)
        ocupado = os.environ.get("PIPJ_OCUPADO")
        ph.enviar({"type": "estado", "registrados": [a for a in atajos if atajos[a] and a != ocupado],
                   "fallidos": [{"accion": ocupado, "atajo": atajos[ocupado], "motivo": "lo está usando otro programa"}] if ocupado else []})


ventana = Ventana()
atajos = Atajos(ventana)
atajos.start()
ANTIGUO = bool(os.environ.get("PIPJ_ANTIGUO"))  # como el de la 2.1: ni lo dice ni sabe ajustar
ph.enviar({"type": "hola", "version": "2.1.0"} if ANTIGUO else {"type": "hola", "version": ph.VERSION, "ajusta": True})
while True:
    msg = ph.leer_mensaje(sys.stdin.buffer)
    if msg is None:
        os._exit(0)
    if not (ANTIGUO and msg.get("type") == "pip-tamano"):
        ph.procesar(msg, ventana, atajos)
