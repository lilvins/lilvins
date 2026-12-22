# Progetto Godot: struttura, formati, regole

## Cartelle (la radice del repo è il progetto Godot)

```
<gioco>/
├── project.godot, export_presets.cfg     tasti, livelli di collisione, export Web e Windows
├── CLAUDE.md                             regole, formati, comandi di test (Claude lo legge a ogni sessione)
├── godot/
│   ├── levels/      una scena per livello + level.gd (regia: stanze, camera, sfondi, HUD, respawn)
│   ├── rooms/       una scena per stanza (terreno su TileMapLayer, oggetti, punti di spawn)
│   ├── player/      player.tscn (CharacterBody2D), player.gd, SpriteFrames
│   ├── objects/     oggetti riusabili, ognuno una scena (checkpoint, raccoglibili, molle, piattaforme...)
│   ├── enemies/, ui/, fx/, dialogue/, tilesets/, autoload/
│   └── tests/       bot e test che giocano le scene vere
├── assets/          SOLO file caricati dal gioco: <categoria>/ (hero, tiles, bg/<bioma>, items, ui, audio...)
├── art_source/      .gdignore; pixellab/ (originali) e <categoria>/ (script, manifest, anteprime, master audio)
├── tools/           script Python: originali -> asset di gioco, registrazione, pagina web
└── docs/            briefing, storia, ricerca
```

`export_presets.cfg`: `exclude_filter="art_source/*, docs/*, tools/*, build/*, godot/tests/*"`.
I file `.import` accanto agli asset sono di Godot e vanno committati. `build/` no.

## Formati che hanno funzionato (platformer; adattali al genere)

- Vista 640x360, tile 16 px, filtro texture "Nearest", stretch `canvas_items` con aspetto mantenuto.
- Sprite del personaggio in celle 64x64, rivolto a destra, linea dei piedi fissa (y=62). Nella scena:
  `AnimatedSprite2D` con `centered = false` e offset tale che l'origine del nodo sia ai piedi, al centro.
  Per girarlo si usa `flip_h` sullo sprite centrato sull'origine: mai specchiare spostando il disegno.
- Corpo di collisione più stretto del disegno (16x40 per uno sprite da ~28x44).
- Fisica a 60 tick/s, velocità in px/s, tempi in secondi, tutti come `@export` raggruppati.
- Livelli di collisione con nome: 1 mondo, 2 piattaforme attraversabili, 3 giocatore, 4 pericoli, 5 colpibili.
- Oggetti posati con l'origine a terra (centro in basso), così nelle stanze si piazzano all'altezza del suolo.

## Architettura

- **Le scene sono la fonte dei dati.** Stanze in `.tscn`, valori di movimento nelle proprietà esportate.
  Niente livelli in JSON letti da uno script: se servono script usa-e-getta per creare scene, dopo non si
  rilanciano (cancellerebbero le modifiche fatte nell'editor).
- **Stanza** (`room.gd`, `@tool`): nome, bioma, dimensioni, narrazione opzionale; figli `Solid`/`Props`
  (TileMapLayer che si dipingono), strati decorativi che si aggiornano da soli, `Objects`, `Spawns` (Marker2D).
- **Livello**: istanzia le stanze, tiene la camera bloccata sulla stanza corrente, cambia sfondo e musica per
  bioma, gestisce morte e respawn. Gli oggetti **emettono segnali**; il livello non li controlla ogni frame.
- **Autoload** solo per ciò che è davvero globale: `Audio` (bus Music e SFX), `Progress` (abilità, salvataggi).
- **Testi fuori dal codice**: dialoghi e narrazione come risorse (`.tres`), storia e tono in `docs/LORE.md`.
- **Varianti grafiche** dello stesso personaggio = un altro `SpriteFrames` con gli stessi nomi di animazione
  (in LUMEN il delfino del livello bonus sostituisce l'eroe cambiando due proprietà nell'istanza).
- Input: azioni nel progetto (tastiera WASD/frecce, gamepad) + `TouchScreenButton` in un CanvasLayer per il
  telefono. Menu di pausa con interruttori audio, "riprova dal checkpoint" e "ricomincia il livello".

## Sensazione dei comandi (platformer)

Valori finali di LUMEN, come punto di partenza: corsa 235 px/s, salto 500, gravità 2000 in salita e 2200 in
discesa, caduta massima 340, scatto 640 per 0,245 s con 0,04 s di fermo iniziale. Tolleranze: coyote time,
jump buffer, salto variabile, buffer anche per l'attacco. Un'azione deve partire nello stesso tick del tasto:
niente fotogrammi di caricamento prima dell'effetto (il colpo di LUMEN "aveva delay" per questo), e la
direzione si rilegge a ogni tick mentre l'azione dura. Se il gioco "è difficile", prima allarga tolleranze e
piattaforme e stringi le zone letali; le stanze si ridisegnano solo dopo.

## CLAUDE.md del gioco: cosa deve contenere

Regole (standard del motore, anteprima video, una meccanica alla volta, assets vs art_source, originalità),
formati (vista, tile, celle sprite, livelli di collisione), mappa delle cartelle, comandi di test che devono
stampare PASS, comandi di export, quali script rigenerano quali asset.
