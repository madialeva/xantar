# Spec Delta

## MODIFIED Requirements

### Requirement: Título
La pantalla de título SHALL esperar al primer clic, toque, tecla o botón del
mando del jugador (el de confirmar, el de la pimienta o Start) para solicitar la
pantalla completa y arrancar la música de título, y después SHALL pasar al menú
principal. Si la pantalla completa no está disponible o se rechaza (por ejemplo,
porque el navegador no acepta un botón del mando como gesto), el juego SHALL
continuar igualmente.

#### Scenario: Pantalla completa rechazada
- **WHEN** el navegador rechaza la pantalla completa
- **THEN** el juego pasa igualmente al menú principal

#### Scenario: Empezar con el mando
- **WHEN** el jugador pulsa A en el mando en la pantalla de título
- **THEN** el juego pasa al menú principal

#### Scenario: Empezar con Start
- **WHEN** el jugador pulsa Start en el mando o en la palanca en la pantalla de
  título
- **THEN** el juego pasa al menú principal
