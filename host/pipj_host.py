# -*- coding: utf-8 -*-
"""
PiPJ — programa de apoyo (native messaging host).

Lo arranca y lo cierra el navegador a través de la extensión PiPJ. Se encarga de
lo que una extensión no puede hacer:
  · registrar atajos globales (RegisterHotKey), que funcionan desde cualquier programa;
  · esconder / mostrar la ventana flotante (ShowWindow) y cambiarla de tamaño y de sitio,
    también sola cuando el siguiente vídeo tiene otra proporción (SetWindowPos).
El resto de órdenes (volumen, ±s, play/pausa) se reenvían a la extensión.

Solo biblioteca estándar + ctypes. Windows 10/11.
Protocolo: mensajes JSON con prefijo de 4 bytes (longitud, little endian) por stdin/stdout.
"""

import ctypes
import json
import math
import os
import re
import struct
import sys
import threading
import time

VERSION = "2.1.0"
DIR = os.path.dirname(os.path.abspath(__file__))
LOG = os.path.join(DIR, "pipj_host.log")


# ---------------------------------------------------------------- registro

def log(msg):
    try:
        if os.path.exists(LOG) and os.path.getsize(LOG) > 256 * 1024:
            os.replace(LOG, LOG + ".1")
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + str(msg) + "\n")
    except OSError:
        pass


# ---------------------------------------------------------------- atajos (texto -> mods, vk)

MOD_ALT, MOD_CONTROL, MOD_SHIFT, MOD_WIN, MOD_NOREPEAT = 0x1, 0x2, 0x4, 0x8, 0x4000

MODS = {
    "ctrl": MOD_CONTROL, "control": MOD_CONTROL,
    "alt": MOD_ALT,
    "shift": MOD_SHIFT, "mayus": MOD_SHIFT, "mayús": MOD_SHIFT,
    "win": MOD_WIN, "meta": MOD_WIN,
}

# Debe coincidir con PIPJ_TECLAS de extension/defaults.js
TECLAS = {
    "espacio": 0x20, "space": 0x20,
    "arriba": 0x26, "up": 0x26,
    "abajo": 0x28, "down": 0x28,
    "izquierda": 0x25, "left": 0x25,
    "derecha": 0x27, "right": 0x27,
    "inicio": 0x24, "home": 0x24,
    "fin": 0x23, "end": 0x23,
    "repag": 0x21, "pageup": 0x21,
    "avpag": 0x22, "pagedown": 0x22,
    "insert": 0x2D, "ins": 0x2D,
    "supr": 0x2E, "delete": 0x2E, "del": 0x2E,
    "más": 0xBB, "mas": 0xBB, "plus": 0xBB,
    "menos": 0xBD, "minus": 0xBD,
}

# Acciones que no deben repetirse al mantener pulsada la tecla
SIN_REPETIR = {"esconder", "tam1", "tam2", "tam3", "playPausa", "filtroOnOff"}


def parsear_atajo(texto):
    """'Ctrl+Alt+P' -> (mods, vk). None si está vacío. ValueError si no es válido."""
    partes = [p.strip().lower() for p in str(texto or "").split("+") if p.strip()]
    if not partes:
        return None
    mods = 0
    for p in partes[:-1]:
        if p not in MODS:
            raise ValueError("modificador desconocido: %s" % p)
        mods |= MODS[p]
    k = partes[-1]
    if len(k) == 1 and ("a" <= k <= "z" or "0" <= k <= "9"):
        vk = ord(k.upper())
    elif re.fullmatch(r"f([1-9]|1[0-9]|2[0-4])", k):
        vk = 0x6F + int(k[1:])
    elif k in TECLAS:
        vk = TECLAS[k]
    else:
        raise ValueError("tecla desconocida: %s" % k)
    if not mods:
        raise ValueError("falta un modificador")
    return mods, vk


# ---------------------------------------------------------------- protocolo

_lock_salida = threading.Lock()


def leer_mensaje(entrada):
    cab = entrada.read(4)
    if len(cab) < 4:
        return None
    n = struct.unpack("<I", cab)[0]
    datos = entrada.read(n)
    if len(datos) < n:
        return None
    return json.loads(datos.decode("utf-8"))


def codificar(obj):
    datos = json.dumps(obj, ensure_ascii=False).encode("utf-8")
    return struct.pack("<I", len(datos)) + datos


