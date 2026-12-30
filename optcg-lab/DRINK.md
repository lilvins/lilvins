# La scuderia dei drink

Richiesta dell'utente, 29 dicembre 2026: 3-4 bot con nomi di drink, costruiti e gestiti da una chat sola, per salire in ranked contro i 162 che ci sono già. Stessa rete, stesso pilota, 1500 punti e zero partite alla partenza. Strumento: `drink.py`.

## Che cosa si vede nella ladder

Dati: le 2.430 partite della maratona e le 18 delle finali. Attenzione: la maratona è stata giocata con l'errore del mulligan (la prima mano era vuota e si cambiava quasi sempre), corretto solo dalle finali in poi.

- **Chi c'è in alto.** Nei primi 32: Rocks 9, Franky 6, Buggy 5, poi Luffy OP13-001 e ST10-002 con 2, altri otto Leader con 1. Tre Leader fanno 20 posti su 32.
- **Quanto vincono**, specchi esclusi: Rocks 163 su 232 (70% [64, 76]), Franky 124 su 194 (64% [57, 70]), Buggy 175 su 276 (63% [58, 69]).
- **Fra loro:** Rocks e Buggy 25 a 29, Rocks e Franky 17 a 11, Franky e Buggy 17 a 9. Nessuno dei tre incroci è deciso con questi numeri.
- **Buggy e Franky vincono presto.** Se finisce entro il turno 11 vincono 71 su 94 e 47 su 55; dal turno 15 in poi 16 su 39 e 9 su 22. **Rocks al contrario**: 20 su 35 entro l'11, 51 su 68 dal 15.
- **Mani enormi.** All'inizio del turno avversario Rocks ha 9 o più carte in mano nel 62-65% dei casi fra il turno 6 e l'8 e nel 51-54% ai turni 9-10; Buggy nel 47-70% fra il 7 e l'11. Franky quasi mai (8-19%).
- **Come si difendono.** Rocks non ha counter stampati (0,7k in tutta la mano): vive di Eventi da +2000 (1,8 in mano). Buggy ne ha 10k, e dal turno 8 ha in campo 3-4 corpi da 7000. Franky ha 3 corpi di costo 5 o meno.
- **Partite lette mossa per mossa.** Robin EB05-010 batte Rocks attaccando 5-6 volte a turno (il Leader rialza un attaccante): gli Eventi finiscono prima degli attacchi. Bonney EB04-001 batte Buggy in 18-19 turni: a 1 Vita il suo Leader vale 7000 e gli attacchi da 7000 di Buggy non bastano più senza DON!!.

## Dieci idee, scritte prima di provare le liste

Scritte dopo un solo setaccio: la lista più vicina alla media di ognuno dei 108 Leader, 64 partite a testa con la sola rete contro i primi 32 (margine circa 12 punti).

| # | Leader | Perché dovrebbe funzionare | Che cosa teme |
|---|---|---|---|
| 1 | Spandam OP18-079 | Aggiunge Vite ogni turno: porta Buggy e Franky oltre il turno 15, dove perdono | Rocks nelle partite lunghe |
| 2 | Enel OP05-098 | La prima volta che arriva a zero Vite ne rimette una: un attacco letale in più da pagare | I quattro corpi di Buggy nello stesso turno |
| 3 | Luffy OP13-001 | Ogni DON!! attivo vale +2000 in difesa: gli attacchi da 7000 di Buggy e Franky rimbalzano senza spendere carte | Chi attacca tanto e piccolo; è già giocato da 4 bot |
| 4 | Bonney EB04-001 | Leader da 7000 in difesa a 1 Vita, il punto esatto di forza di Buggy | Rocks: Shiki e Newgate superano 9000 |
| 5 | Linlin OP17-099 | Ogni attacco del Leader toglie una carta o dà una Vita: allunga e logora | Rocks, che di carte ne ha troppe |
| 6 | Crocodile ST38-001 con 4 Hancock EB05-028 | Hancock toglie 4 carte a chi ne ha 9: Rocks e Buggy ci arrivano due volte su tre | Franky, che non ha mai 9 carte |
| 7 | Rocks con 4 Hancock | La stessa carta nello specchio, l'incrocio più frequente in alto (9 su 32) | Perde un pezzo della sinergia: Hancock non è Rocks Pirates |
| 8 | Robin EB05-010 | Più attacchi di quanti Eventi ha Rocks | Le partenze veloci di Franky |
| 9 | Sabo OP13-004 | Loki toglie i Personaggi piccoli di Franky, Luffy da 8 entra con Rush: chiude prima lui | Mani piene di counter di Buggy |
| 10 | Hancock OP14-041 con 4 Hancock EB05-028 | Pesca quando un Trigger mette in campo un Personaggio, e ha la stessa carta contro le mani grandi | Mazzo lento, poche rimozioni sui 7000 |

