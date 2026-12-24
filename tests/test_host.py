"""Pruebas del programa de apoyo que no necesitan Windows: python -m unittest"""

import io
import json
import pathlib
import re
import sys
import unittest
from unittest import mock

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "host"))

import pipj_host as ph  # noqa: E402

AREA = (0, 0, 1920, 1040)


class Atajos(unittest.TestCase):
    def test_validos(self):
        self.assertEqual(ph.parsear_atajo("Ctrl+Alt+P"), (ph.MOD_CONTROL | ph.MOD_ALT, ord("P")))
        self.assertEqual(ph.parsear_atajo(" ctrl + mayús + arriba "), (ph.MOD_CONTROL | ph.MOD_SHIFT, 0x26))
        self.assertEqual(ph.parsear_atajo("Win+F24"), (ph.MOD_WIN, 0x87))
        self.assertEqual(ph.parsear_atajo("Alt+0"), (ph.MOD_ALT, 0x30))

    def test_vacio_es_desactivado(self):
        for t in ("", None, "  "):
            self.assertIsNone(ph.parsear_atajo(t))

    def test_no_validos(self):
        for t in ("P", "Ctrl+Nada", "Hiper+P", "Ctrl+F25", "Ctrl+Ñ"):
            with self.subTest(t), self.assertRaises(ValueError):
                ph.parsear_atajo(t)

    def test_mismas_teclas_que_la_extension(self):
        js = (RAIZ / "extension" / "defaults.js").read_text(encoding="utf-8")
        bloque = re.search(r"PIPJ_TECLAS = \{(.*?)\n\};", js, re.S).group(1)
        codigos = dict(re.findall(r"'?([\wáéíóúñ]+)'?: \['(\w+)'", bloque))
        self.assertEqual(set(codigos), set(ph.TECLAS))
        # Los sinónimos lo son en los dos sitios
        for a in codigos:
            for b in codigos:
                self.assertEqual(codigos[a] == codigos[b], ph.TECLAS[a] == ph.TECLAS[b], (a, b))


class Version(unittest.TestCase):
    def test_la_misma_en_los_tres_sitios(self):
        manif = json.loads((RAIZ / "extension" / "manifest.json").read_text(encoding="utf-8"))["version"]
        js = re.search(r"PIPJ_VERSION = '([^']+)'", (RAIZ / "extension" / "defaults.js").read_text(encoding="utf-8")).group(1)
        self.assertEqual({manif, js, ph.VERSION}, {manif})


class Protocolo(unittest.TestCase):
    def test_ida_y_vuelta(self):
        msg = {"type": "atajo", "accion": "volMás", "n": 3}
        self.assertEqual(ph.leer_mensaje(io.BytesIO(ph.codificar(msg))), msg)

    def test_varios_seguidos_y_fin(self):
        e = io.BytesIO(ph.codificar({"a": 1}) + ph.codificar({"b": "ñ"}))
        self.assertEqual([ph.leer_mensaje(e) for _ in range(3)], [{"a": 1}, {"b": "ñ"}, None])

    def test_cortado_a_medias(self):
        datos = ph.codificar({"a": 1})
        self.assertIsNone(ph.leer_mensaje(io.BytesIO(datos[:2])))
        self.assertIsNone(ph.leer_mensaje(io.BytesIO(datos[:-1])))

    def test_json_malo_es_valueerror(self):
        with self.assertRaises(ValueError):
            ph.leer_mensaje(io.BytesIO(b"\x02\x00\x00\x00{x"))


