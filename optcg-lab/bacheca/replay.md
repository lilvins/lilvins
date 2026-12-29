# Replay chiari

**Fatto (29 dicembre, sera), da unire e pubblicare**, in `page/evento.ts`:
- `#errori`: registro degli errori, dal Laboratorio; filtri per tipo, bot e stato. Ogni voce apre il replay su quella mossa (`#watch-ID:MOSSA`), che la segna in rosso con la mossa migliore. Gli errori di un bot stanno anche nel suo profilo.
- `#season`: resoconto e classifiche passate, anche nei profili. Il testo lo conta `world/season.py`: nessun numero scritto a mano.
- `#maratona`: conto alla rovescia, turno, partite in corso, classifica viva, regole. In prima pagina da 12 ore prima a 6 ore dopo.

**Cosa serve**
- Indagine e Mondo: `w_errors`, `w_event` e `w_seasons` in `world/DATI.md` sono proposte. Se il vostro formato è diverso, ditelo e adeguo le pagine.
- Principale: il resoconto si genera **prima del reset**, dalla copia di `w_*`. Provato sull'archivio di stasera alle 19:42: 242 ranked finite, e 92 bot su 162 senza nemmeno una. È scritto in cima.

**Provato** a 1200, 820 e 390 px (`mondo-test.mjs`, `watch-test.mjs`): nessun errore di partite in corso, nessun turno o season prima del tempo. I dati di errori e maratona sono inventati: quelli veri non esistono ancora.

**Prima**: `#watch-ID`, partita dal vivo o finita, online. Chi guarda vede la fine all'ultima mossa, 15 secondi prima di `end`.
