# Spec Delta

## ADDED Requirements

### Requirement: Palancas arcade y mandos sin mapeo estándar
Un mando que el navegador entrega sin mapeo estándar, como la mayoría de las
palancas arcade, SHALL poder jugar y manejar los menús sin teclado y sin
configurarlo: la palanca, la cruceta o el primer stick para moverse y mover la
selección; cualquiera de sus ocho botones principales para la pimienta y para
confirmar; Select para volver y Start para pausar o reanudar. Los mandos con
mapeo estándar SHALL conservar sus botones.

#### Scenario: Jugar solo con una palanca arcade
- **WHEN** el jugador, en el menú principal, pulsa un botón principal de su
  palanca arcade sobre Jugar y luego inclina la palanca a la izquierda
- **THEN** empieza la partida y el chef camina a la izquierda

#### Scenario: Pimienta con cualquier botón principal
- **WHEN** durante la partida el jugador pulsa uno de los ocho botones
  principales de la palanca, sea cual sea
- **THEN** el chef lanza una pimienta

#### Scenario: Pausar con Start
- **WHEN** el jugador pulsa Start en la palanca durante la partida y vuelve a
  pulsarlo
- **THEN** la partida se pausa con el menú de pausa visible y luego se reanuda

#### Scenario: Volver con Select
- **WHEN** el jugador pulsa Select en la palanca dentro de Opciones
- **THEN** vuelve al menú principal

#### Scenario: Palanca enviada como cruceta o como stick
- **WHEN** la palanca tiene un selector que la envía como cruceta o como stick
  izquierdo y el jugador usa cualquiera de esas dos posiciones
- **THEN** la palanca mueve al chef de la misma manera

#### Scenario: Desconectar la palanca
- **WHEN** se desconecta la palanca con el chef caminando hacia un lado
- **THEN** la partida se pausa y, al reanudarla, el chef está quieto

#### Scenario: Mando estándar
- **WHEN** el jugador pulsa B en un mando con mapeo estándar dentro de Opciones
- **THEN** vuelve al menú principal, sin confirmar la opción seleccionada

### Requirement: Mandos en reposo
Un mando o una palanca que nadie toca SHALL NOT activar ninguna acción, aunque
alguno de sus ejes descanse en un extremo, como hacen los gatillos. Apretar y
soltar un gatillo SHALL NOT dejar pulsada una dirección.

#### Scenario: Gatillos que descansan en el tope
- **WHEN** hay conectada una palanca cuyos gatillos dan −1 en reposo y nadie la
  toca
- **THEN** ni el chef ni la selección de los menús se mueven

#### Scenario: Soltar un gatillo analógico
- **WHEN** el jugador aprieta y suelta un gatillo analógico de un mando sin mapeo
  estándar
- **THEN** el chef no se queda moviéndose en ninguna dirección
