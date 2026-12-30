# PLAN — Prototipo platformer di precisione (Unity 6, URP 2D)

## Spec
Una stanza di prova giocabile: il personaggio corre, salta (coyote time, jump buffer, salto variabile),
fa un dash in 8 direzioni ricaricato toccando terra, cade, atterra. Feedback: squash & stretch,
polvere, scie del dash, flash, screen shake. Grafica: gli asset PixelLab già generati.

Criterio di successo: in Play Mode il salto risulta "giusto" e tarabile senza toccare codice,
e la stanza si attraversa usando salto + dash.

## Prerequisiti (li fa Vins)
- Creare in Unity Hub un progetto **Universal 2D (Unity 6)** dentro la cartella del repo.
- Pacchetti: Input System, 2D Tilemap, 2D Sprite (già nel template 2D).
- Io non posso aprire Unity da qui: compilazione e Play Mode li fai tu, mi incolli gli errori della Console.

## Struttura
```
Assets/_Project/Gameplay/
  Sprites/Player/        run, idle, jump, fall, dash (sprite sheet 64px)
  Sprites/Tiles/         16 tile wang 16px
  Textures/Background/   montagne 320x140
  Animations/Player/     clip + Animator Controller (creati da Editor script)
  Shaders/               SpriteFlash.shader (flash bianco e tinta scie)
  Prefabs/               Player, DustBurst
  Settings/              PlayerMovementConfig.asset
  Scenes/                PlatformerTest.unity (creata da Editor script)
  Editor/                VinsPrototypeBuilder.cs (menu Vins/…)
  Systems/
    VinsPlatformerControllerSystem/   movimento 2D riutilizzabile + README
    VinsGameFeelSystem/               squash, shake, afterimage, flash + README
_Reports/                report per Vins (in .gitignore)
```

## Sezioni (una alla volta, un commit ciascuna)
1. **Import asset** — copiare i PNG; Editor script che imposta PPU 16, Filter Point, no compressione,
   slicing delle sheet. Verifica: sprite nitidi in scena.
2. **VinsPlatformerControllerSystem** — `PlatformerMotor` (Rigidbody2D, ground check),
   `PlatformerInput` (Input System), `PlatformerMovementConfig` (ScriptableObject con tutti i valori),
   eventi `Jumped`, `Landed`, `DashStarted`, `DashEnded`. Valori iniziali: coyote 0.08 s, buffer 0.1 s.
   Verifica: salto e dash funzionano con un quadrato.
3. **Animazioni** — Editor script crea clip e Animator; `PlayerAnimationDriver` legge lo stato del motor.
4. **VinsGameFeelSystem** — `SquashStretch`, `CameraShake`, `DashAfterimages`, `SpriteFlash` (shader),
   `DustBurst` (particle prefab). Si agganciano agli eventi della sezione 2, nessun riferimento diretto.
5. **Stanza di prova** — Editor script che piazza i tile wang su una Tilemap (corner rules) + sfondo.
6. **Report** in `_Reports/` e voce nel catalogo sistemi.

## Rischi
- Non posso compilare: possibili errori da sistemare al primo import (ci passiamo insieme).
- Gli sprite PixelLab hanno margini trasparenti diversi per animazione: pivot da tarare ai piedi.
