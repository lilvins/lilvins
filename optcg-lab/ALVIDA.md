# Perché Buggy non gioca Alvida al terzo turno contro Franky

Indagine del 29 dicembre 2026. Solo misura: bot, rete, regole e sito non sono stati toccati. Script: `alvida.ts` (partite), `alvida.py` (conti).

## Criterio, scritto prima della misura finale

Semi estratti al momento, usati una volta sola. Terzo turno = turno 5 da primo, 6 da secondo. "Trovata" = in mano in un momento qualsiasi di quel turno. "Poteva" = in quel turno, almeno una volta, l'abilità del Leader era tra le mosse legali con in mano Alvida e un'altra carta da scartare.

Tre piloti: **rete** (la rete sola, 1.600 partite per ordine di gioco, liste da torneo), **mondo** (i bot delle coppe, con stile e livello, 3.000 per ordine), **ricerca** (il bot completo, livello 4 del sito, da entrambe le parti, 150 per ordine).

1. *Il motivo è Luffy*: confermato se, da primo, tra le partite in cui Alvida è trovata e non giocata, la quota con il DON!! bloccato da PRB02-005 ha l'intervallo al 95% tutto sopra il 50%. Rete, mondo e ricerca giudicati separatamente.
2. *Il bot non sceglie male*: confermato se, quando poteva, l'estremo alto dell'intervallo di "non l'ha giocata" sta sotto il 5%. Rete e ricerca separate.
3. *Quanto costa non giocarla potendo*: sulle posizioni "poteva" del pilota mondo, 16 finali per braccio, stessa mano nascosta, stesse mescolate; il turno vero contro l'abilità usata subito su Alvida (braccio `force`). Costa se l'intervallo della differenza sta tutto sopra lo zero.
4. *Quanto costa il blocco di Luffy*: sulle posizioni bloccate del pilota rete, 8 finali per braccio, lo stesso turno con il DON!! riposato e con il DON!! attivo. Costa se l'intervallo sta tutto sopra lo zero.

Dopo quel turno le partite sono portate alla fine dalla rete sola, da entrambe le parti, per tutti i piloti.

## Risposta

**Non la gioca perché non può.** Da primo, il Luffy da 4 di Franky (PRB02-005) gli riposa un DON!! all'inizio della Main: ne restano 4 attivi e l'abilità ne chiede 5. Quando può usarla, la rete e il bot con la ricerca l'hanno giocata **sempre**. A non giocarla potendo sono solo i bot di livello medio e debole del mondo, che sbagliano apposta.

## Il numero di `lavori.json`

- Viene da `colony_key.ts` e da STATO.md: stagione 1, 80 partite da primo, 49% "in mano, non giocata". "In mano" = in mano in un momento qualsiasi del turno 5, anche se pescata a DON!! già spesi; "non giocata" = non in campo entro quel turno. Non controlla se fosse giocabile.
- La stagione 1 non è nel sito, quindi quelle 80 partite non le ho rifatte. Sulla stagione 2 (95 partite da primo, rigiocate tutte con lo stesso esito) il conto dà 45%: **il numero regge, la frase "ce l'ha e non la gioca" inganna**. Di quei 43 casi, 40 sono Luffy, 3 sono Alvida trovata dopo aver speso i DON!!, 0 erano giocabili.

## Misura finale

Seme 36008412b73c1000. Percentuali sul totale delle partite, intervalli al 95%.

| Terzo turno | Rete, primo (1.600) | Ricerca, primo (150) | Mondo, primo (3.000) | Rete, secondo (1.600) | Ricerca, secondo (150) | Mondo, secondo (3.000) |
|---|---|---|---|---|---|---|
| giocata | 57,0 [54,6-59,4] | 63,3 [55,4-70,6] | 42,3 [40,5-44,0] | 91,9 [90,4-93,1] | 92,0 [86,5-95,4] | 89,0 [87,9-90,1] |
| mai trovata | 10,6 [9,1-12,2] | 10,7 [6,7-16,6] | 12,7 [11,6-14,0] | 4,2 [3,3-5,3] | 4,7 [2,3-9,3] | 5,5 [4,7-6,4] |
| non poteva: Luffy, già in mano | 26,2 [24,2-28,5] | 22,0 [16,1-29,3] | 39,1 [37,4-40,9] | 0 | 0 | 0 |
| non poteva: Luffy, trovata nel turno | 1,3 [0,9-2,0] | 1,3 [0,4-4,7] | 2,0 [1,5-2,5] | 0 | 0 | 0 |
| non poteva: trovata a DON!! già spesi | 4,9 [3,9-6,0] | 2,7 [1,0-6,7] | 3,2 [2,6-3,9] | 3,9 [3,1-5,0] | 3,3 [1,4-7,6] | 3,4 [2,8-4,1] |
| non poteva: niente da scartare | 0 | 0 | 0 | 0 | 0 | 0 |
| **poteva, non l'ha giocata** | **0** (0 su 912) | **0** (0 su 95) | **0,8** (23 su 1.291) | **0** (0 su 1.470) | **0** (0 su 138) | **2,1** (63 su 2.734) |

