# Test, anteprima video, consegna

`G` = eseguibile di Godot 4.x (in cloud va scaricato da GitHub insieme agli export template Web e Windows).

## Bot e test

Un test è uno script `extends SceneTree` che carica il livello vero, preme le azioni di input e alla fine
stampa `PASS` o `FAIL` con i numeri (tick, morti, raccolti). Esempio completo: `scripts/bot_test_example.gd`
(corre, salta al bordo, scatta se la prossima piattaforma è fuori portata, una caduta voluta).

```
G --headless --path . --import
G --headless --path . --fixed-fps 60 -s godot/tests/<test>.gd            # deve stampare PASS
G --headless --path . --fixed-fps 60 -s godot/tests/<test>.gd -- trace   # stampa posizione ogni N tick
```

Due tipi, entrambi utili: **bot reattivo** (decide guardando la scena; resiste ai ritocchi del livello) e
**partita registrata** rigiocata tick per tick (trova ogni regressione di movimento, ma va riregistrata quando
cambiano movimento o stanze). Un test con comandi casuali ha trovato due bug veri di movimento.
Dopo ogni modifica rilancia **tutti** i test, non solo quello nuovo.

## Video di anteprima

```
xvfb-run -a G --rendering-driver opengl3 --path . --write-movie out/f.png --fixed-fps 60 \
    --resolution 1280x720 -s godot/tests/<test>.gd -- movie
ffmpeg -framerate 60 -i out/f%08d.png -i out/f.wav -c:v libx264 -pix_fmt yuv420p -crf 20 -c:a aac -shortest gioco.mp4
```

Il video deve mostrare il percorso completo e **almeno una morte con respawn**. Prima di mandarlo componi un
foglio di 6 fotogrammi e guardalo: è lì che si vedono sprite fuori posto, testi tagliati, sfondi sbagliati.
Accompagnalo con l'elenco di problemi visti e correzioni.

## Demo web per telefono

```
G --headless --path . --export-release Web build/web/index.html
python3 -I <skill>/scripts/make_web_page.py      # dalla radice del repo: crea build/page
```

Lo script spezza motore e dati in pezzi JSON (le pagine su Claude accettano solo html/js/json/png con un tetto
di dimensione) e li ricompone nel browser; imposta `TITLE` e `SEARCH` in cima. Poi:
- prova in locale con Playwright (Chromium con `--use-gl=swiftshader --enable-unsafe-swiftshader
  --ignore-gpu-blocklist`), anche in formato telefono con touch, controllando che non ci siano errori in console;
- crea o aggiorna la pagina (artifact privato). Aggiornando una pagina esistente bastano `index.html`,
  `index.js` e i pezzi del `.pck`; i pezzi del motore restano. Di' "ho creato/aggiornato la pagina", non
  "pubblicato";
- per una demo che parte da un altro livello: cambia `run/main_scene` solo per l'export e poi ripristinalo.

GDScript, non C#: C# non esporta su web.

## Windows

`G --headless --path . --export-release Windows build/windows/<Gioco>.exe`, poi manda l'exe in chat.

## Prima di chiudere un task

- [ ] import pulito, tutti i test PASS
- [ ] video guardato (foglio di fotogrammi) e mandato
- [ ] demo web aggiornata se il cambiamento si vede, link mandato
- [ ] commit e push sul repo del gioco; `CLAUDE.md` e `README.md` aggiornati se sono cambiati comandi o cartelle
- [ ] nel messaggio: cosa è fatto, cosa è verificato, cosa non si è potuto provare, limiti noti
