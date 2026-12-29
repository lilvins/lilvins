# Carte nuove: controllo del pool contro i testi ufficiali
Ramo `claude/optcg-carte`. 2 Arbitri alla volta, solo testi, FAQ e regole. Ordine: 93 Leader, carte più presenti in `field.json`, resto. In tutto 1.912 carte in 49 lotti (dentro ci sono ancora le 105 buone del campione della chat principale: si tolgono quando arrivano i suoi test).

| Lotto | Carte | Test | Falliti | Carte con difetti |
|---|---|---|---|---|
| G01-G03 | 93 Leader | 482 | 21 | 15 |
| G04-G10 | 280 più giocate | 1173 | 38 | 31 |

**I test falliti nei file G sono giusti: aspettano la correzione del motore, che parte dopo il push delle correzioni della chat principale.**
- OP16-001: gli 8000 di potere valgono anche per Luffy (testo inglese; pagina giapponese ufficiale non raggiungibile da qui). ST38-001: non accetta i tipi "Former". OP13-002: niente scelta del bersaglio, il −2000 non cambia il potere vero. OP14-041: la Vita non si può rifiutare. EB03-001: conta un effetto annullato. OP17-020, ST38-001: offerti senza poter pagare.
- EB01-001: i Personaggi Land of Wano senza Counter non danno mai +1000 (conta molto). OP07-001: non fa scegliere quanti e quali DON!! spostare (conta molto). OP05-001: salva tutti o nessuno. EB01-040, OP07-079: offerti senza poter pagare.
- OP08-098: prende la Vita a ogni attacco anche se non gioca nessun Personaggio. Conta molto.
- OP13-079: lo Stage iniziale viene scelto dal motore; l'effetto si può attivare anche senza niente da scartare.
- OP05-002: offre un Personaggio il cui effetto è annullato. OP06-022: dà sempre 2 DON!!, mai 1.
- OP14-112, OP15-113: "fino a 1" senza poter scegliere 0. OP16-055: il potere copiato finisce troppo presto. OP16-045: guarda il costo base, non quello attuale. OP15-088: costo non pagabile. EB03-055: con 0 Vite ne aggiunge 2 senza pagare (conta molto). OP15-023: non blocca DON!! e Stage. OP16-048: gioca una carta anche con il Leader sbagliato. OP12-119, OP06-104: Vita obbligata. OP17-062: un DON!! perso. ST34-003: ordine non chiesto. ST38-008: non accetta i tipi "Former". OP10-112: Vita obbligata. OP16-014: chiede un costo non pagabile. ST30-014: 2 DON!! a testa, mai 1 e 1. OP11-082: scarta 2 carte dal mazzo anche senza Leader Navy. OP10-109: l'[On K.O.] non parte se il KO viene da un effetto (conta molto). OP14-078: il secondo +2000 va sempre alla carta attaccata. OP11-107: costo non pagabile. OP14-049: prende [Rush] per uno scarto fatto prima di entrare in campo. OP16-116: con 8-9 DON!! toglie comunque la Vita. ST33-005: ignora il colore. OP12-044: non si attiva senza DON!! a riposo. EB02-052: Vita obbligata. OP15-008: toglie a tutti il potere contato su un solo Personaggio (conta molto). OP12-031: dà 3 DON!! a qualsiasi Leader (conta). OP15-025: DON!! scelti dal motore. OP12-057: bersaglio non chiesto. OP12-047: ordine non chiesto. EB03-041: guarda il costo base. **Dubbio** OP16-118: 8000 esatti o almeno 8000?
**Mi serve:** il push delle correzioni e dei test delle 120 carte del campione. P-116, P-146, P-149, P-163 non sono nell'elenco ufficiale inglese: restano non verificate.
