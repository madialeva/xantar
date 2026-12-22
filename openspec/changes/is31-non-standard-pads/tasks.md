# Tasks

## 1. Issue, rama y carpeta del cambio

- [x] 1.1 Acotar la issue #31 a los mandos sin mapeo estándar (título y alcance), asignarla al hito `v1.0.0` y enlazar en ella `openspec/changes/is31-non-standard-pads/`; crear desde la issue la rama `change/is31-non-standard-pads` a partir de `develop/v1.0.0` actualizada (`gh issue develop 31 --base develop/v1.0.0 --name change/is31-non-standard-pads --checkout`), llevando la carpeta del cambio; verificar con `git branch --show-current`, `gh issue view 31` y `openspec list`

## 2. Trazados de mando

- [x] 2.1 Crear `src/input/padLayouts.ts` con `PadState` (traído de `GamepadSource`, más `id`), la interfaz `PadLayout` y `StandardPadLayout` con la tabla y el stick actuales; mover sus pruebas a `padLayouts.test.ts` sin cambiar lo que esperan; verificar con `npm run test`
- [x] 2.2 Añadir `RawPadLayout` (botones 0–7, 8 y 9; primer stick; cruceta de dos ejes que se descarta al dar un valor intermedio; cruceta de un eje en el 9); verificar con pruebas de: la forma de la Qanba en DP y en LS, un mando de seis ejes y otro de siete con cruceta, uno de dos ejes, uno de tres (sin cruceta), las ocho direcciones del eje 9 con su valor de suelta (1,2857) y su 0 inicial, los botones del 10 en adelante sin efecto, y un gatillo analógico al final que se aprieta y se suelta sin dejar ninguna dirección
- [x] 2.3 Documentar los dos trazados en `docs/MANUAL.md` (§8.9, el punto del mando, y §9.15, dónde se añade un botón) y en `docs/GAMEDEV_FUNDAMENTALS.md` (§15: qué es un mando sin mapeo y por qué una cruceta puede ser un eje); verificar con `npm run format:check` y las comprobaciones de entrega

## 3. Mando simulado en la prueba de humo

- [x] 3.1 Añadir el paso `pad` a `tools/smoke/steps.ts` (con su prueba en `steps.test.ts`, entradas mal escritas incluidas) y a `tools/smoke/main.ts`, que cambia `navigator.getGamepads` en la página por la palanca simulada; describirlo en la prueba de humo de `docs/MANUAL.md`; verificar con `npm run test` y reproduciendo el fallo de hoy: con `npm run smoke -- --name pad --steps "wait:3000,pad:b0,wait:200,pad:rest,wait:1500,shot:title"` la captura sigue en el título

## 4. Uso en el juego

- [ ] 4.1 En `GamepadSource`, leer todos los mandos conectados con un trazado por mando (clave: índice e identificador), que se olvida al desconectarse; verificar con pruebas de: una palanca sin mapeo que juega, dos mandos a la vez, un mando cambiado por otro en el mismo índice y el aviso de desconexión de una palanca (la prueba que hoy exige ignorar los mandos sin mapeo se sustituye)
- [ ] 4.2 En `TitleScene`, pasar al menú también con la acción `pause`, y añadir a `tools/smoke/scenarios.ts` el escenario `gamepad` (y a la lista de `docs/MANUAL.md`); verificar con `npm run smoke -- gamepad`, mirando en las capturas el menú tras pulsar Start, el chef andando, la nube de pimienta con ×4 y el menú de pausa
- [ ] 4.3 Actualizar los controles en `README.md` (columna del mando y el párrafo sobre mandos: palancas arcade sin configurar, qué hace cada botón y el selector en DP o LS); verificar con `npm run format:check` y las comprobaciones de entrega

## 5. Integración

- [ ] 5.1 Ejecutar las comprobaciones de entrega completas (`npm run lint && npm run format:check && npm run typecheck && npm run test && npm run build`), `npm run smoke` y `openspec validate is31-non-standard-pads --strict`; verificar que todo termina sin errores
- [ ] 5.2 Jugar con la Qanba Titan en `npm run dev:desktop` y en Chrome (`npm run dev`), con el selector en DP y en LS: salir del título con Start, elegir en los menús, andar, trepar, lanzar pimienta con los ocho botones, volver con Select (Share), pausar con Start (Options) y desconectarla en mitad de la partida (lo verifica el autor)

## Workflow follow-up

- El autor hace el push; PR hacia `develop/v1.0.0` con `Closes #31`.
- Archivar el cambio tras la confirmación del autor, sincronizar las specs y crear la issue de seguimiento con lo que sale de #31: reasignar los botones del mando y la vibración (mando y móvil).
