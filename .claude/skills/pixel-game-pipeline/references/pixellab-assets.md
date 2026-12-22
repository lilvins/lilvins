# Asset con PixelLab

## Accesso

- API v2, host `api.pixellab.ai`. La chiave non si incolla mai in chat né nei file: in una sessione cloud si
  salva come segreto di rete dell'ambiente per quell'host (strumento di richiesta credenziali) e l'host deve
  essere tra quelli consentiti; su PC variabile `PIXELLAB_API_KEY`.
- `scripts/pixellab.py`: `image(prefisso, descrizione, larghezza, altezza, seed)`,
  `animate(prefisso, fotogramma, azione, frames)`, `balance()`. Scrivi uno script di generazione nel repo del
  gioco (in `art_source/<categoria>/`), con descrizioni e seed, così ogni asset si può rifare.
- Gli endpoint cambiano: se una chiamata fallisce, leggi la documentazione attuale dell'API prima di insistere.

## Cosa chiedere e come

| Serve | Come |
|---|---|
| Personaggio | Immagine singola 64x64, "single game character for a side-scrolling platformer, side view facing right, whole body visible and centered". Poi le animazioni partono da quel fotogramma. |
| Animazione | `animate` dal fotogramma base, primo e ultimo uguali per un ciclo; descrivi l'azione e aggiungi "staying in place". Restituisce 64x64 (7 fotogrammi chiedendone 6: scarta il doppione). |
| Terreno | Generatore di tileset, oppure texture grande per l'interno + bordi separati; mai tile 16x16 chiesti uno a uno. |
| Piattaforme, spuntoni | Una striscia lunga (es. 128x48), poi lo script la taglia in sinistra/centro/destra. |
| Oggetti | Un soggetto per immagine, mai sotto 32 px (a 16 px esce male), sfondo trasparente. |
| Sfondi | Immagine piena 640x360. Per un cielo scrivi anche cosa NON vuoi: "sky only, no ground, no terrain, no platforms" (altrimenti aggiunge finto terreno). |

- Chiudi ogni descrizione con lo stesso suffisso di stile per tutto il gioco (es. ", thick dark outline, clean
  pixel art, 16-bit style" + la tavolozza), così gli asset stanno insieme.
- Cambia `seed` per avere alternative; tieni nel repo quella scelta.
- Guarda ogni risultato. Difetti tipici: cornici o terreno non richiesti, soggetto tagliato, dimensioni del
  soggetto diverse tra immagini, linea dei piedi che si sposta tra i fotogrammi.

## Dallo originale all'asset di gioco (script in `tools/`)

Lo script fa ciò che l'IA non garantisce:
- ritaglia e **allinea ogni fotogramma alla stessa linea dei piedi** e allo stesso centro (se no l'animazione
  "balla"; è stato il difetto dei primi fotogrammi di LUMEN);
- porta il soggetto alla scala giusta rispetto al mondo (confronta con il corpo di collisione e con i tile);
- compone il foglio (una riga per animazione, celle fisse) e scrive il `SpriteFrames` `.tres` con i nomi di
  animazione che il codice usa;
- ricava le pose mancanti per rotazione o deformazione (salto, caduta, scatti) quando non vale la pena
  generarle, e le varianti di colore (es. "scatto speso");
- taglia strisce in pezzi, costruisce atlanti e TileSet, misura la superficie calpestabile di una piattaforma
  per mettere la collisione dove si vede.

Costi reali: sfondi, terreno e oggetti di tre ambienti circa 0,33 $; un personaggio con ciclo, tre
piattaforme e un cielo pochi centesimi. Il costo non è il limite: lo è la pazienza di rigenerare.

## Limiti onesti

- L'IA non fa level design e non garantisce coerenza tra animazioni lunghe: per un attacco o una posa precisa
  spesso serve rigenerare più volte o ritoccare.
- Pose ricavate per rotazione sono accettabili per un prototipo, non per la versione finale del protagonista.
- Audio: suoni e musica di LUMEN sono sintetizzati da script; funzionano, non sono una colonna sonora.