Tra parentesi nell'ultima riga: su quante volte poteva. Quando salta il terzo turno, Alvida arriva al turno dopo: sempre per rete e ricerca, 98% da primo e 93% da secondo nel mondo. Il mondo è più bloccato perché lì ogni Franky ha 3 o 4 Luffy; un terzo delle liste da torneo non ne ha.

Da primo, rete: blocco nel 35% delle partite contro liste con 3 Luffy e nel 50% con 4 (0 su 514 senza Luffy). Da secondo Buggy ha 6 DON!!, Luffy lo porta a 5 e l'abilità parte.

| Criterio | Risultato | Esito |
|---|---|---|
| 1. il motivo è Luffy | rete 85,0% [81,6-87,8], mondo 91,3% [89,6-92,7], ricerca 89,7% [76,4-95,9] | confermato per tutti e tre |
| 2. il bot non sceglie male | da primo: rete 0 su 912 (al massimo 0,4%), ricerca 0 su 95 (al massimo 3,9%). Da secondo: 0,3% e 2,7% | confermato per rete e ricerca |
| 3. quanto costa non giocarla potendo | 86 posizioni del mondo: dal 10,0% al 42,1%, **+32,1 [+26,9, +37,4]**. Da primo +33,4 [+22,6, +44,8] (23), da secondo +31,6 [+26,1, +37,4] (63) | costa |
| 4. quanto costa il blocco | 420 posizioni della rete: 11,3% col DON!! riposato, 50,4% attivo, **−39,2 [−41,5, −36,8]** | costa |

Sul totale delle partite: il blocco pesa circa **10 punti** da primo (26,2% × 39,2); l'errore vero 0,3 punti da primo e 0,7 da secondo, e solo nel mondo. (Moltiplicazioni, non misure dirette.) I 10 punti sono vicini agli 11 già misurati a favore dell'andare secondo.

### Cosa hanno giocato al suo posto

- **Bloccato da Luffy** (rete, 420): Mr.3 da 4 (OP16-056) 42%, solo DON!! e attacchi 29%, una ricerca 15%, Alvida da 4 (ST25-001) 12%, Buggy da 4 (ST25-004) che fa entrare un Personaggio dalla mano 2%.
- **Potendo** (mondo, 86): 72 volte il bot debole, 14 il medio. In 29 casi ha usato l'abilità senza giocare Alvida; negli altri ha passato, attaccato o giocato carte piccole.

### Controllo aggiunto dopo (esplorativo)

Nel criterio 3 il turno vero contiene anche gli altri errori del bot, mentre dopo l'abilità il turno lo finisce la rete. Ho quindi confrontato le stesse posizioni con turni ben giocati:

- contro un turno della rete senza abilità: 42,1% contro 12,6%, **+29,4 [+24,6, +34,1]** (86 posizioni);
- contro l'abilità usata su Mihawk o Crocodile & Mihawk: 41,3% contro 15,7%, **+25,6 [+21,6, +29,6]** (80).

Quasi tutta la differenza è quindi di Alvida. Obbligare anche a tenere e calare Mihawk non aggiunge niente (40,9% contro 42,1%). Quando la rete la gioca da primo, con lei entra Mihawk da 6 in 570 casi su 912 e Crocodile & Mihawk in 264.

## Tre posizioni

La prima è la prima partita bloccata della misura; le altre due le ho scelte perché chiare, quindi non sono casi medi.

