# Studio della maratona e allenamento (ramo `claude/optcg-maratona-studio`)

Prompt: `DOPO-MARATONA.md`. Tutto con un comando per passo: `maratona.sh`.

**Fatto**
- Controllo dei dati (29 dicembre): 2.430 partite rigiocate uguali su 2.430; 441.352 scelte, 42.639 in cui la mossa giocata non è la preferita di W. Un decimo delle partite tenuto fuori per id.
- Regola 1 sui dati nuovi: 200 scelte, nessuna dipendenza dalle carte nascoste; il giudice che bara scoperto 199 volte su 200.
- Studio (30 dicembre, 01:20 UTC): le sei risposte in `misure/maratona.md`; le sezioni per il sito in `misure/maratona-pagina.json` (formato del resoconto di season: `title`, `limits`, `sections`).
- Allenamento, primo tentativo: A, B, C, D. Nessuna arriva al 51,5% sulle 2.400 partite di sviluppo (A 50,0%, B 49,5%). `STATO.md`, "Allenamento sulle partite della maratona".

**In corso**: secondo tentativo (E, F, G), scritto in `STATO.md` prima di allenare. Resta W finché una rete non supera l'esame.

**Per rifare tutto da zero**: `./setup.sh`, rete W dal sito come in `SITO.md` (dopo `site.py unpack` riscrivere `scorer-model.json` con `json.dumps` senza opzioni), poi `NET=cartella-di-W ./maratona.sh scan`, `test`, `judge`, `study`, `lessons`, `train B`, `sieve B`, `dev B`. I pesi e le righe non stanno nel repo.

**Per la chat principale**: il messaggio diretto non parte (questa sessione non può scrivere a un'altra), quindi vale questa pagina. Da mettere sul sito quando vuoi: le sezioni di `misure/maratona-pagina.json`, come parte del resoconto della maratona o come pagina a sé. Nessun file di rete da caricare: resta W.