def enviar(obj):
    try:
        with _lock_salida:
            sys.stdout.buffer.write(codificar(obj))
            sys.stdout.buffer.flush()
    except (OSError, ValueError):
        os._exit(0)  # el navegador ha cerrado la tubería


# ---------------------------------------------------------------- tamaño y sitio (sin Windows)
#
# Todo en píxeles físicos. La ventana mide lo que el vídeo más un «marco»: los bordes y la barra
# de título y, si está abierta, la chuleta de teclas.

def redondear(x):
    return int(math.floor(x + 0.5))


def encajar(w, h, marco_w, marco_h, max_w, max_h):
    """Reduce la ventana hasta que quepa, sin que el vídeo pierda su proporción."""
    vw, vh = max(1, w - marco_w), max(1, h - marco_h)
    f = min(1.0, (max_w - marco_w) / vw, (max_h - marco_h) / vh)
    if f >= 1 or f <= 0:
        return min(w, max_w), min(h, max_h)
    return min(max_w, redondear(vw * f) + marco_w), min(max_h, redondear(vh * f) + marco_h)


def colocar(rect, area, w, h, ancla="esquina"):
    """Dónde queda una ventana que pasa a medir w × h. Devuelve (x, y).

    «esquina»: no se mueve la esquina más cercana a la del monitor, y nunca se sale del área de
    trabajo. «izquierda» o «derecha»: no se mueve ese borde (es la chuleta, que se abre al lado).
    """
    l, t, r, b = rect
    ml, mt, mr, mb = area
    if ancla == "izquierda":
        return l, t
    if ancla == "derecha":
        return r - w, t
    x = l if (l + r) / 2 < (ml + mr) / 2 else r - w
    y = t if (t + b) / 2 < (mt + mb) / 2 else b - h
    return max(min(x, mr - w), ml), max(min(y, mb - h), mt)


def tamano_rapido(pct, ancho_area, ratio, marco_w=0, marco_h=0, chuleta_w=0, min_w=0):
    """Tamaño de la ventana para que su lado largo ocupe el pct % del ancho del área de trabajo.

    El lado largo, y no siempre el ancho: con un vídeo vertical, el 33 % del ancho daría una
    ventana más alta que la pantalla. `min_w` es el ancho mínimo que admite el navegador.
    """
    largo = max(200, int(ancho_area * pct / 100)) - marco_w
    vw, vh = (largo, largo / ratio) if ratio >= 1 else (largo * ratio, largo)
    if vw < min_w:
        vw, vh = min_w, min_w / ratio
    return redondear(vw) + marco_w + chuleta_w, redondear(vh) + marco_h


def numero(x, por_defecto=0.0):
    try:
        n = float(x)
    except (TypeError, ValueError):
        return por_defecto
    return n if math.isfinite(n) else por_defecto


def leer_medidas(m):
    """Medidas que manda la extensión desde la 2.2. None si no vienen o no valen."""
    if not isinstance(m, dict):
        return None
    ratio = numero(m.get("ratio"))
    if not 0.05 < ratio < 20:
        return None
    return {"ratio": ratio, **{k: max(0, redondear(numero(m.get(k)))) for k in ("marcoW", "marcoH", "chuletaW", "minW")}}


# ---------------------------------------------------------------- Windows