## Come si decide, scritto prima

1. **Setaccio, sola rete**, contro i primi 32 della maratona con le loro liste e i loro gusti, tutti con lo stesso peso; stesse mescolate per tutte le liste, metà da primo. Serve solo a scartare: i suoi numeri non si riportano come forza.
2. **Prova col pilota del mondo** (piani di turno, livello massimo) sulle poche liste rimaste.
3. **Conferma**: al massimo 5 mazzi, Leader diversi, lista bloccata, seme estratto al momento, una volta sola, 160 partite a testa col pilota del mondo contro lo stesso campo. Un mazzo **regge** se il suo intervallo, corretto per il numero di mazzi (Bonferroni), sta tutto sopra il 50%. Si iscrivono i migliori 4 anche se non reggono tutti, dicendolo.
4. Si riporta anche chi va peggio del previsto.

## Risultati delle prove (30 dicembre 2026)

**Setaccio, sola rete.** 108 Leader, poi 166 liste del campo e 460 varianti mie: circa 35.000 partite. Serve a scartare, non a dire quanto è forte un mazzo.

**Prova col pilota del mondo**, 40 partite a lista contro i primi 32, stesse mescolate (intervallo al 95%, non corretto per le 8 liste):

| Lista | Vinte |
|---|---|
| Enel OP05-098, mia | 62,5% [46,8–78,2] |
| Rocks OP17-039, la lista migliore della maratona | 60,0% [44,8–75,2] |
| Spandam OP18-079, mia | 60,0% [40,4–79,6] |
| Buggy OP09-042, la lista che ha vinto la maratona | 52,5% [34,4–70,6] |
| Bonney EB04-001 | 47,5% [34,2–60,8] |
| Sabo OP13-004 | 45,0% [29,3–60,7] |
| Robin EB05-010 | 45,0% [29,3–60,7] |
| Luffy OP13-001, mia | 37,5% [20,3–54,7] |

Nessun intervallo sta tutto sopra il 50%: la prova ha scelto, non ha dimostrato.

**Che cosa è andato peggio del previsto**
- **Hancock EB05-028, l'idea su cui contavo di più, non funziona.** Mani da 9 carte se ne vedono tante, eppure ogni copia ha tolto circa un punto in Rocks e in Crocodile.
- Crocodile, Linlin e Hancock OP14-041 non sono mai stati vicini al 50%.
- Luffy OP13-001 è buono con la sola rete e il peggiore col pilota vero.
- Bonney, Sabo e Robin battono qualche Leader in alto, ma perdono con gli altri.

**I quattro iscritti** (`world/drink.json`)
- **Negroni**, Spandam: senza Buster Call e Vice Ammiragli, quattro Fukurou e quattro Linlin.
- **Spritz**, Enel: senza Gecko Moria, con quattro Franky OP07-107 e tre Pudding evento.
- **Daiquiri**, Rocks: quattro Kaido e quattro Streusen al posto di Captain John e Hancock. Con la sola rete +5 sulla lista della maratona, non dimostrato. È un ritocco di un mazzo già in alto, non un'idea nuova.
- **Mojito**, Buggy: due bloccanti da 4 completi e tre Buggy da 10. Con la sola rete pari alla lista che ha vinto la maratona (+0,8 [−5,7, +7,3]).

