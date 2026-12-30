# Scuderia dei drink

**Pronti da iscrivere (30 dicembre 2026):** Negroni (Spandam), Spritz (Enel), Daiquiri (Rocks), Mojito (Buggy), in `world/drink.json`. Studio e prove in `DRINK.md`.

- Comando: `python3 world/tick.py add ENGINE OUT world/drink.json`, poi si carica OUT come un giro normale e si va avanti con `next`. Serve `NET` (usa Bench per il controllo delle liste).
- Controllo: `python3 world/add-check.py ENGINE world/drink.json`. Provato sullo stato delle 00:55 UTC: degli altri 162 non cambia niente.
- Provato anche un giro intero dopo `add`, su una copia: 164 partite, tutte rigiocate uguali. Le pagine reggono 166 bot.
- I bot con `coach` non prendono idee dagli altri: le loro liste le cambia solo questa chat, con lo stesso comando e un file `[{name, cards, why}]`.
- **Non scrivo io sul sito.**