if sys.platform == "win32":
    from ctypes import wintypes as wt

    user32 = ctypes.WinDLL("user32", use_last_error=True)
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

    WNDENUMPROC = ctypes.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)

    class MONITORINFO(ctypes.Structure):
        _fields_ = [("cbSize", wt.DWORD), ("rcMonitor", wt.RECT), ("rcWork", wt.RECT), ("dwFlags", wt.DWORD)]

    def _firma(fn, res, *args):
        fn.restype = res
        fn.argtypes = list(args)

    _firma(user32.EnumWindows, wt.BOOL, WNDENUMPROC, wt.LPARAM)
    _firma(user32.GetClassNameW, ctypes.c_int, wt.HWND, wt.LPWSTR, ctypes.c_int)
    _firma(user32.GetWindowTextW, ctypes.c_int, wt.HWND, wt.LPWSTR, ctypes.c_int)
    _firma(user32.GetWindowLongW, wt.LONG, wt.HWND, ctypes.c_int)
    _firma(user32.IsWindow, wt.BOOL, wt.HWND)
    _firma(user32.IsWindowVisible, wt.BOOL, wt.HWND)
    _firma(user32.ShowWindow, wt.BOOL, wt.HWND, ctypes.c_int)
    _firma(user32.SetWindowPos, wt.BOOL, wt.HWND, wt.HWND, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, wt.UINT)
    _firma(user32.GetWindowRect, wt.BOOL, wt.HWND, ctypes.POINTER(wt.RECT))
    _firma(user32.GetWindowThreadProcessId, wt.DWORD, wt.HWND, ctypes.POINTER(wt.DWORD))
    _firma(user32.MonitorFromWindow, wt.HMONITOR, wt.HWND, wt.DWORD)
    _firma(user32.GetMonitorInfoW, wt.BOOL, wt.HMONITOR, ctypes.POINTER(MONITORINFO))
    _firma(user32.RegisterHotKey, wt.BOOL, wt.HWND, ctypes.c_int, wt.UINT, wt.UINT)
    _firma(user32.UnregisterHotKey, wt.BOOL, wt.HWND, ctypes.c_int)
    _firma(user32.GetMessageW, ctypes.c_int, ctypes.POINTER(wt.MSG), wt.HWND, wt.UINT, wt.UINT)
    _firma(user32.PeekMessageW, wt.BOOL, ctypes.POINTER(wt.MSG), wt.HWND, wt.UINT, wt.UINT, wt.UINT)
    _firma(user32.PostThreadMessageW, wt.BOOL, wt.DWORD, wt.UINT, wt.WPARAM, wt.LPARAM)
    _firma(kernel32.GetCurrentThreadId, wt.DWORD)
    _firma(kernel32.OpenProcess, wt.HANDLE, wt.DWORD, wt.BOOL, wt.DWORD)
    _firma(kernel32.QueryFullProcessImageNameW, wt.BOOL, wt.HANDLE, wt.DWORD, wt.LPWSTR, ctypes.POINTER(wt.DWORD))
    _firma(kernel32.CloseHandle, wt.BOOL, wt.HANDLE)

GWL_EXSTYLE = -20
WS_EX_TOPMOST = 0x00000008
SW_HIDE, SW_SHOWNA = 0, 8
HWND_TOPMOST = -1
SWP_NOSIZE, SWP_NOMOVE, SWP_NOACTIVATE, SWP_SHOWWINDOW = 0x1, 0x2, 0x10, 0x40
MONITOR_DEFAULTTONEAREST = 2
PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
WM_QUIT, WM_HOTKEY, WM_APP_CONFIG = 0x0012, 0x0312, 0x8001

NAVEGADORES = {"brave.exe", "chrome.exe", "msedge.exe", "chromium.exe", "vivaldi.exe", "opera.exe"}
TITULOS_PIP = ("picture in picture", "picture-in-picture", "imagen en imagen",
               "imagen dentro de imagen", "imatge en imatge", "画中画")


def dpi_consciente():
    try:
        user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))  # per-monitor v2
    except (AttributeError, OSError):
        try:
            ctypes.windll.shcore.SetProcessDpiAwareness(2)
        except (AttributeError, OSError):
            pass


def clase_de(hwnd):
    b = ctypes.create_unicode_buffer(256)
    user32.GetClassNameW(hwnd, b, 256)
    return b.value


def titulo_de(hwnd):
    b = ctypes.create_unicode_buffer(512)
    user32.GetWindowTextW(hwnd, b, 512)
    return b.value


def rect_de(hwnd):
    r = wt.RECT()
    user32.GetWindowRect(hwnd, ctypes.byref(r))
    return r.left, r.top, r.right, r.bottom


def area_trabajo(hwnd):
    mon = user32.MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST)
    mi = MONITORINFO()
    mi.cbSize = ctypes.sizeof(MONITORINFO)
    user32.GetMonitorInfoW(mon, ctypes.byref(mi))
    w = mi.rcWork
    return w.left, w.top, w.right, w.bottom


def existe(hwnd):
    return bool(user32.IsWindow(hwnd))


def visible(hwnd):
    return bool(user32.IsWindowVisible(hwnd))


def esconder(hwnd):
    user32.ShowWindow(hwnd, SW_HIDE)


def mostrar(hwnd):
    user32.ShowWindow(hwnd, SW_SHOWNA)
    user32.SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0,
                        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW)


