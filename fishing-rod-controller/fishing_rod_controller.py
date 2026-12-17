#!/usr/bin/env python3
"""
Fishing rod controller - modello CAD parametrico (CadQuery / OpenCascade).

Genera i pezzi stampabili del controller e gli ingombri di riferimento dei
componenti (Arduino Uno, joystick, pulsante, encoder, spina USB), poi esporta:

    out/fishing_rod_controller.step      pezzi da stampare per Autodesk Fusion (senza colori
                                         e senza i componenti: restano solo le loro sedi)
    out/stl/<pezzo>.stl                  un STL per ogni pezzo da stampare
    viewer/scene.json                    mesh per il viewer 3D (viewer/index.html)

Uso:
    python fishing_rod_controller.py            # costruisce, verifica, esporta
    python fishing_rod_controller.py --no-export  # solo costruzione + verifiche

Convenzioni: misure in mm. X = avanti (verso la punta della canna), Y = sinistra,
Z = alto. Origine sul giunto manico/testa, sull'asse del manico. Il piano Z = 0
e' il piano di divisione tra guscio inferiore e superiore della testa.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import inspect
import json
import math
import sys
import time
from pathlib import Path

import numpy as np
from scipy.interpolate import PchipInterpolator

import cadquery as cq
from cadquery import Edge, Solid, Vector, Wire

# =============================================================================
# PARAMETRI  (modifica qui e rilancia lo script)
# =============================================================================

# --- generali ---------------------------------------------------------------
WALL = 2.5          # spessore parete dei gusci
DECK_Z = 29.0       # quota della faccia superiore del piano comandi
DECK_T = 3.0        # spessore del piano comandi (pannello per pulsante/joystick)
PRINT_TOL = 0.3     # gioco aggiunto al DIAMETRO dei fori stampati (22 -> 22.3)
FIT = 0.2           # gioco radiale degli accoppiamenti (manico, punta, tappo)

# --- comandi sul piano superiore --------------------------------------------
JOY_HOLE_D = 22.0   # foro per l'analogico (richiesta: 22 mm)
JOY_X, JOY_Y = 47.0, 9.5
BTN_HOLE_D = 22.0   # foro per il pulsante arcade (richiesta: 22 mm)
BTN_X, BTN_Y = 75.0, -9.5

# Modulo joystick ipotizzato: KY-023 (PCB 34 x 26, fori a 26.67 x 20.32)
JOY_PCB_L, JOY_PCB_W, JOY_PCB_T = 34.0, 26.0, 1.6
JOY_HOLE_DX, JOY_HOLE_DY = 26.67, 20.32
JOY_PCB_DROP = 14.0   # distanza tra sotto del piano comandi e faccia alta del PCB
JOY_PIVOT_H = 9.5     # altezza del perno (centro di rotazione) sopra il PCB
JOY_DOME_R = 12.5     # raggio della calotta sferica del cappuccio (centrata sul perno)
JOY_PAD_D = 20.0      # diametro del "fungo" su cui poggia il pollice
JOY_PAD_Z0 = 23.0     # quota sotto del fungo sopra il PCB (spessore 4)
JOY_TILT_DEG = 23.0   # corsa meccanica della leva in ogni direzione (ALPS RKJXV: 23 gradi)
JOY_TILT_MARGIN = 2.0 # margine angolare richiesto oltre la corsa
JOY_DOME_CLR = 0.5    # gioco tra calotta e sede sferica nel piano comandi
JOY_POST_D = 6.0
JOY_PILOT_D = 2.5     # preforo per vite autofilettante M3 (o 2.9)

# Pulsante ipotizzato: arcade a scatto, corpo che scende ~30 mm sotto il piano
BTN_DEPTH = 30.0
BTN_BEZEL_D = 27.5

# --- Arduino Uno R3 ----------------------------------------------------------
UNO_L, UNO_W, UNO_T = 68.58, 53.34, 1.6
UNO_X0 = 84.5       # X del bordo scheda lato USB (la USB guarda verso il manico)
UNO_DY = -2.0       # spostamento laterale della scheda (porta la spina USB verso l'asse del manico)
UNO_Z = -12.0       # quota della faccia INFERIORE della scheda
UNO_HOLES = [(13.97, 2.54), (15.24, 50.8), (66.04, 7.62), (66.04, 35.56)]  # (u, v)
UNO_POST_D = 6.4
UNO_PILOT_D = 2.6   # preforo per vite autofilettante M3 x 6
UNO_PILOT_DEPTH = 4.6
UNO_UNDERSIDE = 2.2  # sporgenza delle saldature sotto la scheda

# Spina USB-B inserita nell'Uno (ingombro rigido) + passacavo
PLUG_L, PLUG_W, PLUG_H = 32.0, 17.0, 14.0
PLUG_RELIEF_L, PLUG_RELIEF_D = 12.0, 8.0

# --- mulinello (opzionale): encoder rotativo tipo EC11 / KY-040 ---------------
REEL = True
REEL_SIDE = -1          # -1 = manovella a destra (come nelle foto di riferimento), +1 = a sinistra
REEL_X, REEL_Z = 100.0, 12.0
REEL_PAD_D = 22.0
ENC_HOLE_D = 7.0        # boccola filettata M7
ENC_PANEL_T = 3.5       # spessore pannello sotto il dado (boccola lunga 7)
ENC_BODY = (12.0, 6.5, 13.0)   # (X, profondita' Y, Z)
ENC_SHAFT_L = 20.0      # lunghezza totale albero dalla battuta del corpo
ENC_SHAFT_D = 6.0
ENC_D_FLAT = 4.5        # spessore residuo dell'albero a "D"
CRANK_R = 28.0          # raggio della manovella (asse -> pomello)
CRANK_ANGLE = 35.0      # angolo di posa della manovella nel modello
CRANK_ARM_W, CRANK_ARM_T = 12.0, 4.5
CRANK_HUB_D = 15.0
KNOB_D, KNOB_L = 13.5, 24.0

# --- manico -------------------------------------------------------------------
HANDLE_LEN = 140.0
HANDLE_BORE_D = 22.0     # canale interno per il cavo USB (ci passa una spina USB-A)
# profilo esterno del manico: (x, raggio)
HANDLE_PROFILE = [(-140.0, 14.5), (-132.0, 16.3), (-112.0, 18.8), (-90.0, 19.5),
                  (-60.0, 18.2), (-35.0, 16.6), (-18.0, 16.4), (-7.0, 17.2), (0.0, 18.5)]
SPIGOT_D, SPIGOT_LEN = 28.0, 14.0     # codolo che entra nella testa
FLANGE_D, FLANGE_T = 32.0, 4.0        # flangia di ritegno in punta al codolo
FLANGE_FLAT = 13.0                    # mezza altezza tra i due piani antirotazione
CABLE_D = 5.0            # diametro del cavo USB (misura il tuo)
CABLE_EXIT = "punta"     # "punta": il cavo esce dal naso della testa; "manico": esce dal tappo del manico
CABLE_GRIP = 0.4         # il foro e' piu' stretto del cavo di questo valore: i gusci lo stringono

# --- punta canna (opzionale) --------------------------------------------------
ROD_TIP = False          # punta a sfera ("antenna") sul naso della testa
ROD_PEG_D, ROD_PEG_LEN = 10.0, 14.0
ROD_FLANGE_D, ROD_FLANGE_T = 14.0, 3.0
ROD_LEN = 62.0
ROD_BALL_D = 14.0

# --- viti di chiusura dei gusci (M3 x 16 dal basso) ---------------------------
SCREWS = [(25.0, 16.0), (25.0, -16.0), (79.0, 28.5), (66.0, -28.5), (161.0, 18.0), (161.0, -18.0)]
SCREW_CLEAR_D = 3.4
SCREW_HEAD_D = 6.2
SCREW_SEAT_Z = -8.0      # quota della battuta della testa vite
SCREW_PILOT_D = 2.6      # preforo nel guscio superiore (usa 4.0 per inserti a caldo M3)
SCREW_PILOT_DEPTH = 10.0
POST_BOTTOM_D, POST_TOP_D = 9.5, 7.5

# --- labbro di centraggio tra i gusci -----------------------------------------
LIP_H, LIP_GAP, LIP_CLR = 1.6, 0.3, 0.15

# --- forma della testa ----------------------------------------------------------
# Sezioni trasversali "superellisse": mezza larghezza a, quota alta T, quota bassa B,
# esponente della meta' alta (nt) e bassa (nb): 2 = ellisse, >2 = piu' squadrato.
HEAD_CTRL = np.array([
    #   x      a      T       B     nt    nb
    [  0.0, 18.5,  18.5,  -18.5,  2.0,  2.0],
    [  8.0, 21.0,  20.2,  -18.6,  2.2,  2.3],
    [ 18.0, 27.0,  24.3,  -18.8,  2.7,  3.0],
    [ 28.0, 33.0,  28.2,  -19.0,  3.3,  3.8],
    [ 38.0, 36.6,  30.5,  -19.0,  3.8,  4.3],
    [ 48.0, 37.8,  31.0,  -19.0,  4.0,  4.5],
    [ 95.0, 38.5,  31.0,  -19.0,  4.0,  4.5],
    [142.0, 37.6,  31.0,  -19.0,  4.0,  4.5],
    [154.0, 35.8,  30.2,  -18.9,  3.9,  4.3],
    [166.0, 31.5,  27.0,  -18.0,  3.5,  3.8],
    [178.0, 24.5,  21.5,  -16.0,  3.0,  3.2],
    [188.0, 16.5,  15.2,  -13.0,  2.5,  2.6],
    [196.0, 11.2,  11.0,  -10.6,  2.1,  2.1],
    [202.0, 10.0,  10.0,  -10.0,  2.0,  2.0],
])
HEAD_LEN = float(HEAD_CTRL[-1, 0])
CAV_X0, CAV_X1 = 21.5, 180.0     # estensione in X della cavita' interna
DECK_FILLET = 0.0                # raccordo sul bordo del piano comandi (0 = spigolo)

# =============================================================================
# FUNZIONI DI BASE
# =============================================================================
BIG = 500.0
_prof = [PchipInterpolator(HEAD_CTRL[:, 0], HEAD_CTRL[:, i]) for i in range(1, 6)]


def head_profile(x: float):
    """(a, T, B, nt, nb) della sezione esterna della testa alla quota x."""
    return tuple(float(f(x)) for f in _prof)


def box(x0, x1, y0, y1, z0, z1) -> Solid:
    return Solid.makeBox(x1 - x0, y1 - y0, z1 - z0, Vector(x0, y0, z0))


def cyl_x(y, z, x0, x1, r) -> Solid:
    return Solid.makeCylinder(r, x1 - x0, Vector(x0, y, z), Vector(1, 0, 0))


def cyl_y(x, z, y0, y1, r) -> Solid:
    return Solid.makeCylinder(r, y1 - y0, Vector(x, y0, z), Vector(0, 1, 0))


def cyl_z(x, y, z0, z1, r) -> Solid:
    return Solid.makeCylinder(r, z1 - z0, Vector(x, y, z0), Vector(0, 0, 1))


def cone_z(x, y, z0, z1, r0, r1) -> Solid:
    return Solid.makeCone(r0, r1, z1 - z0, Vector(x, y, z0), Vector(0, 0, 1))


def cone_x(y, z, x0, x1, r0, r1) -> Solid:
    return Solid.makeCone(r0, r1, x1 - x0, Vector(x0, y, z), Vector(1, 0, 0))


def cone_y(x, z, y0, y1, r0, r1) -> Solid:
    return Solid.makeCone(r0, r1, y1 - y0, Vector(x, y0, z), Vector(0, 1, 0))


def above(z) -> Solid:
    return box(-BIG, BIG, -BIG, BIG, z, BIG)


def below(z) -> Solid:
    return box(-BIG, BIG, -BIG, BIG, -BIG, z)


def slab(z0, z1) -> Solid:
    return box(-BIG, BIG, -BIG, BIG, z0, z1)


def fuse(base, *others):
    out = base
    for o in others:
        out = out.fuse(o)
    return out


def cut(base, *others):
    out = base
    for o in others:
        out = out.cut(o)
    return out


def compound(shapes):
    return cq.Compound.makeCompound(list(shapes))


class Timer:
    def __init__(self, on=False):
        self.on, self.t = on, time.time()

    def __call__(self, label):
        if self.on:
            print(f"      [{time.time() - self.t:6.1f} s] {label}")
        self.t = time.time()


VERBOSE = False


def vol(shape) -> float:
    return float(shape.Volume()) if shape is not None else 0.0


def common_volume(a, b) -> float:
    try:
        return vol(a.intersect(b))
    except Exception:  # pragma: no cover - booleana degenerata
        return float("nan")


# --- sezioni e loft della testa ------------------------------------------------
def _quarter(a, b, n, m=600):
    """Quarto di superellisse da (y=0, z=b) a (y=a, z=0) come polilinea fitta."""
    th = np.linspace(0.0, np.pi / 2, m + 1)
    return a * np.sin(th) ** (2.0 / n), b * np.cos(th) ** (2.0 / n)


SECTION_POINTS = 48                                   # punti per sezione (pari)
_SECTION_PARAMS = [float(v) for v in np.linspace(0.0, 1.0, SECTION_POINTS + 1)]


def head_section(x: float, d: float = 0.0) -> Wire:
    """Sezione chiusa della testa nel piano X = x, rientrata di d verso l'interno.

    I punti sono a passo d'arco costante e tutte le sezioni usano la stessa
    parametrizzazione: cosi' il loft ha pochi poli (superfici leggere, STEP
    piccolo, booleane veloci). La curva parte dal punto piu' basso (y=0), cosi'
    la cucitura della superficie resta sotto la pancia, lontano dal piano Z=0.
    """
    a, T, B, nt, nb = head_profile(x)
    a, T, B = a - d, T - d, B + d
    ylo, zlo = _quarter(a, -B, nb)        # basso: (0,|B|) -> (a,0)   (z da ribaltare)
    yup, zup = _quarter(a, T, nt)         # alto:  (0,T)   -> (a,0)
    hy = np.concatenate([ylo, yup[::-1][1:]])             # mezza curva: fondo -> fianco -> cima
    hz = np.concatenate([-zlo, zup[::-1][1:]])
    L = np.concatenate([[0.0], np.cumsum(np.hypot(np.diff(hy), np.diff(hz)))])
    t = np.linspace(0.0, L[-1], SECTION_POINTS // 2 + 1)
    ys, zs = np.interp(t, L, hy), np.interp(t, L, hz)
    ys = np.concatenate([ys, -ys[::-1][1:-1]])            # specchia l'altra meta'
    zs = np.concatenate([zs, zs[::-1][1:-1]])
    pts = [Vector(x, float(y), float(z)) for y, z in zip(ys, zs)]
    return Wire.assembleEdges([Edge.makeSpline(pts, periodic=True, parameters=_SECTION_PARAMS)])


def head_stations(x0: float, x1: float) -> np.ndarray:
    g = np.concatenate([np.arange(0, 56, 4.0), np.arange(56, 142, 10.75), np.arange(142, HEAD_LEN + 0.1, 4.0)])
    g = g[(g > x0 + 1.5) & (g < x1 - 1.5)]
    return np.concatenate([[x0], g, [x1]])


def head_loft(d: float = 0.0, x0: float = 0.0, x1: float = HEAD_LEN) -> Solid:
    return Solid.makeLoft([head_section(float(x), d) for x in head_stations(x0, x1)])


def inner_half_width(x: float, z: float, d: float = WALL) -> float:
    """Mezza larghezza (y) della superficie rientrata di d, alla quota z."""
    a, T, B, nt, nb = head_profile(x)
    a, T, B = a - d, T - d, B + d
    b, n = (T, nt) if z >= 0 else (-B, nb)
    r = min(abs(z) / b, 1.0)
    return a * (1.0 - r ** n) ** (1.0 / n)


def revolve_x(points) -> Solid:
    """Solido di rivoluzione attorno all'asse X da un profilo chiuso (x, r)."""
    wp = cq.Workplane("XY").polyline(points).close()
    return wp.revolve(360.0, (0, 0, 0), (1, 0, 0)).val()


