# riftbound-lab

Analisi preliminare per un bot di Riftbound, sul modello di [optcg-lab](../optcg-lab). Aggiornata il 29 dicembre 2026.
Per ora qui non c'è nessun motore né bot. Progetto amatoriale: Riot Games non lo approva né lo sponsorizza.

## TurnSeer

Fonte: [articolo di Subversion](https://subversion.ai/blog/turnseer), dicembre 2026, letto per intero con i suoi grafici. Il sito turnseer.com non è stato provato.

| | Cosa dice l'articolo |
|---|---|
| Cos'è | un modello "generalista" per giochi di carte, oggi su Magic e Riftbound; servizio online con iscrizione gratuita finché i server reggono |
| Risultato dichiarato | "fino al 75%" di vittorie contro giocatori di vertice "in certi formati" |
| Grafico su Riftbound | tre tratti, ognuno misurato contro il livello precedente: il primo arriva a circa 100%, il secondo a circa 90%, il terzo a circa 67% ed è ancora in crescita |
| Livelli umani | tre linee "circa": principiante, medio, esperto di vertice. L'ultima è superata a metà circa del terzo tratto |
| Leggende | 29 percentuali, da 66,3% a 49,7%, dopo "milioni di partite" contro leggende a caso |
| Strumenti | revisione della partita: probabilità di vittoria, mossa consigliata, costo dell'errore in punti |

**Cosa non dice:** algoritmo, rete, ricerca in avanti, hardware, tempi, numero di partite contro umani, chi erano, in quale gioco vale il 75%, intervalli di errore. Non pubblica codice, pesi o dati. L'unità dell'asse orizzontale non è indicata.

**Ipotesi nostre:** il grafico a livelli fa pensare a self-play contro versioni congelate, come la lega di optcg-lab. Il 75% va letto come dichiarazione dell'azienda, non come misura verificata.

**Cosa riusiamo:** la scala a livelli congelati, le partite contro leggende a caso come controllo dell'equilibrio, la revisione degli errori (optcg-lab ha già `review.ts`). Il metodo no: non è pubblicato.

## Basi per il motore

`coverage.py` confronta gli elenchi di carte **senza eseguire i motori**. Riferimento: 1.085 carte ufficiali e 454 mazzi da torneo, raccolti da snowball7241 dal sito di Riot.

| | snowball7241/riftbound-sim | m-ahmed-elbeskeri/riftbound-simulator | heben750-prog/riftbound-engine | Lawliet-ai/riftbound-automation-engine |
|---|---|---|---|---|
| Linguaggio | Rust, Python | TypeScript, Rust | TypeScript | TypeScript |
| Licenza | **nessuna** | nessuna sul progetto; MIT sul motore di partenza | MIT | MIT |
| Carte nominate nel codice | 1.085 | almeno 1.083 | almeno 1.080 | 905, manca il set Radiance |
| Mazzi da torneo interi | 454 su 454 | 454 su 454 | almeno 453 su 454 | 393 su 454 |
| Test contati nei file | 729 | 3.942 | 193 | 5.133 |
| Velocità **dichiarata**, 1 processo | 130.000 decisioni/s | 4.200 decisioni/s (Rust) | non indicata | non indicata |
| Bot già pronto | rete PPO, partite al meglio di 3 | rete e ricerca | no | dimostrativo |
| Commit guardato | 07d2c16 | dca6da1 | d6f5823 | 3e53976 |

- **Limiti di questa tabella.** "Nominata" non vuol dire "giocata bene". Velocità ed esito dei test sono dichiarati dagli autori: non li abbiamo misurati. snowball7241 è il riferimento della prima riga, quindi il suo 1.085 è scontato; il suo README dichiara 5 carte non supportate, tutte vietate in Standard.
- **Un errore di dati trovato.** Costo e might di 1.066 carte confrontati tra i due progetti più completi: una sola differenza, OGN-187. Il sito ufficiale dice 4 di energia; m-ahmed-elbeskeri e Riftcodex dicono 3.
- **Riftcodex non basta:** ha 862 carte su 1.085, senza Radiance.
- **alpharune non è stato aperto.** Secondo il README di m-ahmed-elbeskeri non ha licenza e circa il 41% delle carte aveva lacune in un controllo di maggio 2026. Notizia di seconda mano.
- **Senza licenza** non abbiamo il permesso di copiare, modificare o ripubblicare il codice: serve il sì dell'autore.

## Il vincolo di Riot

[Policy per gli sviluppatori](https://developer.riotgames.com/policies/riftbound), letta il 29 dicembre 2026. Tra gli usi che "non saranno approvati":

- app che fanno giocare a Riftbound con regole applicate in automatico;
- client dedicati al solo Riftbound;
- app che pubblicano o conservano dati che definiscono il meta, cioè uso e percentuali di vittoria di mazzi, carte e matchup.

La policy parla di app e prodotti per i giocatori. Nelle due pagine lette non c'è un'eccezione per la ricerca privata, e nemmeno un divieto esplicito. Una pagina di sparring pubblica o una matrice dei matchup in questo repo, che è pubblico, ricadrebbero invece negli esempi vietati.

## Piano proposto (da approvare)

Ogni risultato riporta numero di partite e intervallo al 95%. I semi finali si estraggono al momento della misura.

| Fase | Lavoro | Superata se |
|---|---|---|
| 0. Base | eseguire i motori candidati sulla stessa macchina, con gli stessi mazzi | velocità e test misurati da noi; licenza chiara per la base scelta |
| 1. Regole | due motori indipendenti, stesse partite, stato confrontato dopo ogni mossa; 2 mazzi | 10.000 partite senza differenze inspiegate |
| 2. Meta | 8 leggende, test scritti dalle regole ufficiali senza guardare il codice | 2.000 partite per leggenda senza differenze inspiegate; 0 dipendenze dalle carte nascoste |
| 3. Giocatore | rete unica, self-play con lega, poi ricerca a carte nascoste | intervallo tutto sopra il 50% contro la versione precedente (2.000 partite) e contro il miglior bot pubblico utilizzabile (400); sfruttatore dedicato non oltre il 60% |
| 4. Prova umana | partite contro chi ha chiesto il progetto, con revisione degli errori | almeno 100 partite, risultato riportato qualunque sia |

- **Diverso da optcg-lab:** la matrice dei matchup umani non è un criterio. Lì è rimasta non superata, e qui raccogliere quei dati tocca la policy.
- **Rischio principale:** 4 processori e nessuna GPU. Lì l'allenamento si è fermato per questo.