def mover(hwnd, x, y, w, h):
    # Sin SWP_SHOWWINDOW: si está escondida, cambia de tamaño sin aparecer.
    user32.SetWindowPos(hwnd, HWND_TOPMOST, x, y, w, h, SWP_NOACTIVATE)


def exe_de(hwnd):
    pid = wt.DWORD()
    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    h = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid.value)
    if not h:
        return ""
    try:
        buf = ctypes.create_unicode_buffer(1024)
        n = wt.DWORD(1024)
        if kernel32.QueryFullProcessImageNameW(h, 0, buf, ctypes.byref(n)):
            return os.path.basename(buf.value).lower()
    finally:
        kernel32.CloseHandle(h)
    return ""


# ---------------------------------------------------------------- ventana flotante

class Ventana:
    """Localiza y manipula la ventana flotante del navegador."""

    def __init__(self):
        self.lock = threading.Lock()
        self.hwnd = None
        self.abierta = False
        self.esperado = None  # rect físico informado por la extensión
        self.medidas = None  # proporción del vídeo y marcos (extensión 2.2 o posterior)
        self.pendiente = None  # tamaño pedido antes de encontrar la ventana

    def candidatos(self):
        res = []

        def cb(hwnd, _):
            try:
                if clase_de(hwnd) != "Chrome_WidgetWin_1":
                    return True
                if not user32.GetWindowLongW(hwnd, GWL_EXSTYLE) & WS_EX_TOPMOST:
                    return True
                l, t, r, b = rect_de(hwnd)
                if r - l < 120 or b - t < 70:
                    return True
                wl, wt_, wr, wb = area_trabajo(hwnd)
                if r - l >= 0.9 * (wr - wl) and b - t >= 0.9 * (wb - wt_):
                    return True  # pantalla completa, no es la flotante
                if exe_de(hwnd) not in NAVEGADORES:
                    return True
                res.append((hwnd, (l, t, r, b), titulo_de(hwnd).lower(), bool(user32.IsWindowVisible(hwnd))))
            except Exception as e:  # noqa: BLE001
                log("candidatos: %r" % e)
            return True

        user32.EnumWindows(WNDENUMPROC(cb), 0)
        return res

    def identificar(self):
        cands = self.candidatos()
        if not cands:
            return None
        esp = self.esperado

        def coste(c):
            _, (l, t, r, b), tit, _visible = c
            p = 0.0
            if "pipj" in tit:
                p -= 1e6
            elif any(s in tit for s in TITULOS_PIP):
                p -= 5e5
            if esp:
                p += abs((l + r) / 2 - (esp["x"] + esp["w"] / 2)) + abs((t + b) / 2 - (esp["y"] + esp["h"] / 2))
                p += abs((r - l) - esp["w"]) + abs((b - t) - esp["h"])
            return p

        def aceptable(c):
            k = coste(c)
            if not c[3]:  # oculta (p. ej. escondida antes de reiniciar el programa): exigir coincidencia clara
                return k < 0 or (esp is not None and k < 60)
            return k < 0 or (esp is not None and k < 600) or sum(1 for x in cands if x[3]) == 1

        validos = [c for c in cands if aceptable(c)]
        return min(validos, key=coste)[0] if validos else None

    def obtener(self):
        with self.lock:
            if self.hwnd and existe(self.hwnd):
                return self.hwnd
            self.hwnd = None
            if not self.abierta:
                return None
            self.hwnd = self.identificar()
            if self.hwnd:
                log("ventana identificada: %s" % self.hwnd)
            return self.hwnd

    def abierta_en(self, rect, medidas=None):
        with self.lock:
            self.abierta, self.esperado, self.medidas = True, rect, medidas
            self.pendiente = None
            if self.hwnd and not existe(self.hwnd):
                self.hwnd = None
        # La ventana tarda un instante en aparecer: varios intentos.
        for retraso in (0.15, 0.5, 1.0, 2.0):
            t = threading.Timer(retraso, self.buscar)
            t.daemon = True
            t.start()

    def buscar(self):
        hwnd = self.obtener()
        if not hwnd:
            return
        with self.lock:
            pedido, self.pendiente = self.pendiente, None
        if pedido:
            self.redimensionar(**pedido)

    def cerrada(self):
        with self.lock:
            self.abierta, self.esperado, self.hwnd = False, None, None
            self.medidas = self.pendiente = None

    def actualizar(self, rect, medidas):
        with self.lock:
            self.esperado = rect or self.esperado
            self.medidas = medidas or self.medidas

    def esconder_mostrar(self):
        hwnd = self.obtener()
        if not hwnd:
            enviar({"type": "sin-ventana"})
            return
        if visible(hwnd):
            esconder(hwnd)
            enviar({"type": "escondido"})
        else:
            mostrar(hwnd)
            enviar({"type": "mostrado"})

    def tamano(self, pct):
        hwnd = self.obtener()
        if not hwnd:
            return
        l, t, r, b = rect_de(hwnd)
        ml, _, mr, _ = area_trabajo(hwnd)
        # Con una extensión anterior a la 2.2 no hay medidas: se conserva la forma de la ventana.
        m = self.medidas or {"ratio": (r - l) / (b - t) if r > l and b > t else 16 / 9,
                             "marcoW": 0, "marcoH": 0, "chuletaW": 0, "minW": 0}
        w, h = tamano_rapido(pct, mr - ml, m["ratio"], m["marcoW"], m["marcoH"], m["chuletaW"], m["minW"])
        self.aplicar(hwnd, w, h, m["marcoW"] + m["chuletaW"], m["marcoH"])

    def redimensionar(self, w, h, marco_w=0, marco_h=0):
        """Tamaño pedido por la extensión, marco incluido."""
        hwnd = self.obtener()
        if not hwnd:
            with self.lock:
                if self.abierta:  # recién abierta: se aplica en cuanto aparezca
                    self.pendiente = {"w": w, "h": h, "marco_w": marco_w, "marco_h": marco_h}
            return
        antes = rect_de(hwnd)
        self.aplicar(hwnd, w, h, marco_w, marco_h)
        l, t, r, b = rect_de(hwnd)
        log("ajuste: %s -> pedido %sx%s, queda %s" % (antes, w, h, (l, t, r, b)))
        enviar({"type": "ajustado", "w": r - l, "h": b - t})

    def ensanchar(self, mas, ancla):
        """Más o menos ancha sin mover el borde `ancla`: el vídeo se queda donde está."""
        hwnd = self.obtener()
        if not hwnd:
            return
        rect = rect_de(hwnd)
        w, h = rect[2] - rect[0] + mas, rect[3] - rect[1]
        if w >= 100:
            mover(hwnd, *colocar(rect, area_trabajo(hwnd), w, h, ancla), w, h)

    @staticmethod
    def aplicar(hwnd, w, h, marco_w, marco_h):
        rect, area = rect_de(hwnd), area_trabajo(hwnd)
        max_w, max_h = area[2] - area[0], area[3] - area[1]
        # El navegador puede poner su propio tope. Si recorta un lado, se reduce también el otro
        # para que no queden bandas. Se parte siempre del sitio original.
        for _ in range(2):
            w, h = encajar(w, h, marco_w, marco_h, max_w, max_h)
            mover(hwnd, *colocar(rect, area, w, h), w, h)
            l, t, r, b = rect_de(hwnd)
            if r - l >= w - 1 and b - t >= h - 1:
                return
            max_w, max_h = min(max_w, r - l), min(max_h, b - t)


