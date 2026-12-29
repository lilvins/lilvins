# Un piano per ogni matchup

Richiesta dell'utente, 29 dicembre 2026: ogni mazzo deve avere un piano contro ogni mazzo, e ogni giocatore il suo, diverso o uguale a quello degli altri. Starvare va verificato con molta attenzione, mazzo per mazzo e avversario per avversario. Nessun bot fa più errori apposta: due bot giocano in modo diverso solo quando le mosse valgono circa uguale.

## Che cos'è un piano

Per ogni coppia ordinata (chi gioca, contro chi), 108 × 108 Leader:

| Voce | Da dove viene |
|---|---|
| `start` | vince di più da primo o da secondo |
| `play` | al massimo uno dei modi di giocare qui sotto, solo se confermato |
| `keep` | le carte che nella mano iniziale fanno vincere di più |
| `shape` | come finisce di solito: turno, Vite rimaste, chi attacca di più. Serve a raccontarlo, non cambia le mosse |
| `n`, `diff`, `low`, `high`, `state` | partite, guadagno in punti, intervallo, `confermato`, `scartato` o `da misurare` |

Un piano confermato sposta le probabilità della rete (`Side.tactics`). Tutto il resto è gusto (`Side.taste`): decide solo fra mosse che per il bot valgono quasi uguale (`pick` in `search.ts`). Un gusto quindi non può far giocare una mossa cattiva.

## I modi di giocare da provare

Starvare è uno solo di nome, ma si gioca in modi diversi. Si provano tutti.

1. `starve-6`: nessun attacco al Leader fino al turno 6 finché ha 3 o più Vite.
2. `starve-lead`: nessun attacco al Leader finché non sono in vantaggio sul tavolo (`edge` almeno 1), poi si chiude. È la definizione dell'utente.
3. `starve-leader-only`: il mio Leader non attacca il Leader avversario finché non sono in vantaggio; i Personaggi giocano normale.
4. `starve-behind`: come in PIANI.md, spinta −3.
5. `starve-big`: si starva solo finché l'avversario non ha i DON!! per la sua carta più cara, cioè nei turni prima.
6. `race`: attaccare di più il Leader, spinta +3 (non +6).
7. `control`: pulire di più il campo, spinta +3.
8. `guard` e `take`: difendere prima le Vite o tenere la mano, spinta ±3.
9. `attack-first`: prima gli attacchi, poi le carte.

## Come si misura

Partite a coppie, come `starve.ts`: ogni partita si gioca una volta senza piano; alla prima mossa che un piano cambierebbe si riparte da lì con il piano, stesse mescolate. La differenza è su **tutte** le partite. Liste prese da `field.json`, metà da primo.

1. **Giro largo**, rete sola: 4 partite per ognuna delle 11.664 coppie. Una coppia da sola non dice niente, ma ogni Leader ha 432 partite come chi gioca e 432 come avversario. Si stima `effetto = modo + chi gioca + contro chi + coppia`, con la parte della coppia stretta verso zero (Bayes empirico).
2. **Giro mirato**: le partite nuove vanno dove il guadagno stimato è più alto o più incerto, prima i Leader più giocati.
3. **Conferma**, semi nuovi, una volta sola per ogni candidato: 400 partite di quella coppia.
4. **Con il bot forte**: i candidati confermati più grandi si rifanno con `pilot` (il bot che pianifica i turni), perché la rete da sola può non saper sfruttare il vantaggio di chi starva.

## Criterio, scritto prima di misurare

- Un piano è **confermato** per una coppia solo se nella conferma l'intervallo sta tutto sopra lo zero dopo la correzione per il numero di candidati confermati in quel giro (Benjamini-Hochberg al 5%). Chi non passa resta `scartato` e non si riprova con altri semi.
- Se un modo passa in media per un Leader contro tutti, ma non coppia per coppia, vale per quel Leader ovunque solo se la sua conferma (2.000 partite contro avversari sorteggiati) sta tutta sopra lo zero.
- **Starvare**: il risultato si scrive per ogni modo, mazzo per mazzo, anche quando perde. "Non aiuta" si può dire solo per il giocatore con cui è stato provato.
- **Gusti**: il bot con il suo gusto contro lo stesso senza, stesse mescolate. Va bene se l'estremo basso dell'intervallo sta sopra −1,5 punti su 6.000 partite con la rete sola. Altrimenti si stringe la soglia `NEAR`.
- I tre appunti dell'utente su Franky e Buggy non si danno alla ricerca: se i piani giusti ci sono, deve trovarli da sola.

## Formato

Una riga JSON per partita, compressa in `misure/matchup-<giro>-<pezzo>.jsonl.gz`:
`{"h": Leader di chi gioca, "f": avversario, "s": 1 se da primo, "w": 1|0|null, "t": turni, "l": [Vite mie, sue], "o": [mano iniziale tenuta], "p": {"starve-6": [w, turno in cui cambia], ...}}`. In `p` ci sono solo i modi che hanno cambiato almeno una mossa.

`matchup.py` legge tutti i pezzi e scrive `world/plans.json`: `{"OP09-042": {"OP18-021": {...}}}`.
