# Design

## Context

- `GamepadSource` (`src/view/input/GamepadSource.ts`) lee
  `navigator.getGamepads()` en cada fotograma, descarta los mandos cuyo
  `mapping` no es `standard` y traduce botones y stick a acciones con una tabla
  fija. También avisa cuando se pierde un mando, y `GameScene` pausa.
- Las escenas solo ven acciones. La simulación ya resuelve dos direcciones a la
  vez como con dos teclas, así que las diagonales de una palanca, que son más
  frecuentes que en una cruceta, no necesitan nada.
- `TitleScene` pasa al menú con `confirm` o `pepper`; con el teclado vale
  cualquier tecla.
- La prueba de humo maneja teclado, ratón y dedos. El diseño de #6 daba por
  imposible simular un mando en Electron.

### Cómo llega un mando sin mapeo

Leído en `/dev/input/js0` con la palanca conectada y en el código de Chromium
152.0.7977.130 (`device/gamepad/`), que es el de Electron 44.5.1:

| Dato | Qanba Titan en Chromium para Linux |
|---|---|
| `mapping` | vacío: `2c22:2102` no está en `gamepad_id_list.cc` |
| Ejes | 8: X, Y, Z, RX, RY, RZ y la cruceta en 6 (horizontal) y 7 (vertical) |
| Botones | 14: Cuadrado, Cruz, Círculo, Triángulo, L1, R1, L2 y R2 (0–7), Share (8), Options (9), L3, R3, PS y panel táctil |
| Gatillos | RX y RY descansan en −1; Chromium los da como 0 hasta que pasan cerca del centro |
| Selector DP/LS/RS (según su manual) | la palanca va a la cruceta, al stick izquierdo (0 y 1) o al derecho (2 y 5) |

Al implementarlo se comprobó en la aplicación compilada, inyectando eventos en el
dispositivo de la palanca: Chromium la entrega con el mapeo vacío, 8 ejes y 14
botones, la cruceta en los ejes 6 y 7 y los gatillos a 0.

El orden de los botones 0–13 no se ha pulsado uno a uno: es el que la base de
datos de SDL (`SDL_GameControllerDB`) da para las otras palancas Qanba de tipo
PS4 (Drone, Obsidian y Dragon), con los mismos ejes. Lo confirma el autor en la
tarea 5.2.

La cruceta de un mando sin mapeo no llega igual en todas partes:

- En Linux son **dos ejes**, los últimos, con valores −1, 0 y 1. De los 758
  mandos para Linux de la base de datos de SDL, 601 tienen cruceta de este tipo.
  De sus 39 palancas arcade, 34; y otras 4 usan los ejes 0 y 1.
- En Windows y macOS, Chromium la da en **un solo eje**, el 9: ocho direcciones
  de −1 (arriba) a 1 (arriba a la izquierda) en pasos de 2/7, fuera de ese
  intervalo si está suelta y 0 hasta que el mando manda su primer dato.

## Goals / Non-Goals

**Goals:**

- Que la palanca del autor, y las que se numeran como ella, funcionen al
  conectarlas, sin ajustes.
- Que un mando raro nunca mueva al chef solo.
- Que se pueda probar sin tener una palanca delante.

**Non-Goals:**

- Reasignar los botones del mando y la vibración: siguen siendo parte de la
  issue #31 y pasan a una issue nueva.
- Una tabla de modelos con sus botones: ver la decisión 1.
- La palanca en la posición RS (stick derecho): cada mando pone ese stick en
  ejes distintos. Se documenta que hay que usar DP o LS.

## Decisions

### 1. Un trazado por mando, no una tabla de modelos

`src/input/padLayouts.ts` (puro) define `PadLayout` (Strategy): dado el estado
de un mando, dice qué acciones mantiene. Hay dos: `StandardPadLayout`, con la
tabla de hoy, y `RawPadLayout`, para los mandos sin mapeo. `GamepadSource` crea
uno por cada mando conectado, según su `mapping`, y lo guarda hasta que se
desconecta; la clave es su índice y su identificador, por si se cambia un mando
por otro con la página oculta.

- *Tabla por modelo* (`2c22:2102` → sus botones): exacta para esta palanca, pero
  obliga a conocer cada modelo y deja fuera a todos los demás.