# ---------------------------------------------------------------- atajos globales

class Atajos(threading.Thread):
    """Hilo con cola de mensajes propia: RegisterHotKey + GetMessage."""

    def __init__(self, ventana):
        super().__init__(daemon=True)
        self.ventana = ventana
        self.tid = None
        self.listo = threading.Event()
        self.pendiente = {}
        self.tamanos = {"tam1": 25, "tam2": 33, "tam3": 50}
        self.ids = {}
        self.lock = threading.Lock()

    def run(self):
        self.tid = kernel32.GetCurrentThreadId()
        msg = wt.MSG()
        user32.PeekMessageW(ctypes.byref(msg), None, 0, 0, 0)  # crea la cola
        self.listo.set()
        while True:
            r = user32.GetMessageW(ctypes.byref(msg), None, 0, 0)
            if r in (0, -1):
                break
            if msg.message == WM_HOTKEY:
                accion = self.ids.get(int(msg.wParam))
                if accion:
                    try:
                        self.ejecutar(accion)
                    except Exception as e:  # noqa: BLE001
                        log("atajo %s: %r" % (accion, e))
            elif msg.message == WM_APP_CONFIG:
                self.aplicar()
        self.desregistrar()

    def configurar(self, atajos, tamanos):
        with self.lock:
            self.pendiente = dict(atajos or {})
            for k, v in (tamanos or {}).items():
                try:
                    self.tamanos[k] = max(10, min(90, int(v)))
                except (TypeError, ValueError):
                    pass
        self.listo.wait()
        user32.PostThreadMessageW(self.tid, WM_APP_CONFIG, 0, 0)

    def parar(self):
        if self.tid:
            user32.PostThreadMessageW(self.tid, WM_QUIT, 0, 0)

    def desregistrar(self):
        for i in list(self.ids):
            user32.UnregisterHotKey(None, i)
        self.ids.clear()

    def aplicar(self):
        self.desregistrar()
        with self.lock:
            atajos = dict(self.pendiente)
        registrados, fallidos = [], []
        for i, (accion, texto) in enumerate(atajos.items(), start=1):
            try:
                par = parsear_atajo(texto)
            except ValueError as e:
                fallidos.append({"accion": accion, "atajo": texto, "motivo": "formato no válido (%s)" % e})
                continue
            if not par:
                continue
            mods, vk = par
            if accion in SIN_REPETIR:
                mods |= MOD_NOREPEAT
            if user32.RegisterHotKey(None, i, mods, vk):
                self.ids[i] = accion
                registrados.append(accion)
            else:
                fallidos.append({"accion": accion, "atajo": texto,
                                 "motivo": "lo está usando otro programa (¿otro navegador con PiPJ abierto?)"})
        log("atajos registrados=%s fallidos=%s" % (registrados, [f["atajo"] for f in fallidos]))
        enviar({"type": "estado", "registrados": registrados, "fallidos": fallidos})

    def ejecutar(self, accion):
        if accion == "esconder":
            self.ventana.esconder_mostrar()
        elif accion in self.tamanos:
            self.ventana.tamano(self.tamanos[accion])
        else:
            enviar({"type": "atajo", "accion": accion})


