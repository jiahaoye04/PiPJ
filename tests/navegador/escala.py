"""Pone la escala de la pantalla en Windows (100, 125, 150…) sin cerrar la sesión. Solo para las
pruebas automáticas en la nube: cambia la configuración del equipo en el que se ejecuta."""

import ctypes
import sys
import time

ESCALAS = (100, 125, 150, 175, 200)  # pasos desde la recomendada, que en la máquina es 100
SPI_SETLOGICALDPIOVERRIDE = 0x009F

user32 = ctypes.windll.user32
user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
pedida = int(sys.argv[1])
user32.SystemParametersInfoW(SPI_SETLOGICALDPIOVERRIDE, ESCALAS.index(pedida), None, 1)
time.sleep(2)
h, x, y = ctypes.c_void_p(), ctypes.c_uint(), ctypes.c_uint()
user32.MonitorFromWindow.restype = ctypes.c_void_p
mon = user32.MonitorFromWindow(None, 1)
ctypes.windll.shcore.GetDpiForMonitor(ctypes.c_void_p(mon), 0, ctypes.byref(x), ctypes.byref(y))
actual = round(x.value * 100 / 96)
print("Escala de la pantalla: %s %%" % actual)
sys.exit(0 if actual == pedida else 1)
