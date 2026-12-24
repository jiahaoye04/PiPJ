"""Pulsa un atajo global en Windows con el teclado del sistema. Solo para las pruebas
automáticas en la nube: no lo uses en un equipo en el que haya alguien trabajando."""

import ctypes
import sys
import time

CTRL, ALT = 0x11, 0x12
TECLAS = {"esconder": 0x50, "tam1": 0x31, "tam2": 0x32, "tam3": 0x33, "volMas": 0x26, "playPausa": 0x20}
EXTENDIDA, SOLTAR = 0x1, 0x2

vk = TECLAS[sys.argv[1]]
pulsar = ctypes.windll.user32.keybd_event
extra = EXTENDIDA if vk == 0x26 else 0
for codigo, marca in ((CTRL, 0), (ALT, 0), (vk, extra), (vk, extra | SOLTAR), (ALT, SOLTAR), (CTRL, SOLTAR)):
    pulsar(codigo, 0, marca, 0)
    time.sleep(0.03)