class TamanoYSitio(unittest.TestCase):
    def dentro(self, x, y, w, h, area=AREA):
        self.assertGreaterEqual(x, area[0])
        self.assertGreaterEqual(y, area[1])
        self.assertLessEqual(x + w, area[2])
        self.assertLessEqual(y + h, area[3])

    def test_no_se_mueve_la_esquina_mas_cercana(self):
        w, h = 300, 500
        self.assertEqual(ph.colocar((1400, 700, 1900, 1000), AREA, w, h), (1600, 500))  # abajo a la derecha
        self.assertEqual(ph.colocar((20, 30, 520, 330), AREA, w, h), (20, 30))  # arriba a la izquierda
        self.assertEqual(ph.colocar((20, 700, 520, 1000), AREA, w, h), (20, 500))
        self.assertEqual(ph.colocar((1400, 30, 1900, 330), AREA, w, h), (1600, 30))

    def test_nunca_se_sale(self):
        areas = [AREA, (-1920, -200, 0, 840), (1920, 0, 5760, 2100)]
        for area in areas:
            ml, mt, mr, mb = area
            for x in range(ml - 200, mr, 311):
                for y in range(mt - 100, mb, 173):
                    for w, h in ((300, 900), (1500, 400), (3000, 3000)):
                        w2, h2 = ph.encajar(w, h, 8, 38, mr - ml, mb - mt)
                        self.dentro(*ph.colocar((x, y, x + 480, y + 300), area, w2, h2), w2, h2, area)

    def test_encajar_mantiene_la_proporcion_del_video(self):
        w, h = ph.encajar(1008, 1816, 8, 38, 1920, 1040)  # vertical de 1000 × 1778
        self.assertEqual(h, 1040)
        self.assertAlmostEqual((w - 8) / (h - 38), 1000 / 1778, delta=0.002)
        self.assertEqual(ph.encajar(488, 308, 8, 38, 1920, 1040), (488, 308))

    def test_ida_y_vuelta_deja_la_ventana_como_estaba(self):
        for l, t in ((1410, 730), (10, 10), (10, 730), (1410, 10)):
            r0 = (l, t, l + 488, t + 308)
            x, y = ph.colocar(r0, AREA, 278, 518)
            self.assertEqual(ph.colocar((x, y, x + 278, y + 518), AREA, 488, 308), (l, t))

    def test_chuleta_no_mueve_el_video(self):
        r = (1400, 700, 1900, 1000)
        self.assertEqual(ph.colocar(r, AREA, 740, 300, "izquierda"), (1400, 700))
        self.assertEqual(ph.colocar(r, AREA, 740, 300, "derecha"), (1160, 700))
        self.assertEqual(ph.colocar((1160, 700, 1900, 1000), AREA, 500, 300, "derecha"), (1400, 700))

    def test_tamano_rapido(self):
        # Horizontal: el ancho de la ventana es el porcentaje, y el vídeo no lleva bandas
        w, h = ph.tamano_rapido(25, 1920, 16 / 9, 8, 38)
        self.assertEqual(w, 480)
        self.assertAlmostEqual((w - 8) / (h - 38), 16 / 9, delta=0.01)
        # Vertical: lo mismo, pero de lado
        self.assertEqual(ph.tamano_rapido(25, 1920, 9 / 16, 0, 0), (270, 480))
        # Con la chuleta abierta, su ancho se suma aparte
        self.assertEqual(ph.tamano_rapido(25, 1920, 16 / 9, 8, 38, 240), (720, h))
        # El navegador no baja de un ancho mínimo
        self.assertEqual(ph.tamano_rapido(10, 1920, 0.5, 0, 0, 0, 240), (240, 480))

    def test_medidas_raras(self):
        for m in (None, 3, {}, {"ratio": "x"}, {"ratio": 0}, {"ratio": float("nan")}, {"ratio": 1e9}):
            self.assertIsNone(ph.leer_medidas(m))
        self.assertEqual(ph.leer_medidas({"ratio": 1.5, "marcoW": 8.4, "marcoH": -3, "chuletaW": None}),
                         {"ratio": 1.5, "marcoW": 8, "marcoH": 0, "chuletaW": 0, "minW": 0})


class Escritorio:
    """Un escritorio de mentira con una sola ventana, y con los topes que ponga el navegador."""

    def __init__(self, rect=(1410, 700, 1898, 1008), max_w=9999, max_h=9999):
        self.rect, self.visible, self.max, self.movimientos, self.enviado = rect, True, (max_w, max_h), 0, []

    def mover(self, _hwnd, x, y, w, h):
        self.movimientos += 1
        self.rect = (x, y, x + min(w, self.max[0]), y + min(h, self.max[1]))

    def poner(self, v):
        self.visible = v

    def parches(self):
        return mock.patch.multiple(
            ph, existe=lambda h: True, visible=lambda h: self.visible, rect_de=lambda h: self.rect,
            area_trabajo=lambda h: AREA, mover=self.mover, esconder=lambda h: self.poner(False),
            mostrar=lambda h: self.poner(True), enviar=self.enviado.append, log=lambda m: None)

    @property
    def tam(self):
        l, t, r, b = self.rect
        return r - l, b - t