# =============================================================================
# TESTA (due gusci)
# =============================================================================
def uno_xy(u: float, v: float):
    return UNO_X0 + u, v - UNO_W / 2.0 + UNO_DY


def joy_post_xy():
    return [(JOY_X + sx * JOY_HOLE_DX / 2, JOY_Y + sy * JOY_HOLE_DY / 2) for sx in (-1, 1) for sy in (-1, 1)]


JOY_PCB_TOP_Z = DECK_Z - DECK_T - JOY_PCB_DROP
REEL_Y_SEAT = inner_half_width(REEL_X, REEL_Z) - 0.3       # battuta interna del corpo encoder
REEL_Y_PAD = REEL_Y_SEAT + ENC_PANEL_T                      # faccia esterna della piazzola


def reel_side(shape):
    """Le parti del mulinello sono costruite sul lato sinistro (+Y) e specchiate se serve."""
    return shape if REEL_SIDE > 0 else shape.mirror("XZ")


def socket_negative() -> Solid:
    """Sede del codolo del manico (con gioco) + passaggio cavo."""
    sp = cyl_x(0, 0, -1.0, SPIGOT_LEN + 0.2, SPIGOT_D / 2 + FIT)
    fl = cyl_x(0, 0, SPIGOT_LEN - FIT, SPIGOT_LEN + FLANGE_T + 2 * FIT, FLANGE_D / 2 + FIT)
    fl = fl.intersect(slab(-FLANGE_FLAT - FIT, FLANGE_FLAT + FIT))
    bore = cyl_x(0, 0, SPIGOT_LEN, CAV_X0 + 0.5, HANDLE_BORE_D / 2)
    mouth = cone_x(0, 0, CAV_X0 - 2.0, CAV_X0 + 0.5, HANDLE_BORE_D / 2, HANDLE_BORE_D / 2 + 4.0)
    return fuse(sp, fl, bore, mouth)


