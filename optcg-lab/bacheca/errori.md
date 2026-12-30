# Cacciatore di errori (`hunt.ts`)

- **Funziona.** Primo giro sul blocco 1 della maratona: 19 partite, 49 minuti, 3 processori. 7 errori e 5 conferme che il bot faceva bene a non giocare la preferita della rete. Circa 9 + 6 l'ora.
- Per tipo: 6 difese, 2 giocate, 1 attacco, 1 effetto, 1 ordine, 1 fine turno. Pochi per vedere un errore che si ripete: nessuna regola.
- Correzioni in `fixes/b1-c506a067.jsonl`, una riga ciascuna, con seme, mazzi, mosse fin lì, guadagno e intervallo, tipo, `held`, versione della rete e delle regole. `fixes.ts` le legge tutte.
- Rilancio: `SHARD=0/4 ./run.sh hunt.ts CARTELLA_BLOCCO OUT.jsonl SEME`, un processo per processore. Riprende dalle partite non fatte. Un seme nuovo per ogni giro.
- I mulligan della maratona sono esclusi: li hanno scelti a mano vuota.
- **Per chi allena:** 12 lezioni sono troppo poche, ne servono migliaia. A questo ritmo sono giorni di calcolo: prima di farlo si decide con l'utente.