class VentanaSimulada(unittest.TestCase):
    MEDIDAS = {"ratio": 16 / 9, "marcoW": 8, "marcoH": 38, "chuletaW": 0, "minW": 240}

    def montar(self, encontrada=True, **k):
        esc = Escritorio(**k)
        p = esc.parches()
        p.start()
        self.addCleanup(p.stop)
        v = ph.Ventana()
        v.identificar = lambda: 7 if encontrada else None
        with mock.patch.object(ph.threading, "Timer"):
            ph.procesar({"type": "pip-abierto", "rect": {}, "medidas": self.MEDIDAS}, v, None)
        return esc, v

    def test_vertical_y_vuelta(self):
        esc, v = self.montar()
        ph.procesar({"type": "pip-tamano", "w": 278, "h": 518, "marcoW": 8, "marcoH": 38}, v, None)
        self.assertEqual(esc.rect, (1620, 490, 1898, 1008))
        self.assertEqual(esc.enviado[-1], {"type": "ajustado", "w": 278, "h": 518})
        ph.procesar({"type": "pip-tamano", "w": 488, "h": 308, "marcoW": 8, "marcoH": 38}, v, None)
        self.assertEqual(esc.rect, (1410, 700, 1898, 1008))

    def test_escondida_se_ajusta_sin_aparecer(self):
        esc, v = self.montar()
        v.esconder_mostrar()
        ph.procesar({"type": "pip-tamano", "w": 278, "h": 518, "marcoW": 8, "marcoH": 38}, v, None)
        self.assertEqual((esc.visible, esc.tam), (False, (278, 518)))

    def test_si_el_navegador_pone_tope_no_quedan_bandas(self):
        esc, v = self.montar(max_h=832)
        ph.procesar({"type": "pip-tamano", "w": 578, "h": 1038, "marcoW": 8, "marcoH": 38}, v, None)
        w, h = esc.tam
        self.assertEqual(h, 832)
        self.assertAlmostEqual((w - 8) / (h - 38), 570 / 1000, delta=0.003)
        self.assertEqual(esc.rect[2:], (1898, 1008))

    def test_pedido_antes_de_encontrar_la_ventana(self):
        esc, v = self.montar(encontrada=False)
        ph.procesar({"type": "pip-tamano", "w": 278, "h": 518, "marcoW": 8, "marcoH": 38}, v, None)
        self.assertEqual(esc.movimientos, 0)
        v.identificar = lambda: 7
        v.buscar()
        v.buscar()
        self.assertEqual((esc.movimientos, esc.tam), (1, (278, 518)))

    def test_cerrada_no_mueve_nada(self):
        esc, v = self.montar()
        ph.procesar({"type": "pip-cerrado"}, v, None)
        ph.procesar({"type": "pip-tamano", "w": 278, "h": 518}, v, None)
        v.tamano(50)
        self.assertEqual(esc.movimientos, 0)

    def test_tamanos_rapidos_usan_la_proporcion_del_video(self):
        esc, v = self.montar()
        ph.procesar({"type": "pip-rect", "rect": {}, "medidas": {**self.MEDIDAS, "ratio": 9 / 16}}, v, None)
        for pct in (25, 33, 50, 90):
            v.tamano(pct)
            w, h = esc.tam
            self.assertAlmostEqual((w - 8) / (h - 38), 9 / 16, delta=0.005)
            self.assertLessEqual(h, 1040)

    def test_extension_2_1_sin_medidas(self):
        esc, v = self.montar()
        with mock.patch.object(ph.threading, "Timer"):
            ph.procesar({"type": "pip-abierto", "rect": {}}, v, None)
        v.tamano(50)  # como hacía la 2.1: conserva la forma de la ventana
        self.assertEqual(esc.tam, (960, 606))

    def test_chuleta(self):
        esc, v = self.montar()
        ph.procesar({"type": "pip-tamano", "mas": 240, "ancla": "derecha"}, v, None)
        self.assertEqual(esc.rect, (1170, 700, 1898, 1008))
        ph.procesar({"type": "pip-tamano", "mas": -240, "ancla": "derecha"}, v, None)
        self.assertEqual(esc.rect, (1410, 700, 1898, 1008))
        ph.procesar({"type": "pip-tamano", "mas": 240, "ancla": "esquina"}, v, None)
        ph.procesar({"type": "pip-tamano", "mas": -2400, "ancla": "derecha"}, v, None)
        self.assertEqual(esc.rect, (1410, 700, 1898, 1008))

    def test_mensajes_raros_no_hacen_nada(self):
        esc, v = self.montar()
        for m in ({}, {"type": "otro"}, {"type": "pip-tamano"}, {"type": "pip-tamano", "w": "x", "h": None},
                  {"type": "pip-tamano", "w": 5, "h": 5}):
            ph.procesar(m, v, None)
        self.assertEqual(esc.movimientos, 0)


if __name__ == "__main__":
    unittest.main()