# ---------------------------------------------------------------- principal

def procesar(msg, ventana, atajos):
    tipo = msg.get("type")
    if tipo == "config":
        atajos.configurar(msg.get("atajos"), msg.get("tamanos"))
    elif tipo == "pip-abierto":
        ventana.abierta_en(msg.get("rect"), leer_medidas(msg.get("medidas")))
    elif tipo == "pip-rect":
        ventana.actualizar(msg.get("rect"), leer_medidas(msg.get("medidas")))
    elif tipo == "pip-tamano" and msg.get("mas") is not None:  # la chuleta: solo más o menos ancho
        if msg.get("ancla") in ("izquierda", "derecha"):
            ventana.ensanchar(redondear(numero(msg["mas"])), msg["ancla"])
    elif tipo == "pip-tamano":
        w, h = redondear(numero(msg.get("w"))), redondear(numero(msg.get("h")))
        if w >= 100 and h >= 60:
            ventana.redimensionar(w, h, max(0, redondear(numero(msg.get("marcoW")))),
                                  max(0, redondear(numero(msg.get("marcoH")))))
    elif tipo == "pip-cerrado":
        ventana.cerrada()


def main():
    import msvcrt
    msvcrt.setmode(sys.stdin.fileno(), os.O_BINARY)
    msvcrt.setmode(sys.stdout.fileno(), os.O_BINARY)
    dpi_consciente()
    log("inicio v%s (pid %s, args %s)" % (VERSION, os.getpid(), sys.argv[1:]))

    ventana = Ventana()
    atajos = Atajos(ventana)
    atajos.start()
    # «ajusta»: entiende pip-tamano. Un programa de apoyo anterior no lo dice y la extensión se apaña.
    enviar({"type": "hola", "version": VERSION, "ajusta": True})

    entrada = sys.stdin.buffer
    try:
        while True:
            try:
                msg = leer_mensaje(entrada)
            except ValueError:
                continue
            if msg is None:
                break  # el navegador se ha cerrado
            try:
                procesar(msg, ventana, atajos)
            except Exception as e:  # noqa: BLE001
                log("procesar %r: %r" % (msg, e))
    finally:
        atajos.parar()
        log("fin")
        os._exit(0)


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log("error fatal: %r" % e)
        raise
