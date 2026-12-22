---
name: pixel-game-pipeline
description: Pipeline di Vins per fare giochi 2D in pixel art con Claude Code - Godot 4 con scene standard, asset generati con PixelLab e rifiniti da script, test con bot, video di anteprima, demo web per telefono ed exe Windows. Usala SEMPRE quando si inizia o si continua un gioco in pixel art, quando si parla di sprite, tileset, sfondi, animazioni, PixelLab, livelli, stanze, game feel di un platformer o di un gioco 2D, quando si deve mandare una demo giocabile o un video di gameplay, o quando l'utente chiede "facciamo un gioco", "nuovo gioco", "prototipo", anche se non nomina Godot. Per progetti Unity usa invece unity-gamedev (questa skill resta valida per asset, anteprime e metodo).
---

# Pipeline giochi pixel art (Godot + PixelLab)

Metodo nato dal progetto LUMEN (platformer di precisione, dicembre 2026). Rispondi in italiano, tono diretto.
L'idea di fondo: **non manca un plugin, manca un processo**. L'IA produce materia prima; il gioco bello esce
da script che la rifiniscono, da scene standard del motore e da prove automatiche che si guardano in video.

## Decisioni già prese (non richiederle)

- **Motore: Godot 4, GDScript, è la versione finale** per i giochi pixel art. Unity resta possibile per altri
  giochi o per un cambio di idea: per questo tutto si fa con nodi standard, che si traducono pezzo per pezzo.
  Se l'utente chiede Unity, passa a `unity-gamedev` e tieni di questa skill asset, anteprime e test.
- **Asset: PixelLab** (a pagamento, via API) + script Python che li adattano. Nessuna immagine entra nel gioco
  così com'è uscita.
- **Solo metodi standard del motore**: scene di nodi, `TileMapLayer` + `TileSet`, `CharacterBody2D` con
  `move_and_slide()`, `AnimatedSprite2D`/`SpriteFrames`, `Area2D` con segnali, `Camera2D`, `Parallax2D`,
  `CanvasLayer` + `Control`, azioni di input nel progetto. Niente `_draw()` a mano, niente collisioni scritte a
  mano, niente scene fatte solo di script. Motivo: la prima versione di LUMEN era un unico script, funzionava ma
  nell'editor la scena era vuota e l'utente l'ha giustamente presa per finta. Tutto deve aprirsi e modificarsi
  col mouse.
- **Giochi originali**: genere e meccaniche liberi, mai nomi, personaggi, grafica, livelli o musica di un gioco
  esistente.

## Come si lavora con l'utente

- All'inizio di un progetto o di un task grosso: riscrivi il suo prompt in versione migliore e mostraglielo,
  fai domande **solo se cambiano cosa costruisci** (2-4, a scelta multipla), proponi le skill adatte
  (`game-feel`, `research`, `prototype`, `game-ui-ux`...). Poi esegui senza fermarti.
- Una meccanica alla volta: implementa, prova col bot, mostra il video, poi la successiva.
- Ogni consegna dice cosa è stato verificato e cosa no (sensazione dei comandi, telefono vero, exe su Windows
  non si possono provare da qui: dillo).
- L'utente spesso è al telefono: manda **video MP4** e **link alla demo web**, non istruzioni da eseguire al PC.
- Nei bug: misura prima di cambiare codice. Metti a schermo il riquadro di collisione, stampa i valori, fai uno
  screenshot. Il "teletrasporto" di LUMEN è stato cercato due volte nel posto sbagliato; era lo sprite
  specchiato disegnato 64 px più in là, visibile al primo overlay.

## Le fasi

1. **Avvio progetto** - repo privato dedicato al gioco, `project.godot` alla radice, `CLAUDE.md` con regole,
   formati e comandi di test. Struttura e formati: `references/godot-project.md`.
2. **Ricerca breve sul genere** se la meccanica principale dipende dalla sensazione (salto, scatto, colpo):
   valori di riferimento e tolleranze prima di scrivere il controller. Skill `research` e `game-feel`.
3. **Nucleo giocabile in grigio**: personaggio + una stanza + la meccanica principale, con i valori nelle
   proprietà esportate della scena (si regolano senza toccare codice).
4. **Asset**: genera con PixelLab, adatta con script, tieni gli originali. Regole e prompt che hanno
   funzionato: `references/pixellab-assets.md`. Client pronto: `scripts/pixellab.py`.
5. **Livelli come scene**: una scena per stanza, oggetti riusabili come scene, il livello li collega coi segnali.
6. **Bot + test + video**: un giocatore automatico finisce il livello sulla scena vera; lo stesso script
   registra il video. Dettagli e comandi: `references/test-anteprima-consegna.md`, esempio
   `scripts/bot_test_example.gd`.
7. **Consegna**: demo web (pagina privata su Claude, giocabile da telefono coi comandi touch), exe Windows su
   richiesta, commit e push. `scripts/make_web_page.py` impacchetta l'export web.
8. **Rifinitura**: difficoltà (allarga le tolleranze prima di ridisegnare le stanze), game feel, audio, menu
   di pausa, testi e storia in risorse separate dal codice.

Prima di chiudere un task ripassa la lista in fondo a `references/test-anteprima-consegna.md`.

## Regole sugli asset, in breve

- `assets/` contiene solo file che il gioco carica. Originali, script, anteprime e metadati stanno in
  `art_source/` con un file `.gdignore` (Godot non la vede e non finisce nelle build).
- Gli originali PixelLab non si ritoccano a mano: si rigenera o si corregge lo script. Così tutta la grafica
  si può rifare senza toccare il gameplay (in LUMEN è successo due volte).
- Dopo ogni generazione **guarda l'immagine** prima di usarla, e rigenera senza rimpianti ciò che esce storto.
- Controlla il saldo prima e dopo; riferimenti di costo in `references/pixellab-assets.md`.

## Errori già fatti, da non rifare

Leggi `references/lezioni.md` quando qualcosa non torna in Godot (scene, test, export) o prima di impostare un
progetto nuovo: sono trappole concrete con la loro soluzione.
