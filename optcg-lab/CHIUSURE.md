# Chiusure nascoste negli effetti

Richiesta dell'utente, 30 dicembre 2026: nella partita `241df2f163771f8f` Spritz, al turno 11, con Charlotte Linlin si è preso una Vita invece di toglierne una all'avversario e attaccare il Leader. Va studiato e il bot va migliorato subito.

## Cause trovate nel codice

1. Il cercatore di chiusure (`lethal.ts`) è spento al livello del mondo (`kill=0`): acceso da solo valeva +2,0 ±4,7.
2. Quando prova una carta prima degli attacchi, agli effetti risponde la rete: di Linlin vedeva solo "aggiungi una Vita".
3. Mentre un effetto aspetta una risposta non cerca chiusure, e se segue un piano non ricontrolla.
4. Il giudice si fida della previsione della rete a fine turno. In quella posizione "Vita per sé" vince 0 volte su 128 giocando fino in fondo, ma la previsione la preferisce.
5. Le linee di riserva avevano probabilità gonfiate (divise per 16 mani invece che per tutte) e passavano davanti alle altre.

Non basta una regola su Linlin: sulle prime 28 scelte con l'avversario a 1 o 2 Vite, togliere sempre la Vita era peggio in media (−9,4 punti a 1 Vita, −18,7 a 2).

## Correzione

`kill=48,branch=12,last=48`: le risposte ai propri effetti si provano tutte (fino a 12 strade per carta); la linea che prova a chiudere e la migliore delle altre si giocano fino a fine partita in 48 posizioni rimescolate, e si sceglie quella che vince di più. Con le opzioni spente il bot è identico (partita 001 dell'arco rigiocata: 316 mosse su 316).

## Prova, scritta prima di giocare

- `chiusure.ts`, 400 posizioni, seme `chiusure-30735e2e8194`: primo turno con una linea che batte almeno il 10% delle mani possibili. Metà con Spritz contro gli avversari dell'arco, metà con due Leader qualsiasi dei dieci principali.
- Stesso turno, stesse mescolate, bot del mondo contro bot corretto; poi la rete gioca fino in fondo.
- **Entra se** la differenza di partite vinte su tutte e 400 ha l'intervallo al 95% tutto sopra lo zero. Si guarda una volta sola, a 400. Le due metà si riportano a parte, senza decidere su quelle.
- Se passa: controllo su partite intere nuove prima di proporla per il mondo, dove il pianificatore è comune a tutti.