def cable_exit_negative() -> Solid:
    """Foro per il cavo USB sul naso della testa, a cavallo dei due gusci (che lo stringono)."""
    r = (CABLE_D - CABLE_GRIP) / 2
    hole = cyl_x(0, 0, CAV_X1 - 6.0, HEAD_LEN + 1.0, r)
    flare = cone_x(0, 0, HEAD_LEN - 1.0, HEAD_LEN + 0.01, r, r + 1.0)          # bordo esterno smussato
    return fuse(hole, flare)


def rod_socket_negative() -> Solid:
    x_peg0 = HEAD_LEN - ROD_PEG_LEN
    peg = cyl_x(0, 0, x_peg0 - 0.1, HEAD_LEN + 1.0, ROD_PEG_D / 2 + FIT)
    fl = cyl_x(0, 0, x_peg0 - ROD_FLANGE_T - 2 * FIT, x_peg0 + FIT, ROD_FLANGE_D / 2 + FIT)
    return fuse(peg, fl)


def build_head():
    """Restituisce (guscio_inferiore, guscio_superiore, cavita') della testa."""
    outer = head_loft(0.0).cut(above(DECK_Z))
    if DECK_FILLET > 0:
        try:
            deck = [f for f in outer.Faces() if f.geomType() == "PLANE" and abs(f.Center().z - DECK_Z) < 1e-4]
            filleted = outer.fillet(DECK_FILLET, deck[0].outerWire().Edges())
            if filleted.isValid() and vol(filleted) > 0.9 * vol(outer):
                outer = filleted
            else:
                print("  ! raccordo del piano comandi non valido: lascio lo spigolo")
        except Exception as exc:
            print(f"  ! raccordo del piano comandi fallito ({exc.__class__.__name__}): lascio lo spigolo")

    T = Timer(VERBOSE)
    cav_full = head_loft(WALL, CAV_X0, CAV_X1)                       # cavita' senza piano
    cav = cav_full.cut(above(DECK_Z - DECK_T))                       # cavita' reale
    cav_plus = head_loft(WALL - 1.0, CAV_X0 - 1.0, CAV_X1 + 1.0).cut(above(DECK_Z - DECK_T + 1.0))
    mid = head_loft(WALL / 2, CAV_X0 - WALL / 2, CAV_X1 + WALL / 2)
    mid_g = head_loft(WALL / 2 - LIP_CLR, CAV_X0 - WALL / 2 - LIP_CLR, CAV_X1 + WALL / 2 + LIP_CLR)
    T("loft")

    shell = outer.cut(cav)
    bottom = shell.intersect(below(0.0))
    top = shell.intersect(above(0.0))
    T("gusci")

    # labbro di centraggio: dente sul guscio inferiore, battuta su quello superiore
    tongue = mid.intersect(slab(-0.6, LIP_H)).cut(cav_full)
    rabbet = mid_g.intersect(slab(-0.01, LIP_H + LIP_GAP))
    rabbet_ring = rabbet.cut(cav_full)
    T("labbro")

    negs = [socket_negative()]                       # sede manico + passaggio cavo
    if ROD_TIP:
        negs.append(rod_socket_negative())           # sede della punta
    elif CABLE_EXIT == "punta":
        negs.append(cable_exit_negative())           # uscita del cavo dal naso

    # ---------------- guscio inferiore ----------------
    posts_b = [cyl_z(x, y, -60.0, 0.0, POST_BOTTOM_D / 2) for (x, y) in SCREWS]            # viti
    posts_b += [cyl_z(*uno_xy(u, v), -60.0, UNO_Z, UNO_POST_D / 2) for (u, v) in UNO_HOLES]  # Arduino
    bottom = bottom.fuse(tongue, compound(posts_b).intersect(cav_plus))
    cuts_b = list(negs)
    for (x, y) in SCREWS:
        cuts_b += [cyl_z(x, y, -60.0, 0.5, SCREW_CLEAR_D / 2), cyl_z(x, y, -60.0, SCREW_SEAT_Z, SCREW_HEAD_D / 2)]
    for (u, v) in UNO_HOLES:
        cuts_b.append(cyl_z(*uno_xy(u, v), UNO_Z - UNO_PILOT_DEPTH, UNO_Z + 0.5, UNO_PILOT_D / 2))
    bottom = bottom.cut(*cuts_b)
    T("guscio inferiore")

    # ---------------- guscio superiore ----------------
    cuts_t = [rabbet]
    if REEL:   # piazzola + sede per l'encoder del mulinello (tutta nel guscio superiore)
        r, ch = REEL_PAD_D / 2, 0.8
        pad = fuse(cyl_y(REEL_X, REEL_Z, REEL_Y_SEAT, REEL_Y_PAD - ch, r),
                   cone_y(REEL_X, REEL_Z, REEL_Y_PAD - ch, REEL_Y_PAD, r, r - ch))
        top = top.fuse(reel_side(pad.intersect(above(0.0))))
        pocket_r = math.hypot(ENC_BODY[0], ENC_BODY[2]) / 2 + 0.8
        cuts_t += [reel_side(cyl_y(REEL_X, REEL_Z, REEL_Y_SEAT - 14.0, REEL_Y_SEAT, pocket_r)),
                   reel_side(cyl_y(REEL_X, REEL_Z, REEL_Y_SEAT - 1.0, REEL_Y_PAD + 1.0, (ENC_HOLE_D + PRINT_TOL) / 2))]
    top = top.cut(*cuts_t)
    posts_t = [cyl_z(x, y, 0.0, 60.0, POST_TOP_D / 2) for (x, y) in SCREWS]                       # viti
    posts_t += [cyl_z(x, y, JOY_PCB_TOP_Z, 60.0, JOY_POST_D / 2) for (x, y) in joy_post_xy()]    # joystick
    top = top.fuse(compound(posts_t).intersect(cav_plus).cut(rabbet_ring))

    rj = (JOY_HOLE_D + PRINT_TOL) / 2
    rb = (BTN_HOLE_D + PRINT_TOL) / 2
    zu = DECK_Z - DECK_T
    cuts_t = list(negs)
    cuts_t += [cyl_z(x, y, -0.5, SCREW_PILOT_DEPTH, SCREW_PILOT_D / 2) for (x, y) in SCREWS]
    cuts_t += [cyl_z(x, y, JOY_PCB_TOP_Z - 0.5, JOY_PCB_TOP_Z + 8.0, JOY_PILOT_D / 2) for (x, y) in joy_post_xy()]
    # sede sferica sotto il foro: la calotta del cappuccio entra nel piano comandi, cosi' il
    # perno sta vicino alla superficie e il fungo non tocca il piano a fine corsa
    socket = Solid.makeSphere(JOY_DOME_R + JOY_DOME_CLR, Vector(JOY_X, JOY_Y, JOY_PCB_TOP_Z + JOY_PIVOT_H),
                              angleDegrees1=-90).intersect(slab(zu - 0.5, DECK_Z + 0.5))
    cuts_t += [cyl_z(JOY_X, JOY_Y, zu - 2.0, DECK_Z + 1.0, rj),                              # foro analogico
               cone_z(JOY_X, JOY_Y, DECK_Z - 0.3, DECK_Z + 0.01, rj, rj + 0.31),             # smusso sopra
               socket,                                                                       # sede sferica sotto
               cyl_z(BTN_X, BTN_Y, zu - 2.0, DECK_Z + 1.0, rb),                              # foro pulsante
               cone_z(BTN_X, BTN_Y, DECK_Z - 0.4, DECK_Z + 0.01, rb, rb + 0.41)]
    top = top.cut(*cuts_t)
    T("guscio superiore")
    bottom, top = bottom.clean(), top.clean()
    T("pulizia")
    return bottom, top, cav