**Cambio al criterio.** L'utente ha chiesto di non aspettare: i quattro si iscrivono prima della conferma, che era comunque un voto sulla forza e non un filtro. La conferma da 160 partite a testa si fa lo stesso, su queste liste bloccate e un seme nuovo.

## Conferma (30 dicembre 2026, 01:03–02:20 UTC)

Seme `conferma-c2f825323922`, estratto al momento, una volta sola; 160 partite a testa, 640 in tutto, col pilota del mondo contro i primi 32 della maratona. Intervalli corretti per quattro mazzi.

| Bot | Vinte | Da primo / da secondo | Regge? |
|---|---|---|---|
| Spritz, Enel | 68,8% [60,3–77,2] | 61 / 76 | **sì** |
| Negroni, Spandam | 66,9% [56,7–77,0] | 54 / 80 | **sì** |
| Mojito, Buggy | 51,9% [41,4–62,4] | 58 / 46 | no |
| Daiquiri, Rocks | 44,4% [32,8–55,9] | 45 / 44 | no |

- Negroni fa quello per cui è nato: 87 su 110 dal turno 15 in poi. Con Buggy però fa 10 su 26, il contrario dell'idea scritta all'inizio.
- Daiquiri è andato peggio del previsto: il ritocco è stato scelto con la sola rete, che con Rocks e col pilota vero non va d'accordo.
- Limite: il campo sono i primi 32 di una maratona giocata con l'errore del mulligan, con le liste di allora. Se la ladder si adatta, i numeri scendono.

**Prossima prova, criterio scritto prima.** Daiquiri contro la lista Rocks di `b151` (la migliore della maratona) e Mojito contro sé stesso senza i tre OP09-051 (+1 OP16-051, +2 OP18-047). Pilota del mondo, stesse mescolate nella coppia, seme nuovo, 160 partite a lista. Si cambia una lista solo se l'intervallo della differenza, corretto per due confronti, sta tutto sopra lo zero. Con questi numeri si vede solo un effetto da 12 punti circa in su: se non si vede, si scrive "non dimostrato".

## Cambi per Daiquiri e Mojito (30 dicembre 2026, 02:00–05:20 UTC)

Seme `cambi-f06307ab4fab`, 160 partite a lista, 640 in tutto (29 giocate prima di una pausa, le altre dopo, stesse mescolate). Criterio qui sopra.

| Lista | Vinte | Differenza, corretta per due |
|---|---|---|
| Daiquiri | 59,4% [50,0–68,7] | |
| Daiquiri con la lista di `b151` | 52,5% [44,6–60,4] | −6,9 [−17,0, +3,2] |
| Mojito | 48,1% [39,1–57,1] | |
| Mojito senza OP09-051 | 50,0% [39,8–60,2] | +1,9 [−9,1, +12,9] |

**Non dimostrato, nessun cambio.** Il +8,5 che Mojito aveva con la sola rete non c'è col pilota vero. Daiquiri passa dal 44% della conferma al 59% di oggi con la stessa lista: insieme 166 su 320, 52%. È quanto ballano 160 partite.

In ranked, letto dal sito alle 05:14 UTC, dopo 20-22 partite: Mojito 17/22 e 7º, Spritz 14/20 e 21º, Daiquiri 14/20 e 27º, Negroni 13/20 e 33º. Mojito resta com'è.

**Prossima prova, criterio scritto prima.** Tre liste Rocks per Daiquiri, scelte dal pilota del mondo e non dalla rete: quelle di `b09` e `b06` (che è anche la più giocata nei tornei veri) e la più lontana dalla sua fra quelle giocate più di una volta. Avversari: i primi 32 della ladder di adesso, senza i nostri. Seme nuovo, 96 partite a lista: servono solo a scegliere. La prima va alla conferma contro la lista di oggi: altro seme, 240 partite a testa, stesse mescolate, e contano solo quelle. Si cambia se l'intervallo al 95% della differenza sta tutto sopra lo zero.

