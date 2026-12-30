# Piani per incrocio, gruppo 1

- **Partite di Spritz come lezioni (`school.sh`), parte 6 di 7**: ripartita alle 17:27 UTC con `school.ts` corretto (commit d379fa2: le righe col difetto si rifanno), rete G, regole 3c2b58. Intanto Lontano turns=5 è in pausa a 36 righe su 48 consegnabili, non chiuso.
- **Lontano, turns=2, parte 6 di 7**: finita, `misure/notte/lontano-2-6.jsonl.gz`, 48 righe su 48, 0 errori, 20 minuti, rete G, `scored` a 1035078, b 350735. Risultati non guardati.
- **Lontano, turns=3, parte 6 di 7**: finita, `misure/notte/lontano-3-6.jsonl.gz`, 48 righe su 48, 0 errori, 33 minuti, rete G, `scored` a 1845962, b 370553. Risultati non guardati.
- **Lontano, turns=5, parte 6 di 7**: 36 righe su 48; un processo chiuso per memoria finita. Riprese alle 16:56 UTC le 12 mancanti (stessi `i`, stesso seme) con PAR=4 invece di 8. Risultati non guardati.
- **Sei DON!! contro ST10-002, parte 6 di 7**: fermata su richiesta (superata), righe tenute da parte e non contate.
- **Sfida 100 contro 100, parte 6 di 7**: **finita**, `misure/cento/parte-6.jsonl`, 428 righe su 428, 0 errori, 95 minuti, PAR=10, rete G verificata (dd45d5e90defcce2). Risultati non guardati. 
- **128 modi, parte 6 di 7**: finita, `misure/notte/modi128-6.jsonl.gz`, 48 righe su 48, 0 errori, 33 minuti, PAR=4, `scored` a 1461887, b 281158. Risultati non guardati.
- **Piani al livello massimo, parte 5 di 7**: finita alle 09:59 UTC. `misure/notte/piani-max-5.jsonl.gz`: 140 righe su 140 previste, 0 errori, 0 partite senza vincitore. Risultati non guardati. Computer libero.
- **Seconda misura della notte (bot del mondo), parte 5/7**: finita alle 08:49 UTC, PAR=8. `misure/notte/esame-mondo-5.jsonl.gz`: 112 partite su 112 previste per questa parte, 0 errori. `scored` (somma dei 4 processi): a 1686434, b 436777. Risultati non guardati. Computer libero.

- **Esame della notte, parte 11 di 12: finita alle 07:40 UTC**, PAR=8, ramo comune 787accd. `misure/notte/esame-11.jsonl.gz`: **96 partite, non 100**, 0 errori, una riga per `i`, 24 blocchi interi. Le 1.200 partite sono 300 blocchi da 4 divisi in 48 pezzi: le parti 0, 1 e 2 ne hanno 112, le altre 96, quindi non manca niente. `scored` (somma dei 4 processi): a 1539292, b 637313. Risultati non guardati.

**FINITO, 30 dicembre, 06:15 UTC.** 12 incroci, fasi A, C, D e G, 24 schede `.md` e 24 `.json` in `misure/piani/`. Restano alla principale E, F, il verdetto con la correzione e la pagina.