# =============================================================================
# MANICO, TAPPO, PUNTA, MANOVELLA
# =============================================================================
def build_handle() -> Solid:
    pts = [(HANDLE_PROFILE[0][0], 0.0)] + list(HANDLE_PROFILE)
    wp = (cq.Workplane("XY").moveTo(*pts[0]).lineTo(*pts[1])
          .spline(pts[2:], includeCurrent=True)
          .lineTo(0.0, SPIGOT_D / 2).lineTo(SPIGOT_LEN, SPIGOT_D / 2)
          .lineTo(SPIGOT_LEN, FLANGE_D / 2).lineTo(SPIGOT_LEN + FLANGE_T, FLANGE_D / 2)
          .lineTo(SPIGOT_LEN + FLANGE_T, 0.0).close())
    body = wp.revolve(360.0, (0, 0, 0), (1, 0, 0)).val()
    # piani antirotazione sulla flangia
    x0, x1 = SPIGOT_LEN - 0.01, SPIGOT_LEN + FLANGE_T + 1.0
    body = cut(body, box(x0, x1, -BIG, BIG, FLANGE_FLAT, BIG), box(x0, x1, -BIG, BIG, -BIG, -FLANGE_FLAT))
    # canale del cavo
    body = body.cut(cyl_x(0, 0, HANDLE_PROFILE[0][0] - 1.0, SPIGOT_LEN + FLANGE_T + 1.0, HANDLE_BORE_D / 2))
    # raccordo del fondo
    try:
        xb = HANDLE_PROFILE[0][0]
        edges = [e for e in body.Edges() if e.geomType() == "CIRCLE"
                 and abs(e.Center().x - xb) < 1e-6 and abs(e.radius() - HANDLE_PROFILE[0][1]) < 1e-6]
        body = body.fillet(2.5, edges)
    except Exception as exc:  # pragma: no cover
        print(f"  ! raccordo del fondo manico fallito ({exc.__class__.__name__})")
    return body.clean()


def build_butt_cap() -> Solid:
    xb = HANDLE_PROFILE[0][0]
    r_out = HANDLE_PROFILE[0][1]
    r_plug = HANDLE_BORE_D / 2 - 0.1
    prof = [(xb + 8.0, 0.0), (xb + 8.0, r_plug - 0.6), (xb + 7.4, r_plug), (xb, r_plug), (xb, r_out),
            (xb - 1.5, r_out), (xb - 4.0, r_out - 2.5), (xb - 5.0, r_out - 6.0), (xb - 5.0, 0.0)]
    cap = revolve_x(prof)
    if CABLE_EXIT == "manico":
        cap = cut(cap,
                  cyl_x(0, 0, xb - 6.0, xb + 9.0, CABLE_D / 2),
                  box(xb - 6.0, xb + 9.0, -(CABLE_D - 0.8) / 2, (CABLE_D - 0.8) / 2, -BIG, 0.0))
    return cap.clean()


def build_rod_tip() -> Solid:
    x0 = HEAD_LEN
    xp = x0 - ROD_PEG_LEN
    r_col = head_profile(HEAD_LEN)[0]
    rb = ROD_BALL_D / 2
    xe = x0 + ROD_LEN
    prof = [(xp - ROD_FLANGE_T, 0.0), (xp - ROD_FLANGE_T, ROD_FLANGE_D / 2), (xp, ROD_FLANGE_D / 2),
            (xp, ROD_PEG_D / 2), (x0, ROD_PEG_D / 2), (x0, r_col), (x0 + 3.0, r_col),
            (x0 + 14.0, 6.2), (xe - rb * 0.6, 3.6), (xe - rb * 0.6, 0.0)]
    stem = revolve_x(prof)
    ball = Solid.makeSphere(rb, Vector(xe, 0, 0), angleDegrees1=-90)
    return stem.fuse(ball).clean()


def crank_axes():
    """Versori (lungo il braccio, trasversale) nel piano XZ per l'angolo di posa."""
    ang = math.radians(CRANK_ANGLE)
    return (math.cos(ang), math.sin(ang)), (-math.sin(ang), math.cos(ang))


CRANK_Y0 = REEL_Y_SEAT + 9.5                    # inizio del mozzo (lascia spazio al dado)
CRANK_Y1 = REEL_Y_SEAT + ENC_SHAFT_L + 2.5      # faccia esterna del braccio


