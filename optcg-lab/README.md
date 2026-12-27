# optcg-lab

Il laboratorio del bot di One Piece Card Game: prove, misure e correzioni attorno a [open-optcg](https://github.com/daavoo/open-optcg) (MIT, © daavoo).
open-optcg è la **base** su cui gioca il bot; [`optcg-engine`](../optcg-engine) è il **controllo** indipendente scritto da noi.
Progetto amatoriale, non affiliato a Bandai. Lo stato dei lavori è in [STATO.md](STATO.md).

## Preparazione

```sh
./setup.sh          # scarica open-optcg al commit usato qui, applica patches/rules.patch, prepara rete e controllo in .work/
```

## Prove

```sh
python3 lockstep.py 1000 seme random   # stesse partite sui due motori, stato confrontato dopo ogni mossa ("rules" = partite più sensate)
./run.sh hidden-test.ts 40             # il bot vede solo ciò che vedrebbe un giocatore? (esce con errore se no)
python3 match.py net rules 600 seme    # bot contro bot: random, rules (regole di open-optcg), net (la loro rete), rust:PESI (il nostro bot)
./run.sh parity.ts 100                 # la rete in ONNX sceglie come l'originale
./tests.sh                             # tutti i test di open-optcg più i nostri, sulle regole corrette (lungo)
```

`match.py` e `lockstep.py` usano 4 processi (`JOBS=n` per cambiare). Ogni blocco di 4 partite usa le stesse mescolate: i due mazzi, da primo e da secondo.

## File

- `control.ts`, `follow.ts`, `lockstep.ts`: il ponte tra i due motori. Traduce ogni mossa e si ferma alla prima differenza.
- `hidden.ts`, `hidden-test.ts`: ridistribuzione delle carte nascoste e test della regola 1.
- `rust.ts`: fa giocare un bot di `optcg-engine` sul tavolo di open-optcg.
- `net.ts`, `export_onnx.py`, `parity.ts`: la rete `model-v71-ppo` di open-optcg in ONNX, circa 15 volte più veloce su CPU. I pesi non sono nel repo.
- `patches/rules.patch`: le nostre correzioni alle regole di open-optcg (MIT, stessa licenza dell'originale: `patches/LICENSE.open-optcg`). Contiene anche `test/lab-rules.test.ts`, un gruppo di test per ogni correzione. I vecchi test di open-optcg con mazzi di poche carte usano `ruleChecks.emptyDeckLosesAtOnce = false`.

## Errori corretti in open-optcg

Trovati confrontando i due motori e controllati sui testi e sulle regole ufficiali ([Comprehensive Rules 1.2.2](https://en.onepiece-cardgame.com/pdf/rule_comprehensive.pdf)).

| Dove | Prima | Regola |
|---|---|---|
| Costi "puoi X: Y" (13 carte con lo stesso schema, tra cui il Leader OP17-039) | con la mano vuota l'effetto era gratis: Rocks pescava 2 carte a ogni attacco del Leader | 8-3-1-3 |
| Giocare più carte con un effetto (OP17-118) | a campo pieno la seconda carta non veniva giocata | testo |
| OP17-054, attivazione | si poteva usare anche da riposata | 8-3-1-3 |
| OP17-049, +1000 in difesa | andava sempre alla carta attaccata, mai a un possibile blocker | testo |
| OP17-056 | solo personaggi avversari; vale anche per i propri | testo |
| OP17-044, obbligo di attacco | restava attivo anche con l'effetto annullato | 8-2-1-1 |
| Mazzo a zero | si perdeva solo alla pescata successiva; le carte guardate in una ricerca contano ancora nel mazzo | 9-2-1-2, FAQ OP01-016 |

## Differenze rimaste, tutte innocue

- open-optcg nasconde i counter quando l'attacco è già fermato, e l'evento OP16-058 quando non farebbe nulla.
- OP17-042 chiede "vuoi usarlo?" anche con meno di 3 carte da mostrare; rispondere sì non fa nulla.
- La scelta tra risposte equivalenti (ordine di due carte uguali, bersaglio quando non ce n'è) viene saltata.
- Una sconfitta contemporanea per mazzo vuoto sarebbe un pareggio: qui perde chi è di turno.