- **Conferme**: 23 in fase D (`confirm`) e 14 in fase G, contro l'avversario col suo piano (`both.confirm`). Sopra lo zero da sole: EB05-010 contro OP14-001 (D +1,9, p 0,030; G +1,4, p 0,010) e OP17-039 contro OP18-021 (D +2,0, p 0,13; G +3,5, p 0,0145). Fatti i conti sulle sole 37 di questo gruppo, nessun miglioramento passa Benjamini-Hochberg al 5%. Passa solo un peggioramento: OP18-060 contro OP17-039, −4,8, p 0,0003.
- **Suggerimento, non un criterio deciso prima**: OP17-039 contro OP18-021 ha avuto lo stesso piano (`linlin-kaido / incassare`) in D e in G, tutte e due le volte sopra lo zero. Quello che cambia davvero: OP17-048 al turno 7 da primo, dal 29 al 74% delle partite. Se si vuole sapere se è vero serve una serie nuova più grande, scritta prima.
- **Dado con i due piani** (`both.start`, 2.000 partite per incrocio). Conviene cominciare, a tutti e due i mazzi: OP18-021–OP15-058, ST10-002–OP15-058, OP15-058–OP18-060, OP15-058–EB05-010, OP18-060–OP14-001, OP13-001–OP14-001, OP14-001–EB05-010. Conviene andare secondi: OP17-039–OP18-021, OP17-039–OP18-060, OP18-021–OP14-001. Uguale: OP17-039–EB05-010, ST10-002–OP14-001.
- **`imbloccabile`** (OP17-039 contro OP18-060), rifatto con lo strumento corretto: −5,5 ±2,7.

- `LOG=2` in `starve.ts`: ogni variante riporta anche che cosa ha messo in campo, per vedere se la curva entra davvero.

- 30 dicembre, 01:30 UTC: **fase A finita** (12 incroci, 12.000 partite, 0 errori). 144 candidati scritti in `misure/piani/candidati-1.json`. **C e D finite su tutti e 12 gli incroci** (23 conferme; OP14-001 contro OP18-060 non ha avuto candidati sopra lo zero). Una sola conferma ha l'intervallo sopra lo zero: EB05-010 contro OP14-001, +1,9 ±1,7, p 0,030; con 23 conferme può essere caso. 
- **Difetto trovato in `tactics.ts`, per tutti i gruppi**: `play:CARTA` vale anche quando un effetto chiede quale carta della mano **scartare** (stessa zona, destinazione trash). Una curva spinge quindi a buttare la sua carta chiave. Conta con chi scarta spesso: OP17-039, OP15-058, OP18-060, OP14-001, EB05-010, ST10-002 e chi usa OP09-078.
- Aggiunte due voci, spente finché nessuno le usa: `put:CARTA` (solo messa in campo, dalla mano o con un effetto) e `drop:CARTA` (solo scartata). `play:` non è cambiata, quindi i risultati vecchi restano validi per come sono stati giocati. I miei piani usano `put:` e `drop:`: per E ed F serve questo `tactics.ts`.
- Altre due condizioni nuove in `tactics.ts`, spente: `don` (quanti DON!! in campo, o quanti meno dell'avversario) e `theirs` (l'avversario ha un Personaggio di almeno questa potenza o costo).
- **`put:` adesso vale anche per gli Eventi usati dalla mano** (sono mosse `activate-main`, prima non le vedeva: una voce `put:EVENTO` non faceva niente). Chi ha candidati con Eventi li controlli: se "changed" è 0%, non sono stati provati.
- **Il commit 14682d2 aveva una riga rotta** (un commento cancellava `drop:` e `put:` da effetto; trovata dal gruppo 3). Corretta con la loro versione. Nessuna mia prova è stata giocata con quella rotta: la prova in corso era partita 44 secondi prima.
- **OP18-021 contro OP14-001**: `PRB02-005` da secondo decide davvero (74% con, 41% senza), ma cercarla col cambio della mano non rende: arriva di più (32% → 44%), le mani senza peggiorano (41% → 36%), totale −0,4 ±4,2. Da ricordare per `cardini.py`: la carta che decide non è per forza una carta da inseguire.
- **Perché le curve non aggiungono niente** (dalle conferme con `LOG=2`): la rete le gioca già. OP15-118 al turno 5 entra nel 65% delle partite oggi e nel 65% col piano; OP18-034 al turno 6, 84% e 83%. Spingere una carta che la rete gioca già cambia solo le partite in cui aveva una ragione per non giocarla. Le schede hanno la riga "La curva entra?".