def build_crank() -> Solid:
    (ax, az), _ = crank_axes()
    hub = cyl_y(REEL_X, REEL_Z, CRANK_Y0, CRANK_Y1, CRANK_HUB_D / 2)
    ya0, ya1 = CRANK_Y1 - CRANK_ARM_T, CRANK_Y1
    hw = CRANK_ARM_W / 2
    # braccio "a stadio": rettangolo lungo la direzione della manovella + estremita' tonde
    (tx, tz) = crank_axes()[1]
    corners = [Vector(REEL_X + sa * CRANK_R * ax + st * hw * tx, ya0, REEL_Z + sa * CRANK_R * az + st * hw * tz)
               for sa, st in ((0, -1), (1, -1), (1, 1), (0, 1))]      # braccio singolo: dal mozzo a un'estremita' 
    arm = Solid.extrudeLinear(cq.Face.makeFromWires(Wire.makePolygon(corners, close=True)),
                              Vector(0, CRANK_ARM_T, 0))
    body = fuse(hub, arm)
    body = body.fuse(cyl_y(REEL_X, REEL_Z, ya0, ya1, hw))          # estremita' tonda sul mozzo
    cx, cz = REEL_X + CRANK_R * ax, REEL_Z + CRANK_R * az
    ends = [(cx, cz)]
    body = body.fuse(cyl_y(cx, cz, ya0, ya1, hw))
    # foro a "D" per l'albero dell'encoder
    rd = (ENC_SHAFT_D + PRINT_TOL) / 2
    flat = ENC_D_FLAT - ENC_SHAFT_D / 2 + PRINT_TOL / 2
    y_end = REEL_Y_SEAT + ENC_SHAFT_L + 0.6
    dbore = cyl_y(REEL_X, REEL_Z, CRANK_Y0 - 1.0, y_end, rd).intersect(
        box(-BIG, BIG, -BIG, BIG, -BIG, REEL_Z + flat))
    body = body.cut(dbore)
    # sedi dei perni dei pomelli
    for (cx, cz) in ends:
        body = body.cut(cyl_y(cx, cz, ya0 - 1.0, ya1 + 1.0, 2.5 + 0.1))
    return reel_side(body.clean())


def build_knob() -> Solid:
    """Impugnatura: un cilindro orizzontale (asse Y) con perno che entra nel braccio."""
    (ax, az), _ = crank_axes()
    r, ch = KNOB_D / 2, 1.0
    prof = [(0.0, -CRANK_ARM_T), (2.5, -CRANK_ARM_T), (2.5, 0.0), (r, 0.0), (r, KNOB_L - ch),
            (r - ch, KNOB_L), (0.0, KNOB_L)]
    base = cq.Workplane("XY").polyline(prof).close().revolve(360.0, (0, 0, 0), (0, 1, 0)).val()
    cx, cz = REEL_X + CRANK_R * ax, REEL_Z + CRANK_R * az
    return reel_side(base.moved(cq.Location(Vector(cx, CRANK_Y1, cz))))


# =============================================================================
# INGOMBRI DI RIFERIMENTO (non si stampano)
# =============================================================================
UNO_OUTLINE = [(0, 0), (64.516, 0), (66.04, 1.524), (66.04, 5.08), (68.58, 7.62), (68.58, 40.386),
               (66.04, 42.926), (66.04, 51.816), (64.516, 53.34), (0, 53.34)]
# (u0, u1, v0, v1, altezza) sopra la scheda
UNO_PARTS = {
    "usb":      (-6.35, 9.9, 32.1, 44.1, 10.9),
    "jack":     (-1.8, 12.4, 3.17, 12.07, 10.9),
    "hdr_d1":   (17.53, 42.93, 49.53, 52.07, 8.5),
    "hdr_d2":   (44.45, 64.77, 49.53, 52.07, 8.5),
    "hdr_pwr":  (26.67, 46.99, 1.27, 3.81, 8.5),
    "hdr_an":   (49.53, 64.77, 1.27, 3.81, 8.5),
    "atmega":   (30.0, 65.0, 6.5, 15.5, 8.0),
    "icsp":     (62.4, 67.4, 24.1, 31.8, 8.5),
    "reset":    (3.0, 9.2, 46.0, 52.2, 4.5),
}


def _uno_local_to_world(shape):
    return shape.moved(cq.Location(Vector(UNO_X0, -UNO_W / 2 + UNO_DY, UNO_Z)))


def ref_uno():
    board = cq.Workplane("XY").polyline(UNO_OUTLINE).close().extrude(UNO_T).val()
    for (u, v) in UNO_HOLES:
        board = board.cut(cyl_z(u, v, -1, UNO_T + 1, 1.6))
    comps = None
    for (u0, u1, v0, v1, h) in UNO_PARTS.values():
        b = box(u0, u1, v0, v1, UNO_T, UNO_T + h)
        comps = b if comps is None else comps.fuse(b)
    return _uno_local_to_world(board), _uno_local_to_world(comps)


def uno_keepout():
    """Volume che deve restare libero: scheda + saldature sotto + componenti sopra."""
    under = cq.Workplane("XY").polyline(UNO_OUTLINE).close().extrude(UNO_T + UNO_UNDERSIDE).val() \
        .moved(cq.Location(Vector(0, 0, -UNO_UNDERSIDE)))
    return _uno_local_to_world(under)


def usb_face_x():
    return UNO_X0 + UNO_PARTS["usb"][0]


def ref_usb_plug():
    xf = usb_face_x()
    _, yc = uno_xy(0, (UNO_PARTS["usb"][2] + UNO_PARTS["usb"][3]) / 2)
    zc = UNO_Z + UNO_T + 5.5
    plug = box(xf - PLUG_L, xf, yc - PLUG_W / 2, yc + PLUG_W / 2, zc - PLUG_H / 2, zc + PLUG_H / 2)
    relief = cyl_x(yc, zc, xf - PLUG_L - PLUG_RELIEF_L, xf - PLUG_L, PLUG_RELIEF_D / 2)
    return plug.fuse(relief)


def ref_joystick():
    zt = JOY_PCB_TOP_Z
    pcb = box(JOY_X - JOY_PCB_L / 2, JOY_X + JOY_PCB_L / 2, JOY_Y - JOY_PCB_W / 2, JOY_Y + JOY_PCB_W / 2,
              zt - JOY_PCB_T, zt)
    for (x, y) in joy_post_xy():
        pcb = pcb.cut(cyl_z(x, y, zt - 3, zt + 1, 1.6))
    can = box(JOY_X - 8, JOY_X + 8, JOY_Y - 8, JOY_Y + 8, zt, zt + 12.0)
    pots = fuse(box(JOY_X - 6, JOY_X + 6, JOY_Y + 8, JOY_Y + 12.0, zt, zt + 11.0),
                box(JOY_X - 12.5, JOY_X - 8, JOY_Y - 6, JOY_Y + 6, zt, zt + 11.0))
    pins = box(JOY_X - 12.5, JOY_X + 12.5, JOY_Y - 12.5, JOY_Y + 12.5, zt - JOY_PCB_T - 3.0, zt - JOY_PCB_T)
    header = box(JOY_X + JOY_PCB_L / 2 - 2.5, JOY_X + JOY_PCB_L / 2 + 6.0, JOY_Y - 6.35, JOY_Y + 6.35, zt, zt + 2.6)
    zp = zt + JOY_PIVOT_H                           # perno del giunto
    dome = Solid.makeSphere(JOY_DOME_R, Vector(JOY_X, JOY_Y, zp), angleDegrees1=-90).intersect(above(zt + 12.0))
    neck = cyl_z(JOY_X, JOY_Y, zp + JOY_DOME_R - 1.5, zt + JOY_PAD_Z0 + 0.5, 4.5)
    pad = cyl_z(JOY_X, JOY_Y, zt + JOY_PAD_Z0, zt + JOY_PAD_Z0 + 4.0, JOY_PAD_D / 2)
    try:
        pad = pad.fillet(1.5, [e for e in pad.Edges() if e.geomType() == "CIRCLE"
                               and e.Center().z > zt + JOY_PAD_Z0 + 3.0])
    except Exception:
        pass
    body = fuse(pcb, can, pots, pins, header)
    cap = fuse(dome, neck, pad)
    return body, cap


