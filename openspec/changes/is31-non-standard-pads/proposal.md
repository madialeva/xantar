# Proposal

## Why

Xantar solo lee los mandos que el navegador entrega con el mapeo `standard` de
la Gamepad API. La palanca arcade del autor, una Qanba Titan, no está entre los
mandos que Chromium conoce: llega sin mapeo y el juego la ignora, hasta el punto
de no pasar del título. En MAME funciona sin configurar nada. Lo mismo les pasa
a muchas palancas arcade y a los mandos USB genéricos, que son los que mejor le
van a un juego de recreativa. Es la parte de la issue #31 sobre mandos sin mapeo
estándar, que sale de un Non-Goal de #6.

Lo que se ha comprobado (detalle en `design.md`):

- **La palanca** (USB `2c22:2102`) da 8 ejes y 14 botones; la palanca llega como
  cruceta, en los ejes 6 y 7, y los gatillos descansan en −1.
- **Chromium 152**, el de la aplicación de escritorio, no la tiene en su lista,
  así que la entrega con el mapeo vacío.
- **El fallo se reproduce** en la aplicación compilada con un mando simulado de
  esa forma: el juego se queda en el título. El mismo mando con mapeo `standard`
  sí juega.
- **La numeración es la habitual**: de las 39 palancas arcade para Linux de la
  base de datos pública de SDL, 34 llevan la palanca en la cruceta y 32 tienen
  Select en el botón 8 y Start en el 9, como esta.

## What Changes

- **Palancas arcade y mandos sin mapeo estándar.** Se juegan y manejan los menús
  sin configurar nada: mueven la palanca, la cruceta o el primer stick;
  cualquiera de los ocho botones principales lanza pimienta y confirma; Select
  vuelve y Start pausa.
- **En reposo no hacen nada.** Un eje que descansa en un extremo, como un
  gatillo, no mueve al chef, tampoco después de apretarlo y soltarlo.
- **Start en el título.** Start también pasa del título al menú, con cualquier
  mando: es lo primero que se pulsa en una recreativa.
- **Prueba de humo con un mando simulado.** Un escenario nuevo, `gamepad`, juega
  en la aplicación compilada con una palanca simulada, sin tener una delante.
- Los mandos estándar, el teclado y la pantalla táctil no cambian.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `input-controls`: se añaden los requisitos "Palancas arcade y mandos sin mapeo
  estándar" y "Mandos en reposo".
- `game-flow`: "Título" (Start también empieza).

## Impact

- Entrada: `src/input/padLayouts.ts` (nuevo, puro) y
  `src/view/input/GamepadSource.ts`, con sus pruebas.
- Escenas: `src/scenes/TitleScene.ts` (Start).
- Herramientas: `tools/smoke/` (paso `pad` y escenario `gamepad`).
- Documentación: `README.md` (controles), `docs/MANUAL.md` (§8.9, §9.15 y la
  prueba de humo) y `docs/GAMEDEV_FUNDAMENTALS.md` (§15).
- Sin dependencias nuevas, sin textos nuevos en los catálogos y sin cambios en
  la simulación ni en los ajustes guardados.
- GitHub: issue #31, acotada a esta parte y asignada al hito `v1.0.0`.
  Reasignar los botones del mando y la vibración pasan a una issue nueva al
  archivar.
