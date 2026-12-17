# Fishing rod controller

Controller a forma di canna da pesca da stampare in 3D, con dentro un **Arduino Uno**,
un **analogico** (foro Ø 22 mm) e **un pulsante arcade** (foro Ø 22 mm). Sul fianco destro
c'è una manovella da mulinello a un braccio, con un'impugnatura cilindrica orizzontale, montata su un
encoder rotativo (opzionale).

![Vista d'insieme](preview/01_vista.jpg)

| | |
|---|---|
| ![Dall'alto](preview/02_sopra.jpg) | ![Di lato](preview/03_lato.jpg) |
| ![Sezione](preview/04_sezione.jpg) | ![Interno](preview/05_interno.jpg) |
| ![Esploso](preview/06_esploso.jpg) | ![Gusci trasparenti](preview/07_trasparente.jpg) |

## File

| File | A cosa serve |
|---|---|
| `out/fishing_rod_controller.step` | **Da aprire in Autodesk Fusion.** I 6 pezzi da stampare, senza colori. I componenti non ci sono: restano solo i fori e le sedi per montarli |
| `out/stl/*.stl` | Un STL per pezzo, pronto per lo slicer (in posizione di montaggio: va orientato) |
| `fishing_rod_controller.py` | Sorgente parametrico (CadQuery): cambi i numeri in cima e rigeneri tutto |
| `viewer/` | Visualizzatore 3D per browser (dati in `scene.json`) |
| `preview/` | Immagini di anteprima |

### Aprire in Fusion

1. Scarica `out/fishing_rod_controller.step` sul computer.
2. In Fusion: **File > Apri > Apri dal mio computer** e scegli il file.
3. Ogni pezzo arriva come corpo separato con il suo nome.

Lo STEP contiene solidi "fermi", senza cronologia: in Fusion puoi forare, tagliare,
raccordare e aggiungere dettagli, ma le quote di base si cambiano più comodamente dallo
script (vedi sotto).

## Misure principali

| | |
|---|---|
| Lunghezza totale | 347 mm |
| Testa | 202 × 77 × 48 mm |
| Manico | 140 mm, Ø 29–39 mm |
| Fori sul piano comandi | 22,3 mm (22 + 0,3 di gioco per la stampa) |
| Parete dei gusci | 2,5 mm, piano comandi 3 mm |
| Pezzo più lungo da stampare | 202 mm (entra su un piano 220 × 220) |
| Volume totale dei pezzi | 244 cm³ pieni (indicativamente 180–220 g di PLA) |

## Componenti previsti

Le sedi sono disegnate su questi componenti. **Se i tuoi sono diversi basta cambiare i
parametri indicati e rigenerare.**

| Componente | Ipotesi usata | Parametri |
|---|---|---|
| Scheda | Arduino Uno R3 (68,6 × 53,3 mm, 4 fori standard) | `UNO_*` |
| Analogico | Modulo tipo KY-023 / "PS2" (PCB 34 × 26 mm, fori 26,67 × 20,32), corsa ±23° | `JOY_*` |
| Pulsante | Arcade a scatto per foro da 22 mm, corpo profondo fino a 30 mm, ghiera fino a 27,5 mm | `BTN_*` |
| Mulinello | Encoder rotativo EC11 / KY-040, boccola M7, albero Ø 6 a "D" | `REEL`, `ENC_*`, `CRANK_*` |
| Cavo | USB-A / USB-B Ø 5 mm, esce da un foro sul naso della testa (al posto della vecchia punta) | `CABLE_EXIT`, `CABLE_D` |

Il mulinello non era nella richiesta iniziale: si toglie con `REEL = False`, si sposta a
sinistra con `REEL_SIDE = +1`. La punta a sfera è tolta (`ROD_TIP = False`); con `CABLE_EXIT = "manico"` il cavo torna a uscire dal tappo.

## Pezzi da stampare

| Pezzo | Orientamento consigliato | Supporti |
|---|---|---|
| `testa_guscio_superiore` | Capovolto, piano comandi sul piatto | Solo sulla fascia esterna vicino al piano (primi 4 mm) |
| `testa_guscio_inferiore` | Pancia sul piatto, bordo in alto | Sotto i fianchi arrotondati, dal piatto |
| `manico` | In piedi, fondo sul piatto | Anello sotto la flangia in cima (sporge 2 mm) |
| `tappo_manico` | Faccia esterna sul piatto | No |
| `manovella` | Braccio piatto sul piatto, mozzo in alto | No |
| `pomello` | Punta in basso, perno in alto (con brim) | No |

Strato 0,2 mm, 3 perimetri, riempimento 15–20 %. PLA o PETG vanno bene.

## Ferramenta

- 6 viti autofilettanti **M3 × 16** per chiudere i gusci (dal basso). Per inserti a caldo
  M3 imposta `SCREW_PILOT_D = 4.0`.
- 4 viti autofilettanti **M3 × 6** a testa piccola (max 5,5 mm) per l'Arduino.
- 4 viti autofilettanti **2,9 × 6,5** (o M3 × 6) per il modulo joystick.
- Dado e rondella dell'encoder (di solito inclusi).
- Cavetti Dupont femmina e un cavo USB-A/USB-B.

## Montaggio

1. Guscio superiore: avvita il modulo joystick sulle 4 colonnine (cappuccio già montato,
   entra da sotto nella sede sferica), inserisci il pulsante dall'alto, fissa l'encoder
   nella piazzola laterale con il suo dado.
2. Guscio inferiore: avvita l'Arduino sulle 4 colonnine, con la presa USB verso il manico.
3. Collega la spina USB-B all'Arduino. Il cavo fa una curva verso il manico, torna in
   avanti passando sopra la scheda (sul lato sinistro, lontano dal pulsante) e si appoggia
   nel mezzo foro sul naso del guscio inferiore. Con un cavo USB-B a 90° la curva è più comoda.
4. Collega i cavetti (vedi sotto).
5. Appoggia il codolo del manico nella sua sede del guscio inferiore: la
   flangia del manico ha due piani che gli impediscono di ruotare.
6. Chiudi con il guscio superiore e stringi le 6 viti da sotto: il foro sul naso stringe il cavo.
7. Premi il tappo in fondo al manico.
8. Incolla l'impugnatura nel foro all'estremità della manovella e infila la manovella sull'albero
   dell'encoder.

### Collegamenti suggeriti

| Segnale | Pin Arduino |
|---|---|
| Joystick VRx / VRy | A0 / A1 |
| Joystick SW (clic) | D5 |
| Pulsante arcade | D4 e GND (`INPUT_PULLUP`) |
| Encoder CLK / DT | D2 / D3 (interrupt) |
| Alimentazione moduli | 5V e GND |

L'Arduino Uno non si presenta al PC come joystick USB: serve un programma sul PC che
legga la seriale, oppure la riprogrammazione del chip USB (ATmega16U2). Con un Arduino
Leonardo o Pro Micro la funzione joystick è nativa e la testa potrebbe essere più piccola.

## Rigenerare il modello

```bash
pip install -r requirements.txt
python fishing_rod_controller.py        # costruisce, verifica, esporta (circa 1-2 minuti)
python fishing_rod_controller.py -h     # opzioni
```

I parametri sono in cima allo script, raggruppati per componente. A ogni esecuzione lo
script controlla il risultato e segnala i problemi:

- ogni pezzo è un solido unico e valido;
- nessuna interferenza tra pezzi e componenti (volume comune nullo);
- Arduino e spina USB interamente dentro la cavità;
- spazio libero per i connettori Dupont sugli header;
- analogico libero a 25° di inclinazione in 12 direzioni (23° di corsa + 2° di margine);
- diametro reale dei due fori sul piano comandi.

Lo script aggiorna anche `viewer/scene.json`: per vedere il modello nel browser avvia un
piccolo server locale nella cartella `viewer` (`python -m http.server`) e apri la pagina.

## Limiti noti

- Le sedi di joystick e pulsante sono basate su misure tipiche, non sui tuoi pezzi:
  misurali con il calibro prima di stampare e correggi i parametri.
- Il modello non è stato né stampato né aperto in Fusion da chi l'ha generato: le
  verifiche sono geometriche (validità dei solidi, interferenze, re-import dello STEP).
- Il bordo del piano comandi è a spigolo vivo: si può raccordare in Fusion.
- Il gioco tra corpo del pulsante e componenti dell'Arduino è di 0,7 mm: un pulsante più
  profondo di 30 mm richiede di spostare il pulsante o abbassare la scheda.