def joystick_tilted(cap, direction_deg: float, tilt_deg: float):
    """Cappuccio del joystick inclinato di tilt_deg attorno al perno, verso direction_deg (nel piano XY)."""
    d = math.radians(direction_deg)
    pivot = Vector(JOY_X, JOY_Y, JOY_PCB_TOP_Z + JOY_PIVOT_H)
    axis = Vector(-math.sin(d), math.cos(d), 0.0)       # asse orizzontale perpendicolare alla direzione
    return cap.rotate(pivot, pivot + axis, tilt_deg)


def ref_button():
    rb = BTN_HOLE_D / 2
    bezel = cyl_z(BTN_X, BTN_Y, DECK_Z, DECK_Z + 2.5, BTN_BEZEL_D / 2)
    plunger = cyl_z(BTN_X, BTN_Y, DECK_Z + 2.5, DECK_Z + 5.5, rb - 1.5)
    try:
        plunger = plunger.fillet(2.0, [e for e in plunger.Edges() if e.geomType() == "CIRCLE"
                                       and e.Center().z > DECK_Z + 5.0])
    except Exception:
        pass
    body = cyl_z(BTN_X, BTN_Y, DECK_Z - 18.0, DECK_Z, rb - 0.2)
    switch = box(BTN_X - 7, BTN_X + 7, BTN_Y - 7, BTN_Y + 7, DECK_Z - BTN_DEPTH, DECK_Z - 18.0)
    return fuse(bezel, body, switch), plunger


def ref_encoder():
    ex, ey, ez = ENC_BODY
    body = box(REEL_X - ex / 2, REEL_X + ex / 2, REEL_Y_SEAT - ey, REEL_Y_SEAT, REEL_Z - ez / 2, REEL_Z + ez / 2)
    pins = box(REEL_X - ex / 2, REEL_X + ex / 2, REEL_Y_SEAT - ey - 3.5, REEL_Y_SEAT - ey, REEL_Z - 1.0, REEL_Z + 1.0)
    bush = cyl_y(REEL_X, REEL_Z, REEL_Y_SEAT, REEL_Y_SEAT + 7.0, ENC_HOLE_D / 2)
    nut = cyl_y(REEL_X, REEL_Z, REEL_Y_PAD, REEL_Y_PAD + 2.2, 5.6)
    shaft = cyl_y(REEL_X, REEL_Z, REEL_Y_SEAT + 7.0, REEL_Y_SEAT + ENC_SHAFT_L, ENC_SHAFT_D / 2)
    flat = box(-BIG, BIG, REEL_Y_SEAT + 8.0, BIG, REEL_Z + ENC_D_FLAT - ENC_SHAFT_D / 2, BIG)   # spianatura a "D"
    return reel_side(fuse(body, pins, bush, nut, shaft.cut(flat)))


def wiring_keepouts():
    """Ingombri dei connettori Dupont infilati (solo verifica, non esportati)."""
    plug_h = 14.0
    zones = {}
    hdr = None
    for k in ("hdr_d1", "hdr_d2", "hdr_pwr", "hdr_an"):
        u0, u1, v0, v1, h = UNO_PARTS[k]
        b = box(u0, u1, v0, v1, UNO_T + h, UNO_T + h + plug_h)
        hdr = b if hdr is None else hdr.fuse(b)
    zones["Dupont sugli header dell'Arduino"] = _uno_local_to_world(hdr)
    x0 = JOY_X + JOY_PCB_L / 2 + 2.5
    zones["Dupont sul modulo joystick"] = box(x0, x0 + plug_h, JOY_Y - 6.35, JOY_Y + 6.35,
                                              JOY_PCB_TOP_Z, JOY_PCB_TOP_Z + 2.6)
    return zones


# =============================================================================
# COSTRUZIONE COMPLETA
# =============================================================================
GREY = (0.86, 0.85, 0.80)
DARK = (0.23, 0.25, 0.28)
ORANGE = (0.95, 0.47, 0.13)
PCB = (0.00, 0.42, 0.46)
METAL = (0.70, 0.72, 0.75)
BLACK = (0.10, 0.10, 0.11)
BLUE = (0.25, 0.30, 0.75)


def _head_cache_key() -> str:
    """Impronta di tutto cio' da cui dipende build_head (funzioni e parametri)."""
    seen = {}

    def walk(code):
        for name in code.co_names:
            obj = globals().get(name)
            if obj is None or name in seen:
                continue
            if inspect.isfunction(obj) and obj.__module__ == __name__:
                seen[name] = inspect.getsource(obj)
                walk(obj.__code__)
            elif name.isupper():
                seen[name] = obj.tobytes().hex() if isinstance(obj, np.ndarray) else repr(obj)
        for const in code.co_consts:
            if inspect.iscode(const):
                walk(const)

    seen["build_head"] = inspect.getsource(build_head)
    walk(build_head.__code__)
    seen["_cq"] = cq.__version__
    return hashlib.sha1(json.dumps(sorted(seen.items())).encode()).hexdigest()[:16]


def build_head_cached(cache_dir: Path | None):
    if cache_dir is None:
        return build_head()
    key = _head_cache_key()
    files = [cache_dir / f"head_{key}_{n}.brep" for n in ("bottom", "top", "cav")]
    if all(f.exists() for f in files):
        print("  testa letta dalla cache")
        return tuple(cq.Shape.importBrep(str(f)) for f in files)
    shapes = build_head()
    cache_dir.mkdir(parents=True, exist_ok=True)
    for old in cache_dir.glob("head_*.brep"):
        old.unlink()
    for f, shp in zip(files, shapes):
        shp.exportBrep(str(f))
    return shapes


def build_all(cache_dir: Path | None = None):
    """dict nome -> (shape, colore, tipo) con tipo 'print' o 'ref'."""
    parts = {}
    t0 = time.time()
    bottom, top, cav = build_head_cached(cache_dir)
    print(f"  testa pronta in {time.time() - t0:.1f} s")
    parts["testa_guscio_inferiore"] = (bottom, GREY, "print")
    parts["testa_guscio_superiore"] = (top, GREY, "print")
    parts["manico"] = (build_handle(), GREY, "print")
    parts["tappo_manico"] = (build_butt_cap(), GREY, "print")
    if ROD_TIP:
        parts["punta_canna"] = (build_rod_tip(), GREY, "print")
    if REEL:
        parts["manovella"] = (build_crank(), GREY, "print")
        parts["pomello"] = (build_knob(), GREY, "print")
        parts["REF_encoder"] = (ref_encoder(), METAL, "ref")
    board, comps = ref_uno()
    parts["REF_arduino_uno_scheda"] = (board, PCB, "ref")
    parts["REF_arduino_uno_componenti"] = (comps, BLACK, "ref")
    parts["REF_spina_usb_b"] = (ref_usb_plug(), DARK, "ref")
    jbody, jcap = ref_joystick()
    parts["REF_joystick_modulo"] = (jbody, PCB, "ref")
    parts["REF_joystick_cappuccio"] = (jcap, BLACK, "ref")
    bbody, bplunger = ref_button()
    parts["REF_pulsante_corpo"] = (bbody, BLACK, "ref")
    parts["REF_pulsante_tasto"] = (bplunger, BLUE, "ref")
    return parts, cav