- *Traducir a `standard`*, como hace Chromium con el DualShock 4: solo vale si se
  sabe qué botón es cada número, y vuelve al caso anterior.

### 2. Los ocho botones principales hacen lo mismo

En un mando sin mapeo, los botones 0–7 lanzan pimienta y confirman, el 8 vuelve
y el 9 pausa. Del 10 en adelante no hacen nada.

El juego solo tiene una acción de botón y una palanca arcade no lleva letras: el
jugador pulsa el que le queda a mano, como en MAME. Además, en un mando
desconocido no se puede saber cuál es A y cuál B, mientras que Select en el 8 y
Start en el 9 sí son lo habitual (32 de 39 palancas).

- *Repartirlos como en un mando estándar* (Cruz confirma, Círculo vuelve): con
  esta palanca funcionaría, pero en otras el botón de confirmar caería en un
  sitio cualquiera, y el botón 1 de MAME (Cuadrado) no abriría los menús.

### 3. Tres formas de leer la dirección

`RawPadLayout` suma las direcciones de:

1. El **primer stick** (ejes 0 y 1), con la zona muerta de 0,5 de siempre.
2. La **cruceta de dos ejes**: los dos últimos, si el mando tiene de cuatro a
   nueve. Una cruceta solo da −1, 0 y 1, así que si uno de esos ejes da alguna
   vez un valor intermedio es un stick o un gatillo, y se dejan de leer los dos
   para ese mando.
3. La **cruceta de un eje**: el 9, si el mando tiene diez o más. Solo cuentan los
   ocho valores exactos (con un margen de 0,1 pasos), así que ni el 0 inicial ni
   el valor de suelta mueven nada. Un valor entre dos posiciones lo descarta como
   en el punto 2: en Linux, el eje 9 puede ser un gatillo.

Descartar esos ejes evita el peor fallo posible: un mando con gatillos analógicos
al final y sin cruceta (39 de los 758) dejaría al chef subiendo sin parar al
soltar el gatillo, que vuelve a −1. Chromium no enseña un gatillo hasta que pasa
cerca del centro, y en ese momento ya da un valor intermedio, así que se descarta
antes de que pueda hacer daño.

### 4. Start en el título

`TitleScene` acepta también la acción `pause`. En una recreativa Start es lo
primero que se pulsa, y con el teclado ya vale cualquier tecla. En los menús
Start sigue sin confirmar: Esc produce a la vez `back` y `pause`, y confirmaría
al querer salir.

### 5. Mando simulado en la prueba de humo

Un paso nuevo, `pad:<entradas>`, cambia lo que devuelve `navigator.getGamepads`
en la página por un mando sin mapeo de 8 ejes y 14 botones, como el del autor:
`pad:b0+a6=-1` pulsa el botón 0 con la palanca a la izquierda y `pad:rest` lo
suelta todo. El juego consulta esa función en cada fotograma, así que no hay que
exponer nada en la compilación. Ya se ha probado en una copia de la
herramienta: con un mando `standard` simulado se pasa el título y el chef anda.

El escenario `gamepad` sale del título con Start, empieza con un botón
principal, anda, lanza pimienta y pausa. Espera a que acabe «¡PREPARADO!» con una
espera fija más larga que la de los demás, porque en `xvfb` el juego va a cámara
lenta.

## Risks / Trade-offs

- [Un mando de tipo Xbox que el navegador no conozca tiene Select y Start en 6 y
  7] → ahí harían de botones principales y se pausaría con el teclado. Chromium
  ya conoce más de 150; lo resuelve del todo la reasignación de botones.
- [Volantes, pedales y otros aparatos que se anuncian como mandos] → antes se
  ignoraban y ahora se leen. Los navegadores no los enseñan hasta que se tocan, y
  los ejes que descansan en el tope se descartan salvo que sean los dos primeros;
  si alguno molesta, se desconecta.
- [Un mando para Linux con diez ejes o más y cruceta de dos] → la cruceta se
  leería mal; el primer stick funciona. Son casi todos palancas de vuelo.
- [Firefox para Linux anuncia como `standard` casi cualquier mando, según su
  código] → esta palanca funcionaría allí con los botones cambiados de sitio
  (Cuadrado lanza pimienta, pero Start no pausa). No se corrige: no hay forma de
  distinguirla de un mando estándar de verdad.
