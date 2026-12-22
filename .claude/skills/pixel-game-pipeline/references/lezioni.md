# Lezioni e trappole (da LUMEN)

## Metodo

1. L'IA produce materia prima, non asset finiti: il salto di qualità sta negli script di `tools/`.
2. Scene standard fin dal primo giorno. Convertire dopo costa più che partire giusti.
3. Regole separate dal disegno, numeri nelle proprietà esportate: si rifà la grafica o la difficoltà senza
   toccare la logica.
4. Davanti a un bug si misura (overlay del riquadro logico, valori a schermo) prima di toccare il codice.
5. "Difficile" spesso vuol dire "poco tollerante".
6. Git + `CLAUDE.md` + pagina web privata = si riprende da qualunque dispositivo senza rispiegare nulla.
7. Ordine in `assets/`: se una cartella mescola file di gioco, script e anteprime, l'editor diventa illeggibile.

## Trappole tecniche di Godot

- **Istanze che copiano i valori della scena d'origine.** Le scene salvate da script (`PackedScene.pack`)
  scrivono nell'istanza tutti i valori esportati; da lì in poi cambiare la scena d'origine non ha effetto.
  Nelle istanze devono restare solo le proprietà che cambiano davvero. Se un valore "non si applica", cerca
  l'override nel `.tscn`.
- **Script `-s` (SceneTree) compilati prima degli autoload**: tieni non tipizzata la variabile del livello e
  usa interi al posto delle enum del gioco. Un nodo liberato è uguale a `null`: usa un flag `started`.
- **Input nei test**: `Input.action_press` per i tasti di gioco (visto come "appena premuto" un tick dopo);
  i `Control` che ascoltano eventi vogliono `Input.parse_input_event` con un `InputEventAction`.
- Nei `.tscn` scritti a mano le righe `ext_resource` precedono i `sub_resource`, e `load_steps` va aggiornato.
- Rigenerare asset può ricodificare file identici (es. OGG): controlla `git status` e ripristina ciò che non
  è cambiato davvero.
- Un bioma nuovo senza musica resta muto: dagli un brano, anche in prestito.
- Sprite specchiato: `flip_h` attorno all'origine, mai un secondo offset.

## Cosa non è risolto dal metodo

- Level design bello da giocare: va provato a mano dall'utente e corretto a giri.
- Animazioni del protagonista di qualità finale.
- La sensazione dei comandi e il telefono vero non si verificano da una sessione cloud.