# =============================================================================
# VERIFICHE
# =============================================================================
def run_checks(parts, cav) -> bool:
    ok = True
    print("\n== pezzi ==")
    for name, (shape, _, kind) in parts.items():
        bb = shape.BoundingBox()
        valid = shape.isValid()
        nsol = len(shape.Solids())
        flag = "" if valid and (nsol == 1 or kind == "ref") else "   <-- CONTROLLARE"
        if flag and kind == "print":
            ok = False
        print(f"  {name:30s} {kind:5s} valido={valid!s:5s} solidi={nsol} vol={vol(shape) / 1000:7.1f} cm3 "
              f"ingombro={bb.xlen:6.1f} x {bb.ylen:5.1f} x {bb.zlen:5.1f}{flag}")

    print("\n== interferenze (volume comune in mm3, deve essere 0) ==")
    names = list(parts)
    worst = 0.0
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            sa, _, ka = parts[a]
            sb, _, kb = parts[b]
            if ka == "ref" and kb == "ref" and a.split("_")[1] == b.split("_")[1]:
                continue                      # stesso componente (es. scheda + componenti)
            ba, bbx = sa.BoundingBox(), sb.BoundingBox()
            if (ba.xmax < bbx.xmin or bbx.xmax < ba.xmin or ba.ymax < bbx.ymin or bbx.ymax < ba.ymin
                    or ba.zmax < bbx.zmin or bbx.zmax < ba.zmin):
                continue
            v = common_volume(sa, sb)
            if not (v < 0.5):
                ok = False
                worst = max(worst, v if v == v else 1e9)
                print(f"  {a} x {b}: {v:.2f}   <-- INTERFERENZA")
    if worst == 0.0:
        print("  nessuna")

    print("\n== Arduino dentro la cavita' ==")
    keep = uno_keepout()
    out = vol(keep.cut(cav))
    print(f"  volume di scheda+saldature fuori dalla cavita': {out:.2f} mm3")
    if out > 0.5:
        ok = False
    plug = parts["REF_spina_usb_b"][0]
    outp = vol(plug.cut(cav))
    print(f"  volume della spina USB fuori dalla cavita': {outp:.2f} mm3")
    if outp > 0.5:
        ok = False

    print("\n== cablaggio (connettori Dupont infilati) ==")
    for label, zone in wiring_keepouts().items():
        hits = []
        for name, (shape, _, _) in parts.items():
            if name.startswith("REF_arduino") or (name.startswith("REF_joystick") and "joystick" in label):
                continue
            v = common_volume(zone, shape)
            if not (v < 0.5):
                hits.append(f"{name} ({v:.0f} mm3)")
        outz = vol(zone.cut(cav))
        if outz > 0.5:
            hits.append(f"fuori dalla cavita' ({outz:.0f} mm3)")
        print(f"  {label}: {'libero' if not hits else 'TOCCA ' + ', '.join(hits)}")
        if hits:
            ok = False

    print("\n== giochi minimi tra componenti (mm) ==")
    pairs = [("REF_joystick_modulo", "REF_spina_usb_b"), ("REF_joystick_modulo", "REF_pulsante_corpo"),
             ("REF_pulsante_corpo", "REF_arduino_uno_componenti"), ("REF_pulsante_corpo", "REF_spina_usb_b"),
             ("REF_encoder", "REF_arduino_uno_componenti"), ("REF_joystick_modulo", "REF_arduino_uno_componenti")]
    for a, b in pairs:
        if a in parts and b in parts:
            print(f"  {a:22s} <-> {b:28s} {parts[a][0].distance(parts[b][0]):5.2f}")

    print("\n== corsa dell'analogico ==")
    cap = parts["REF_joystick_cappuccio"][0]
    tilt = JOY_TILT_DEG + JOY_TILT_MARGIN
    others = [n for n in parts if n not in ("REF_joystick_cappuccio", "REF_joystick_modulo")]
    hits = {}
    for direction in range(0, 360, 30):
        moved = joystick_tilted(cap, direction, tilt)
        bm = moved.BoundingBox()
        for n in others:
            bo = parts[n][0].BoundingBox()
            if (bm.xmax < bo.xmin or bo.xmax < bm.xmin or bm.ymax < bo.ymin or bo.ymax < bm.ymin
                    or bm.zmax < bo.zmin or bo.zmax < bm.zmin):
                continue
            v = common_volume(moved, parts[n][0])
            if not (v < 0.05):
                hits[n] = max(hits.get(n, 0.0), v)
    # distanza minima cappuccio - guscio a fine corsa nominale
    top_shell = parts["testa_guscio_superiore"][0]
    gap = min(joystick_tilted(cap, d, JOY_TILT_DEG).distance(top_shell) for d in range(0, 360, 45))
    print(f"  inclinato di {tilt:.0f} gradi ({JOY_TILT_DEG:.0f} di corsa + {JOY_TILT_MARGIN:.0f} di margine) in 12 direzioni: "
          + ("libero" if not hits else "TOCCA " + ", ".join(f"{n} ({v:.1f} mm3)" for n, v in hits.items())))
    print(f"  gioco minimo cappuccio - guscio a fine corsa ({JOY_TILT_DEG:.0f} gradi): {gap:.2f} mm")
    if hits:
        ok = False

    print("\n== fori sul piano comandi ==")
    top = parts["testa_guscio_superiore"][0]
    for label, (x, y) in (("analogico", (JOY_X, JOY_Y)), ("pulsante", (BTN_X, BTN_Y))):
        radii = sorted({round(e.radius(), 3) for e in top.Edges() if e.geomType() == "CIRCLE"
                        and abs(e.Center().x - x) < 1e-3 and abs(e.Center().y - y) < 1e-3
                        and DECK_Z - DECK_T - 0.1 < e.Center().z < DECK_Z + 0.1})
        print(f"  foro {label}: diametro {2 * radii[0]:.2f} mm (nominale {JOY_HOLE_D:.0f} + {PRINT_TOL} di gioco stampa)"
              if radii else f"  foro {label}: NON TROVATO")
        if not radii:
            ok = False
    return ok


# =============================================================================
# ESPORTAZIONE
# =============================================================================
def export_all(parts, outdir: Path):
    outdir.mkdir(parents=True, exist_ok=True)
    (outdir / "stl").mkdir(exist_ok=True)
    # solo i pezzi da stampare (le sedi dei componenti restano, i componenti no), senza colori
    fname = "fishing_rod_controller.step"
    assy = cq.Assembly(name=fname.rsplit(".", 1)[0])
    for name, (shape, _, kind) in parts.items():
        if kind == "print":
            assy.add(shape, name=name)
    assy.export(str(outdir / fname))
    old = outdir / "fishing_rod_controller_print.step"
    if old.exists():
        old.unlink()
    print(f"  scritto {outdir / fname}")
    for name, (shape, _, kind) in parts.items():
        if kind == "print":
            write_stl(shape, outdir / "stl" / f"{name}.stl")
    print(f"  scritti gli STL in {outdir / 'stl'}")


LABELS = {
    "testa_guscio_inferiore": "Testa, guscio inferiore", "testa_guscio_superiore": "Testa, guscio superiore",
    "manico": "Manico", "tappo_manico": "Tappo del manico", "punta_canna": "Punta della canna",
    "manovella": "Manovella del mulinello", "pomello": "Impugnatura della manovella",
    "REF_encoder": "Encoder rotativo (mulinello)", "REF_arduino_uno_scheda": "Arduino Uno",
    "REF_arduino_uno_componenti": "Arduino Uno", "REF_spina_usb_b": "Spina USB-B",
    "REF_joystick_modulo": "Modulo joystick", "REF_joystick_cappuccio": "Joystick analogico",
    "REF_pulsante_corpo": "Pulsante arcade", "REF_pulsante_tasto": "Pulsante arcade",
}
EXPLODE = {   # spostamento (mm, assi del modello) con esploso al 100 %
    "testa_guscio_inferiore": (0, 0, -55), "testa_guscio_superiore": (0, 0, 60), "manico": (-45, 0, 0),
    "tappo_manico": (-75, 0, 0), "punta_canna": (40, 0, 0), "manovella": (0, 45 * REEL_SIDE, 60),
    "pomello": (0, 75 * REEL_SIDE, 60),
    "REF_encoder": (0, 14 * REEL_SIDE, 60), "REF_spina_usb_b": (-30, 0, 0),
    "REF_joystick_modulo": (0, 0, 28), "REF_joystick_cappuccio": (0, 0, 88),
    "REF_pulsante_corpo": (0, 0, 125), "REF_pulsante_tasto": (0, 0, 125),
}