1. **Non poteva** (rete, da primo, partita 1). 5 Vite contro 4, campo vuoto; Franky ha Nami, Luffy da 4 e Shark Submerge. DON!! attivi 4 su 5. Mano: 2 Alvida da 9, Mihawk da 6, Buggy da 10, 2 Mr.3 da 4. Gioca Mr.3 e attacca il Leader. Finita 8 volte: 0 vittorie. Con il quinto DON!! attivo gioca Alvida e ne vince 6 su 8.
2. **Poteva, abilità sulla carta sbagliata** (mondo, bot medio, da primo, partita 84). 4 Vite contro 3, 5 DON!! attivi, in campo Mr.3 da 1 e lo stage; Franky ha solo Iceburg e Shark Submerge. Mano: 2 Alvida da 9, Mihawk da 6, Mr.3 da 4, Cabaji, Mr.4, Mr.1. Usa l'abilità, scarta Mr.4 e fa entrare **Cabaji**. 3 vittorie su 16; con Alvida 14 su 16.
3. **Poteva, da secondo e con Luffy in campo** (mondo, bot debole, partita 81). 4 Vite pari, 6 DON!! di cui uno riposato da Luffy: 5 attivi, bastano. Mano: Alvida da 9, Mihawk da 6, Crocodile & Mihawk, Buggy da 10, Buggy da 4, Mr.3 da 4, Cross Guild. Attacca, cerca con Cross Guild (trova un'altra Alvida), gioca Mr.3 e lo sacrifica per fermare Luffy. 0 su 16; con Alvida subito 11 su 16.

## Proposta (non applicata)

1. **Non forzare Alvida nel bot**: rete e ricerca lo fanno già, una regola non cambierebbe niente.
2. **Contro Franky, Buggy sceglie di andare secondo** quando può. È la strategia già confermata (+11,0 [+6,3, +15,8]) e questa misura ne spiega il motivo. Nel mondo manca ai bot b02 e b05; nello sparring, con "A caso", chi comincia oggi è un sorteggio puro.
3. **Livelli medio e debole**: se si vogliono errori più umani, togliere l'abilità del Leader su Alvida dalle mosse sbagliabili. Vale meno di un punto.
4. **Da provare, opinione**: il margine vero da primo è il turno a 4 DON!!. La carta da guardare è il Buggy da 4 (ST25-004), che fa entrare Mihawk da 6 dalla mano. La rete l'ha giocato in 9 blocchi su 420: troppo pochi per dire se è meglio. Servirebbe un confronto dalla stessa posizione, con criterio nuovo.
5. **Correggere la voce di `lavori.json`**: "Da primo contro Franky, il Luffy da 4 gli toglie il quinto DON!! e Alvida arriva un turno dopo".

## Limiti

- Dopo il terzo turno gioca sempre la rete sola, da entrambe le parti: i punti valgono per come gioca lei, che con Buggy contro Franky vince meno dei giocatori veri. Per il bot con la ricerca sono misurate le frequenze, non il costo del blocco.
- Le mani nascoste sono quelle vere della partita; si rimescolano solo i mazzi, comprese le carte che una ricerca aveva messo in fondo.
- Sul blocco si confronta con un DON!! in più, non con un Franky che non gioca Luffy: Luffy resta in campo.
- Per rifarlo: `alvida.ts play`, semi `36008412b73c1000-net`, `-world`, `-full`. I dati sono in `misure/alvida-*.jsonl.gz`; i finali dentro un braccio sono in ordine di arrivo, non di mescolata.

## Quanto conta lo stage per vedere Alvida (2 gennaio 2027)

Domanda: quanto alza Emptee Bluffs Island (OP09-060) la probabilità di avere Alvida EB05-021 quando il Leader ha i primi 5 DON!! (terzo turno proprio). `stage-buggy.mjs`: 200.000 mani per riga, 4 Alvida, 8 carte da 1 DON!! che cercano, chi gioca scava sempre finché non la trova e mulliga al meglio. Lo stage prende il posto di carte che non cercano. Conta solo Alvida **giocabile** in quel turno, con una carta da scartare.

| Copie | Primo, terzo turno | Primo, quarto | Secondo, terzo turno | Secondo, quarto |
|---|---|---|---|---|
| 0 | 81,2 | 86,3 | 89,8 | 93,0 |
| 1 | 83,6 | 89,8 | 92,0 | 95,4 |
| 2 | 85,6 | 91,8 | 93,4 | 96,8 |
| 3 | 87,2 | 93,4 | 94,4 | 97,8 |
| 4 | 88,2 | 94,5 | 95,2 | 98,2 |

Con 4 Alvida da 4 (ST25-001) e 4 Mr.3 da 4 (OP16-056) nel mazzo; senza, da secondo si va da 86,3 a 93,8 e da primo non cambia.

Nelle ranked già giocate (`stage-viste.ts`, 1.076 Buggy con 4 Alvida, arrivati al terzo turno) Alvida è in campo al terzo turno:

| Copie | Primo | Secondo |
|---|---|---|
| 0 | 82,1 [77,9-85,6] su 379 | 91,3 [88,1-93,7] su 390 |
| 2 | 84,7 [74,7-91,2] su 72 | 91,8 [84,0-96,0] su 85 |
| 4 | 85,9 [76,9-91,7] su 85 | 93,8 [85,2-97,6] su 65 |

Il conto torna con le partite senza stage. Con lo stage la direzione è la stessa, ma le partite sono poche e gli intervalli si coprono: nelle partite non è provato. Sono liste diverse, e i bot hanno lo stage in campo entro il terzo turno solo una volta su tre. Quante partite in più faccia vincere non è misurato.
