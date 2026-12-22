# Fare giochi pixel art in solo con Claude: il file finale

Scritto il 22 dicembre 2026, alla fine del progetto LUMEN (platformer di precisione, Godot 4).
La versione operativa di questo documento è la skill `pixel-game-pipeline` in `.claude/skills/`: Claude la
carica da solo quando si lavora a un gioco pixel art. Questo file è la versione da leggere.

## 1. La domanda di partenza e la risposta

**Domanda:** online si vedono dev fare giochi notevoli solo con Claude. Cosa mi perdo? Quale plugin? Perché
PixelLab, anche pagando, non mi dava niente di decente?

**Risposta:** non mancava un plugin, mancava un processo. Chi ottiene bei risultati non ha uno strumento
segreto: tratta l'IA come un fornitore di materia prima e mette intorno tre cose che l'IA da sola non dà.

| Cosa pensavo mancasse | Cosa mancava davvero |
|---|---|
| Un plugin o un modello migliore per la pixel art | Script che rifiniscono ogni immagine prima che entri nel gioco |
| Prompt più furbi | Chiedere a PixelLab la cosa giusta: un soggetto per immagine, mai sotto 32 px, strisce da tagliare, animazioni dal fotogramma base |
| Un'IA che "anima perfettamente" | Allineare ogni fotogramma alla stessa linea dei piedi e alla stessa scala: è questo che fa sembrare coerente un'animazione |
| Fare tutto dentro la chat | Un repo, un `CLAUDE.md` con le regole, test automatici e un video a ogni passo |
| Un motore "che Claude sa usare" | Usare il motore nel modo standard, così il progetto si apre, si capisce e si modifica nell'editor |

## 2. Cosa abbiamo costruito davvero

- Un gioco Godot 4 fatto di scene standard: prologo, capitolo 1 da otto stanze, un livello bonus.
- Movimento rifinito su ricerca (salto variabile, tolleranze, scatto in 8 direzioni), colpo di lanterna,
  un nemico, dialoghi e narratore, storia in 7 capitoli scritta, menu di pausa con audio e ricomincia.
- Grafica di tre ambienti, oggetti, effetti e un secondo personaggio generati con PixelLab e adattati da script.
- Test che giocano il gioco da soli, video registrati dal gioco, demo web giocabile da telefono, exe Windows.
- Spesa PixelLab complessiva: nell'ordine di qualche decina di centesimi.

## 3. La pipeline, passo per passo

1. **Prompt migliorato e poche domande.** Ogni richiesta grossa viene riscritta in forma precisa; domande solo
   se cambiano cosa si costruisce.
2. **Repo e regole.** Repo privato per il gioco, `CLAUDE.md` con regole, formati e comandi di test.
3. **Ricerca breve** se la meccanica dipende dalla sensazione dei comandi.
4. **Nucleo in grigio.** Personaggio, una stanza, la meccanica principale; valori regolabili dall'editor.
5. **Asset.** PixelLab genera, uno script adatta, gli originali restano in `art_source/`; in `assets/` solo
   ciò che il gioco carica.
6. **Livelli come scene.** Una scena per stanza, oggetti riusabili, segnali verso il livello.
7. **Bot, test, video.** Un giocatore automatico finisce il livello; lo stesso script produce il video con
   percorso completo e almeno una morte.
8. **Consegna.** Pagina web privata su Claude per il telefono, exe su richiesta, commit e push.
9. **Rifinitura.** Difficoltà, game feel, audio, testi.

Motore: **Godot è la versione finale** per i giochi pixel art. Resta aperta la porta a Unity per altri giochi
o per un cambio di idea: lavorando con nodi standard la traduzione è pezzo per pezzo.

## 4. Gli errori fatti (e cosa hanno insegnato)

- **Gioco disegnato da un unico script.** Funzionava, ma in Godot la scena era vuota. Da allora: solo metodi
  standard del motore.
- **Animazioni "buggate" dopo una rigenerazione.** I fotogrammi non erano allineati tra loro. Ora lo fa lo script.
- **Il "teletrasporto".** Cercato due volte a intuito; trovato in un minuto mettendo a schermo il riquadro
  della logica accanto allo sprite. Prima si misura.
- **Salti "difficilissimi".** Risolto allargando tolleranze e piattaforme, senza ridisegnare le stanze.
- **Colpo "con delay".** C'era un fotogramma di caricamento prima dell'effetto e la direzione veniva letta una
  volta sola. Un'azione parte nel tick del tasto.
- **Cartelle asset in disordine.** File di gioco mescolati a script e anteprime. Ora sono separati.
- **Valori che "non si applicavano".** Le istanze nelle scene avevano copiato i vecchi valori.

## 5. Prompt modello per iniziare il prossimo gioco

> Nuovo gioco pixel art con la nostra pipeline (skill pixel-game-pipeline).
> Genere: …  Meccanica principale: …  Tono e ambientazione: …
> Piattaforme: web per telefono + Windows. Originale, niente copiato da giochi esistenti.
> Prima consegna: una stanza giocabile con la meccanica principale, video del bot e link alla demo.
> Migliora questo prompt, fammi domande solo se servono, poi esegui.

## 6. Limiti che restano

- Il level design bello va provato a mano e corretto a giri: l'IA lo rende giocabile, non memorabile.
- Le animazioni del protagonista di qualità finale chiedono più rigenerazioni o ritocco manuale.
- Sensazione dei comandi, telefono vero ed exe su Windows li puoi verificare solo tu.
- Musica e suoni sintetizzati da script reggono un prototipo, non un'uscita.

## 7. Cloud di Claude o un server proprio

- **Cloud di Claude** (com'è stato fatto tutto LUMEN): sviluppo, generazione asset, test, video, build. È
  temporaneo: ciò che conta va su GitHub e nelle pagine demo.
- **Un server proprio** serve per ciò che deve restare acceso e raggiungibile: ospitare le demo con un proprio
  indirizzo, backend o database (classifiche, salvataggi online), lavori lunghi o programmati.
- Per un gioco pixel art in single player il server non è necessario.

## 8. Dove sta cosa

- Skill: `.claude/skills/pixel-game-pipeline/` (istruzioni, riferimenti, script riusabili).
- Gioco di riferimento: repo `lumen-platformer` (`CLAUDE.md`, `docs/BRIEFING_GODOT.md`, `docs/LORE.md`).
