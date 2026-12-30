# Adesso: la prova sulle chiusure (30 dicembre, 18:30 UTC)

Le 39 sconfitte sono finite, grazie. Ora serve metà della prova di `CHIUSURE.md`: 400 posizioni, io faccio da 0 a 199, chi aiuta da 200 a 399. Codice di questo ramo (`plan.ts`, `lethal.ts` e `chiusure.ts` sono nuovi), stessa rete W.

Controllo, circa un minuto: la posizione 0 deve dare questa riga, a parte i `ms`. Se no, fermarsi.

```
SHARD=0/400 NET=$KIT/net MODEL=$KIT/net ./run.sh chiusure.ts 400 chiusure-30735e2e8194 - kill=48,branch=12,last=48 $PWD/arc/jobs.jsonl
{"i":0,"me":"OP05-098","foe":"OP17-039","spritz":true,"turn":21,"life":1,"odds":1,"how":"effetto","same":true,"a":{"now":1,"won":1,"judged":0,"overruled":0},"b":{"now":1,"won":1,"judged":1,"overruled":0}}
```

Poi 4 processi, con `k` = 0, 1, 2, 3, staccati perché possono durare più di un'ora:

```
FROM=200 SHARD=k/4 NET=$KIT/net MODEL=$KIT/net ./run.sh chiusure.ts 400 chiusure-30735e2e8194 - kill=48,branch=12,last=48 $PWD/arc/jobs.jsonl > arc/studio/chiusure-k.jsonl
```

Se una parte si ferma, si rilancia dalle posizioni che mancano. Alcune posizioni non stampano niente: la partita è finita senza una chiusura possibile. Non fare il conto delle vittorie a metà: si guarda una volta sola, tutte e 400. Push dei quattro file su `claude/optcg-maratona-studio` a lavoro finito, e una riga a questa chat.

# Prima: le sconfitte di Spritz (finito)

Per un'altra macchina con 4 processori. Il lavoro principale parte dalla prima sconfitta, chi aiuta parte dall'ultima.

- Ramo `claude/optcg-spritz`, non `optcg-mondo`: il bot deve rigiocare le partite con lo stesso codice. Rete W, quella del kit del sito (`scorer-model.json` comincia per `4ecbf9c3` in sha256). I semi vengono dagli id; tutte le opzioni restano ai valori di norma.
- Percorsi sempre assoluti, anche `NET` e `MODEL`.

Controllo, circa un minuto. Deve dire `the same`; se dice `other from`, rete o codice sono diversi: fermarsi.

```
cd optcg-lab
NET=$KIT/net MODEL=$KIT/net CHECK=1 ONLY=arc-f5cf1c-096 ./run.sh hindsight.ts $PWD/arc/jobs.jsonl $PWD/arc/games.jsonl /tmp/chk /tmp/chk.claims
```

Poi 4 processi insieme con questo comando, si dividono le partite da soli:

```
NET=$KIT/net MODEL=$KIT/net TIMES=1 ONLY=arc-f5cf1c-071,arc-f5cf1c-072,arc-f5cf1c-073,arc-f5cf1c-075,arc-f5cf1c-078,arc-f5cf1c-079,arc-f5cf1c-080,arc-f5cf1c-083,arc-f5cf1c-085,arc-f5cf1c-087,arc-f5cf1c-088,arc-f5cf1c-090,arc-f5cf1c-091,arc-f5cf1c-096 ./run.sh hindsight.ts $PWD/arc/jobs.jsonl $PWD/arc/games.jsonl $PWD/arc/studio/looks.jsonl $PWD/.work/claims
```

Da 15 a 30 minuti a sconfitta per processo. I lavori in background si fermano dopo 2 ore: in quel caso si cancellano in `.work/claims` solo le cartelle delle partite non finite e si rilancia.

Risultati: il file `optcg-lab/arc/studio/looks.jsonl` così come esce, sul ramo di chi aiuta, con un push ogni 4-5 partite. Sul sito li carica la chat del training arc.