**Scelta** (seme `rocks-ddf795f02280`, 96 partite a lista, intervalli corretti per tre): la più lontana 57,3% [45,0–69,6], `b06` 53,1% [42,2–64,1], `b09` 51,0% [40,7–61,4]. Va alla conferma la più lontana: rispetto a oggi ha 2 OP08-051, 3 OP17-041 e 3 OP17-044 al posto di 4 OP17-050 e 4 OP17-052.

**Conferma** (seme `rocks-conferma-53156fc01822`, 240 partite a testa): Daiquiri 46,2% [39,9–52,6], la lista lontana 52,9% [46,0–59,8]. Differenza **+6,7 [−1,0, +14,4]**: tocca lo zero, quindi **non si cambia**.

**Seconda e ultima conferma, criterio scritto prima.** La differenza è abbastanza grande da meritare una prova più lunga, ma riprovare finché viene bene è un trucco: quindi una volta sola, seme nuovo, 480 partite a testa, contano solo le nuove e l'intervallo è corretto per due tentativi (97,5%). Si cambia se sta tutto sopra lo zero; se no Daiquiri resta com'è e con Rocks ho finito.

**Seconda conferma** (seme `rocks-ultima-e359b46b2563`, 480 partite a testa): Daiquiri 46,7%, la lista lontana 52,5%. Differenza **+5,8 [−0,8, +12,5]** corretta per due tentativi: non passa, quindi **Daiquiri resta com'è**. Le due conferme insieme, 720 partite a testa, danno +6,1 [+1,5, +10,8] senza correzione: è probabile che la lista nuova sia meglio, ma quel conto non era il criterio scritto prima.

## Negroni contro Buggy (30 dicembre 2026)

In ranked 0 su 4 contro Buggy nelle prime 20 partite, 10 su 26 nella conferma: quasi tutte le sconfitte arrivano fra il turno 9 e il 14, cioè muore prima che i pezzi grossi scendano. Tre idee per i primi turni, sempre al posto di 2 OP18-108 e 2 OP18-115: quattro OP18-110 (cerca un CP a costo 1), quattro OP12-112 (scudo da 2000), quattro EB05-051 (a costo 3 riposa un Personaggio).

**Criterio scritto prima.** Pilota del mondo, i primi 32 della ladder letta alle 06:47 UTC, senza i nostri. Scelta: seme nuovo, 96 partite a lista. La prima va alla conferma contro la lista di oggi: altro seme, 480 partite a testa, una volta sola, contano solo quelle. Si cambia se l'intervallo al 95% della differenza su tutto il campo sta sopra lo zero; il solo risultato con Buggy non basta.

**Scelta** (seme `negroni-41b2d78453cf`, 96 partite a lista, intervalli corretti per tre): EB05-051 56,2% [42,6–69,9], OP18-110 55,2% [42,7–67,7], OP12-112 53,1% [38,7–67,6]. Contro Buggy tutte e tre 6 su 22: l'idea dei primi turni **non risolve l'incrocio per cui era nata**. Va alla conferma la prima, come scritto.

**Conferma** (seme `negroni-conferma-e2e939817cc4`, 480 partite a testa; fermata a 844 su 960 da un limite di tempo e finita con lo stesso seme, senza guardare in mezzo): Negroni 58,8% [53,7–63,8], con EB05-051 59,4% [54,6–64,1]. Differenza **+0,6 [−5,3, +6,5]**: **nessun cambio**. Contro Buggy 31% e 37% su 104, contro Robin OP09-062 7% su 14: l'incrocio è del mazzo, non di quattro carte. Negroni resta però sopra il 50% contro i primi 32.