def tessellate_smooth(shape, tol=0.05, ang=0.14, normals=True):
    """Mesh (vertici, normali, triangoli) con freccia massima tol in mm e passo angolare ang in rad.

    Le normali vengono dalla superficie CAD (sfumatura pulita nel viewer). I vertici non
    sono condivisi tra facce diverse, quindi gli spigoli restano netti; lungo gli spigoli
    comuni i punti coincidono, quindi la mesh resta chiusa.
    """
    from OCP.BRep import BRep_Tool
    from OCP.BRepAdaptor import BRepAdaptor_Surface
    from OCP.BRepLProp import BRepLProp_SLProps
    from OCP.BRepMesh import BRepMesh_IncrementalMesh
    from OCP.TopAbs import TopAbs_REVERSED
    from OCP.TopLoc import TopLoc_Location

    BRepMesh_IncrementalMesh(shape.wrapped, tol, False, ang, True)
    V, N, T, off = [], [], [], 0
    for face in shape.Faces():
        loc = TopLoc_Location()
        tri = BRep_Tool.Triangulation_s(face.wrapped, loc)
        if tri is None:
            continue
        trsf = loc.Transformation()
        rev = face.wrapped.Orientation() == TopAbs_REVERSED
        surf = BRepAdaptor_Surface(face.wrapped)
        props = BRepLProp_SLProps(surf, 1, 1e-7)
        nn = tri.NbNodes()
        v, n = np.zeros((nn, 3)), np.zeros((nn, 3))
        for i in range(1, nn + 1):
            pnt = tri.Node(i).Transformed(trsf)
            v[i - 1] = (pnt.X(), pnt.Y(), pnt.Z())
            if normals and tri.HasUVNodes():
                uv = tri.UVNode(i)
                props.SetParameters(uv.X(), uv.Y())
                if props.IsNormalDefined():
                    d = props.Normal()
                    n[i - 1] = (d.X(), d.Y(), d.Z())
        t = np.array([tri.Triangle(i).Get() for i in range(1, tri.NbTriangles() + 1)], dtype=np.int64).reshape(-1, 3) - 1
        if rev:
            n, t = -n, t[:, [0, 2, 1]]
        # dove la normale non e' definita (poli, apici) usa la media dei triangoli vicini
        fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
        acc = np.zeros_like(v)
        for k in range(3):
            np.add.at(acc, t[:, k], fn)
        bad = np.linalg.norm(n, axis=1) < 0.5
        n[bad] = acc[bad]
        ln = np.linalg.norm(n, axis=1)
        n[ln > 0] /= ln[ln > 0, None]
        V.append(v), N.append(n), T.append(t + off)
        off += nn
    return np.vstack(V), np.vstack(N), np.vstack(T)


def write_stl(shape, path: Path, tol=0.03, ang=0.12) -> int:
    """STL binario senza triangoli degeneri (es. ai poli delle sfere). Ritorna il numero di triangoli."""
    v, _, t = tessellate_smooth(shape, tol, ang, normals=False)
    v = v.astype("<f4")
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    n = np.cross(b - a, c - a)
    ln = np.linalg.norm(n, axis=1)
    keep = ln > 1e-7
    rec = np.zeros(int(keep.sum()), dtype=[("n", "<f4", 3), ("a", "<f4", 3), ("b", "<f4", 3), ("c", "<f4", 3), ("attr", "<u2")])
    rec["n"], rec["a"], rec["b"], rec["c"] = n[keep] / ln[keep, None], a[keep], b[keep], c[keep]
    with open(path, "wb") as f:
        f.write(b"fishing rod controller".ljust(80, b" "))
        f.write(np.uint32(len(rec)).tobytes())
        f.write(rec.tobytes())
    return len(rec)


def export_viewer_data(parts, path: Path, tol=0.06, ang=0.2):
    printed = [s for (s, _, k) in parts.values() if k == "print"]
    bb = compound(printed).BoundingBox()
    head = parts["testa_guscio_superiore"][0].BoundingBox()
    meta = [["Lunghezza", f"{bb.xlen:.0f} mm"], ["Testa", f"{HEAD_LEN:.0f} x {head.ylen:.0f} x {DECK_Z - HEAD_CTRL[:, 3].min():.0f} mm"],
            ["Manico", f"{HANDLE_LEN:.0f} mm, diam. {2 * max(r for _, r in HANDLE_PROFILE):.0f}"],
            ["Fori comandi", f"{JOY_HOLE_D:.0f} + {BTN_HOLE_D:.0f} mm"], ["Scheda", "Arduino Uno R3"]]
    meshes = [{"meta": meta, "side": REEL_SIDE if REEL else 1}]
    for name, (shape, color, kind) in parts.items():
        v, n, t = tessellate_smooth(shape, tol, ang)
        v, t = v.astype("<f4"), t.astype("<u4")
        n8 = np.clip(np.round(n * 127), -127, 127).astype(np.int8)          # normali a 8 bit
        n8 = np.hstack([n8, np.zeros((len(n8), 1), dtype=np.int8)])         # 4 byte per vertice
        meshes.append({
            "name": name, "label": LABELS.get(name, name), "kind": kind, "color": [round(c, 3) for c in color],
            "explode": list(EXPLODE.get(name, (0, 0, 0))),
            "v": base64.b64encode(v.tobytes()).decode(), "n": base64.b64encode(n8.tobytes()).decode(),
            "t": base64.b64encode(t.tobytes()).decode(), "nv": int(len(v)), "nt": int(len(t)),
        })
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("[\n" + ",\n".join(json.dumps(m, separators=(",", ":")) for m in meshes) + "\n]\n")
    print(f"  scritto {path} ({path.stat().st_size / 1e6:.2f} MB, {sum(m['nt'] for m in meshes[1:])} triangoli)")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--no-export", action="store_true", help="non scrivere STEP/STL")
    ap.add_argument("--out", default=str(Path(__file__).parent / "out"))
    ap.add_argument("--viewer", default=str(Path(__file__).parent / "viewer" / "scene.json"))
    ap.add_argument("--no-checks", action="store_true", help="salta le verifiche di interferenza")
    ap.add_argument("--no-cache", action="store_true", help="ricostruisci la testa anche se e' in cache")
    ap.add_argument("-v", "--verbose", action="store_true", help="stampa i tempi delle fasi")
    args = ap.parse_args()
    global VERBOSE
    VERBOSE = args.verbose
    t0 = time.time()
    print("Costruzione...")
    outdir = Path(args.out)
    parts, cav = build_all(None if args.no_cache else outdir / ".cache")
    ok = True if args.no_checks else run_checks(parts, cav)
    export_viewer_data(parts, Path(args.viewer))
    if not args.no_export:
        print("\nEsportazione...")
        export_all(parts, outdir)
    esito = "saltate" if args.no_checks else ("OK" if ok else "CON PROBLEMI")
    print(f"\nFatto in {time.time() - t0:.0f} s - verifiche {esito}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
