# Manual de desarrollador — Xantar

Guía completa para desarrollar, compilar y empaquetar el juego **Xantar**: un juego Phaser escrito en TypeScript que se ejecuta en navegador y como aplicación de escritorio (Electron).

---

## Índice

1. [Visión general](#1-visión-general)
2. [Stack tecnológico y versiones](#2-stack-tecnológico-y-versiones)
3. [Requisitos previos](#3-requisitos-previos)
4. [Instalación y primer arranque](#4-instalación-y-primer-arranque)
5. [Estructura del repositorio](#5-estructura-del-repositorio)
6. [Comandos disponibles](#6-comandos-disponibles)
7. [Flujo de trabajo](#7-flujo-de-trabajo)
8. [Arquitectura](#8-arquitectura)
9. [Recetas para tareas comunes](#9-recetas-para-tareas-comunes)
10. [Build y empaquetado](#10-build-y-empaquetado)
11. [Convenciones de TypeScript](#11-convenciones-de-typescript)
12. [Solución de problemas](#12-solución-de-problemas)
13. [Notas sobre Phaser 3 vs Phaser 4](#13-notas-sobre-phaser-3-vs-phaser-4)
14. [Entorno de desarrollo en VS Code](#14-entorno-de-desarrollo-en-vs-code)
15. [Próximos pasos](#15-próximos-pasos)

---

## 1. Visión general

Xantar es un único proyecto que produce **dos artefactos** a partir del mismo código:

- **Web**: una app estática (`dist/`) que se sirve en cualquier navegador.
- **Escritorio**: un envoltorio **Electron** que carga ese mismo `dist/` dentro de una ventana nativa y que se empaqueta con **electron-builder** en instaladores `.AppImage`, `.exe`/`.dmg`, etc.

El código del juego no cambia entre ambos destinos; solo cambia el envoltorio. La lógica de escritorio vive exclusivamente en la carpeta `electron/`.

Estado actual del juego: un juego de una sola pantalla con un nivel clásico, inspirado en **BurgerTime** (1982). El recorrido es arranque → título → menú (con opciones de idioma, sonido y controles) → partida; `GameScene` ejecuta el núcleo de simulación (`src/sim/`: chef, ingredientes de segmentos que se pisan y caen, enemigos, pimienta, puntuación, vidas y fases de partida) y lo dibuja, y `HudScene` muestra a su lado los paneles, los mensajes y la pausa (ver 8.8). La hoja de ruta está en el README y en las issues de GitHub.

Si los conceptos de desarrollo de juegos (bucle de juego, paso fijo, HUD, rig, filtros, tipos de assets…) son nuevos para ti, empieza por [`GAMEDEV_FUNDAMENTALS.md`](GAMEDEV_FUNDAMENTALS.md): los explica para principiantes y los relaciona con este proyecto.

---

## 2. Stack tecnológico y versiones

| Tecnología | Versión | Función |
|-----------|---------|---------|
| **Node.js** | >=22.12 (desarrollo con 24 LTS, ver `.nvmrc`) | Entorno de desarrollo y build |
| **TypeScript** | ^7.0.2 | Lenguaje tipado; compilador nativo (`tsc`) para comprobar tipos |
| **Phaser** | ^4.2.1 | Motor de juego |
| **Vite** | ^8.3 | Servidor de desarrollo, bundler y build web |
| **Vitest** | ^5.0 | Pruebas unitarias del núcleo de simulación |
| **Oxlint** + **oxlint-tsgolint** | ^1.86 / ^7.0 | Linter con reglas con información de tipos (sobre el compilador de TS 7) |
| **Prettier** | ^3.9 | Formato del código |
| **Electron** | ^44.5 | Contenedor de escritorio (Chromium + Node) |
| **electron-builder** | ^26.15.3 | Generación de instaladores |
| **esbuild** | ^0.28.2 | Compila el proceso principal de Electron |
| **concurrently** | ^10.0.5 | Lanza Vite + Electron a la vez en desarrollo |
| **wait-on** | ^9.5 | Espera a que el servidor de Vite esté listo antes de abrir Electron |
| **cross-env** | ^10.1.0 | Variables de entorno multiplataforma |
| **@types/node** | ^26.6 | Tipos de Node para el proceso Electron |

---

## 3. Requisitos previos

- **Node.js** 22.12 o superior (incluye `npm`). Se desarrolla con Node 24 LTS: el fichero `.nvmrc` lo fija para `nvm use`.
- Un **navegador moderno** (Chrome, Firefox, Edge o Safari recientes).
- Opcional: en Linux, `xvfb` si vas a ejecutar Electron en un entorno sin pantalla (por ejemplo CI).
- Opcional, solo para regenerar el arte de ingredientes y personajes: **Blender 5.2 LTS** (ver 8.7). Compilar, probar y jugar no lo necesitan.

Comprueba tu entorno:

```bash
node -v
npm -v
```

---

## 4. Instalación y primer arranque

```bash
# 1. Instalar dependencias
npm install

# 2. Arrancar en modo web (navegador)
npm run dev
# abre http://localhost:5173

# 3. Arrancar en modo escritorio (Vite + ventana Electron)
npm run dev:desktop
```

> **Importante:** no abras `index.html` haciendo doble clic. La entrada apunta a `/src/main.ts` y necesita el servidor de Vite. Para probar un build de producción usa `npm run build` y luego `npm run preview`.

---

## 5. Estructura del repositorio

```
xantar/
├── .github/workflows/           # Integración continua (ver 10.4)
│   ├── ci.yml                   # Comprobaciones de cada PR (versión y prueba de humo incluidas)
│   └── desktop.yml              # Instaladores de Linux, Windows y macOS
├── electron/                    # Proceso principal de Electron (no va al renderer)
│   ├── main.ts                  # Ciclo de vida: instancia única, IPC, ventana (dev server o app://)
│   ├── window.ts                # Ventana endurecida (sandbox, navegación, permisos, F11)
│   ├── appProtocol.ts           # Protocolo app:// que sirve dist/
│   ├── appPath.ts               # Rutas y sitios de app:// (puro, con pruebas)
│   ├── channels.ts              # Nombres de los canales IPC
│   └── preload.ts               # Puente mínimo renderer ↔ main (contextBridge)
├── build/                       # Recursos de empaquetado: icon.svg (fuente) e icon.png (generado)
├── public/                      # Assets estáticos: se copian TAL CUAL a dist/
│   └── music/
│       └── tap-back.mp3
├── scripts/
│   ├── build-electron.mjs       # Compila electron/*.ts -> dist-electron/ (CJS)
│   ├── build-icon.mjs           # Rasteriza build/icon.svg a build/icon.png (npm run icon)
│   ├── publish-site.mjs         # Lleva el build web a las fuentes de la web personal y las valida (npm run publish:site)
│   └── smoke.mjs                # Lanzador de la prueba de humo (compila tools/smoke y abre Electron)
├── tools/                       # Herramientas de desarrollo (no van en la build publicada)
│   ├── blender/                 # Scripts de Blender que renderizan ingredientes y personajes (ver 8.7)
│   ├── smoke/                   # Prueba de humo en Electron: pasos, escenarios y proceso principal
│   ├── ci/                      # Comprobación de versión frente a la rama (CI)
│   └── art-sheet.html           # Lámina de arte (se abre con npm run dev)
├── src/                         # Código del juego (renderer)
│   ├── main.ts                  # Punto de entrada: config de Phaser + new Phaser.Game()
│   ├── config.ts                # Solo de la vista: tamaño de tile, rejilla y nivel de escala de dibujo
│   ├── sim/                     # Núcleo de simulación (TypeScript puro, sin Phaser ni DOM)
│   │   ├── Simulation.ts        # Agregado raíz: orquesta el tick, órdenes y estado de solo lectura
│   │   ├── GameStats.ts         # Puntos, vidas, pimientas, nivel y combo
│   │   ├── rules.ts             # Constantes de reglas en tiles y ticks
│   │   ├── rng.ts, events.ts, stepper.ts, geometry.ts, SimInput.ts
│   │   ├── level/               # Documento JSON, registro de piezas, ensamblado, Level y validación
│   │   ├── nav/                 # Grafo de navegación, NavPlace y camino más corto
│   │   ├── entities/            # Chef, Enemy (+ EnemyBrain), Ingredient, IngredientField, Plate, pepper
│   │   ├── phases/              # Fases de partida (State): ready, playing, dying, levelClear, gameOver
│   │   └── testing/             # Niveles (cuadrículas) y dobles de prueba compartidos por los tests
│   ├── levels/
│   │   ├── screens.ts           # Pantallas del juego en orden (SCREEN_DOCUMENTS)
│   │   └── *.level.json         # Clásica, Pirámide, Mostrador y Torres en el formato de nivel v1
│   ├── devtools/                # Código de la lámina de arte (ArtSheetScene)
│   ├── i18n/                    # Textos por idioma: catálogos es/en, Translator, Localization
│   ├── settings/                # Ajustes del jugador (idioma, récord, sonido, teclas) y su almacenamiento
│   ├── input/                   # Acciones, asignaciones de teclas, trazados de mando, estado por fotograma y cruceta (puro)
│   ├── objects/                 # Vistas Phaser (sin lógica): ChefView, EnemyView, IngredientView e interpolación
│   ├── view/                    # Pipeline visual (ver 8.7)
│   │   ├── art/                 # Catálogo de gráficos, paleta, aplicación de la paleta y comprobaciones (puro)
│   │   │   └── sources/         # Una fuente por gráfico: <id>.png (renderizado) o <id>.svg (vectorial)
│   │   ├── raster/              # ArtRasterizer (PNG o SVG -> textura) y ArtFactory (imágenes a escala)
│   │   ├── layout/              # computeLayout (tablero + paneles) y cámara del tablero
│   │   ├── board/               # MazeView: fondo, escaleras, plataformas, cruces y platos
│   │   ├── hud/                 # HudPanels (paneles laterales), OverlayView (fin de nivel/partida) y TouchControls
│   │   ├── fx/                  # EventEffects: adornos breves para eventos de la simulación
│   │   ├── rigs/                # Personajes por partes: rigs, animador y estados de animación
│   │   ├── session/             # GameSession: mediador entre la partida y el HUD
│   │   ├── ui/                  # MenuList, ControlsPage (menús por acciones y puntero) y pantalla completa
│   │   ├── input/               # ActionInput y fuentes: teclado, mando, táctil; InputModality
│   │   ├── platform/            # Platform (web o escritorio) y ForcedLandscape (horizontal en móvil)
│   │   └── audio/               # GameAudio (buses, silencio), EventSounds, mezcla y synth/ (efectos sintetizados)
│   └── scenes/
│       ├── BootScene.ts         # Rasteriza el arte y pasa al título
│       ├── TitleScene.ts        # Título: primer gesto -> pantalla completa, música y menú
│       ├── MenuScene.ts         # Menú principal (Jugar, Opciones, récord) y opciones
│       ├── GameScene.ts         # Tablero: ejecuta la simulación a paso fijo y la dibuja
│       └── HudScene.ts          # En paralelo a la partida: paneles, mensajes de fase, pausa
├── docs/
│   ├── GAMEDEV_FUNDAMENTALS.md  # Fundamentos del desarrollo de juegos (para principiantes)
│   ├── MANUAL.md                # Este manual de desarrollador
│   └── STYLE_GUIDE.md           # Guía de estilo visual (arte renderizado, paleta, convención de los SVG)
├── .vscode/
│   ├── extensions.json          # Extensiones recomendadas del workspace
│   └── settings.json            # Formato y lint al guardar
├── index.html                   # Plantilla HTML de Vite (carga /src/main.ts)
├── package.json                 # Dependencias, scripts y config de electron-builder
├── tsconfig.json                # Config TS del renderer (DOM)
├── tsconfig.electron.json       # Config TS del proceso Electron (Node)
├── vite.config.ts               # Config de Vite (base relativa, puerto, etc.)
├── .oxlintrc.json               # Configuración de Oxlint (reglas y fronteras de src/sim)
├── .nvmrc                       # Versión de Node de desarrollo
├── .prettierrc.json             # Reglas de estilo de Prettier
├── .prettierignore              # Exclusiones de Prettier
├── .editorconfig                # Convenciones básicas de editor
└── .gitignore                   # Ignora node_modules/, dist/, dist-electron/, release/, .smoke/, tmp/
```

**Directorios generados (no editar, están en `.gitignore`):**

| Directorio | Lo genera | Contenido |
|------------|-----------|-----------|
| `dist/` | `npm run build` | Web compilada (HTML + JS + assets) |
| `dist-electron/` | `npm run build:electron` | `main.js` y `preload.js` (CommonJS) |
| `release/` | `electron-builder` | Instaladores y app empaquetada |
| `node_modules/` | `npm install` | Dependencias |

---

## 6. Comandos disponibles

| Comando | Qué hace |
|---------|----------|
| `npm run dev` | Servidor web de desarrollo con recarga en caliente |
| `npm run dev:desktop` | Compila Electron y lanza Vite + ventana Electron con recarga |
| `npm run build` | Comprueba tipos (renderer) y genera la web en `dist/` |
| `npm run preview` | Sirve `dist/` para probar el build de producción web |
| `npm run publish:site` | Compila la web, la lleva a `public/js/xantar/` de las fuentes de la web personal (`../web`) y pasa su batería de calidad. No publica: eso lo hace el CI de la web (ver 9.4) |
| `npm run build:electron` | Compila `electron/*.ts` -> `dist-electron/` |
| `npm run build:desktop` | Typecheck + build web + Electron + instaladores en `release/` |
| `npm run build:desktop:dir` | Igual, pero sin instalador (app desempaquetada, más rápido) |
| `npm run typecheck` | Comprueba tipos del renderer **y** del proceso Electron |
| `npm run lint` | Analiza el código con Oxlint (reglas con tipos) |
| `npm run lint:fix` | Oxlint corrigiendo lo que pueda automáticamente |
| `npm run test` | Ejecuta las pruebas unitarias (Vitest) |
| `npm run test:watch` | Vitest en modo observador |
| `npm run format` | Formatea todo el código con Prettier |
| `npm run format:check` | Comprueba el formato sin modificar ficheros (ideal para CI) |
| `npm run smoke` | Compila la web y Electron y ejecuta la prueba de humo (capturas y consola en `.smoke/`) |
| `npm run icon` | Regenera `build/icon.png` a partir de `build/icon.svg` |
| `npm run check:version` | Comprueba que la versión de `package.json` coincide con la rama o etiqueta de la CI (`GITHUB_REF_NAME`, `GITHUB_BASE_REF`) |

---

## 7. Flujo de trabajo

### 7.1 Desarrollo web

1. Editar ficheros en `src/`.
2. `npm run dev` → Vite recarga el navegador automáticamente.
3. Para probar una pantalla sin pasar las anteriores, abre http://localhost:5173/?screen=N: la partida empieza en el primer nivel de la pantalla N para la dificultad elegida (en Fácil, `?screen=3` es el nivel 5). Un número que no sea una pantalla empieza en la primera. Solo funciona en desarrollo (`import.meta.env.DEV`, en `requestedScreen` de `src/devtools/startScreen.ts`): el build de producción no lee el parámetro.
4. Al terminar, `npm run build` y comprobar con `npm run preview`.

### 7.2 Desarrollo de escritorio

1. Editar ficheros en `src/` (renderer): Electron los recarga igual que el navegador.
2. Editar ficheros en `electron/` (main/preload): **reiniciar** `npm run dev:desktop` (no hay recarga automática del proceso principal con este setup).
3. Para probar el empaquetado real: `npm run build:desktop:dir` (rápido) o `npm run build:desktop` (instaladores).

> En `dev:desktop` los mensajes de Vite y Electron se mezclan en la misma consola, prefijados con `[0]` (Vite) y `[1]` (Electron). Al cerrar la ventana de Electron, `concurrently` detiene también Vite.

---

## 8. Arquitectura

### 8.1 Entrada web

- `index.html` solo define el `body` y carga el módulo:

  ```html
  <script type="module" src="/src/main.ts"></script>
  ```

- `src/main.ts` es la **raíz de composición**: carga los ajustes del jugador, crea la localización, la plataforma (web o escritorio), la entrada (`ActionInput` con teclado, mando y táctil), el audio (`GameAudio`), la sesión de partida y `ForcedLandscape` (que gira el juego en un móvil en vertical), calcula el tamaño del área de juego con `computeLayout` y construye las escenas pasándoles sus dependencias por constructor (Phaser acepta instancias de escena en `config.scene`). Lo esencial:

  ```ts
  const settings = new Settings(
    new LocalStorageSettingsStore(browserStorage()),
    defaultSettings(detectLanguage(navigator.languages))
  );
  const audio = new GameAudio(settings.values, () => performance.now());
  settings.subscribe((values) => audio.apply(values));
  const keyboard = new KeyboardSource(window, document, settings.keyBindings);
  const input = new ActionInput([keyboard, gamepad, touchPad]);
  // ...
  scene: [
    new BootScene({ tier, localization, audio }),
    new TitleScene({ tier, localization, audio, platform, input }),
    new MenuScene({ tier, localization, settings, audio, platform, input, keyboard, keyLayout }),
    new GameScene({ tier, session, settings, input, sounds: audio, interruptions }),
    new HudScene({ tier, localization, session, input, touchPad, modality, sounds: audio.ui })
  ];
  // Una vez por fotograma, antes de las escenas: entrada y tecla de silencio.
  game.events.on(Phaser.Core.Events.PRE_STEP, (time: number) => {
    input.update(time);
    if (input.justPressed('mute')) settings.setMuted(!settings.muted);
  });
  ```

  Al cambiar el tamaño de la ventana (agrupado con `requestAnimationFrame`) vuelve a calcular el layout y llama a `game.scale.setGameSize`.

El juego trabaja en **unidades lógicas**: el tablero mide 858×630 (las 39×30 casillas del original, de 22 de ancho y 21 de alto, `src/config.ts`) y nunca cambia de coordenadas. El área de juego mide 630 de alto y entre 1050 y 1512 de ancho según la proporción de la ventana (en 16:9, 1120; en las más cuadradas que 5:3, como 16:10, 4:3 y 5:4, queda en 1050 con bandas arriba y abajo, del color de fondo del juego para que no se noten: `src/styles.css`); lo que sobra a los lados del tablero son los paneles del HUD. El lienzo se crea a ese tamaño multiplicado por el **nivel de escala** (`RENDER_TIER`, 4) y la cámara de cada escena aplica ese zoom (ver 8.7), así que se ve nítido en pantallas grandes sin tocar coordenadas.

### 8.2 Escenas de Phaser

Cada escena es una clase que extiende `Phaser.Scene` y se exporta por defecto:

```ts
import Phaser from 'phaser';

export default class TitleScene extends Phaser.Scene {
  constructor(deps: TitleSceneDependencies) {
    super({ key: 'TitleScene' });
  }

  create(): void { /* ... */ }
}
```

Ciclo de vida habitual:

| Método | Cuándo se ejecuta | Uso |
|--------|-------------------|-----|
| `preload()` | Antes de `create` | Cargar assets |
| `create()` | Una vez al arrancar la escena | Crear objetos, input, tweens |
| `update(time, delta)` | Cada frame mientras la escena está activa | Lógica de juego |

Para cambiar de escena: `this.scene.start('GameScene')`; para lanzar otra en paralelo: `this.scene.launch('HudScene', datos)`.

**Flujo actual** (detalle en 8.8):

```
index.html -> src/main.ts -> BootScene (carga la música, sintetiza los efectos, rasteriza el arte) -> TitleScene
TitleScene --(clic, toque, tecla o botón del mando)--> pantalla completa + música -> MenuScene
MenuScene --Jugar--> GameScene ══launch══> HudScene
GameScene --(salir desde la pausa o fin de partida)--> MenuScene   (sin recargar la página)
```

La música de título y menú y los efectos suenan con el gestor de sonido de Phaser a través de `GameAudio` (ver 8.10); la música arranca con el primer gesto del jugador en el título, que es lo que exige el navegador.

### 8.3 Assets y la carpeta `public/`

Todo lo que esté en `public/` se copia sin procesar a la raíz de `dist/`. Por eso los assets se referencian con rutas **relativas a la raíz**:

```
public/assets/foto.png     ->  dist/assets/foto.png     ->  'assets/foto.png'
public/music/tap-back.mp3  ->  dist/music/tap-back.mp3  ->  'music/tap-back.mp3'
```

Ventajas de `public/`:

- No hace falta importarlos en el código.
- Mantienen la misma ruta en desarrollo, en web de producción y en Electron.

La aplicación de escritorio sirve `dist/` por el protocolo propio `app://xantar/` (ver 8.4), así que el cargador de Phaser funciona igual que en la web, también por `XHR` (audio, JSON). `src/main.ts` mantiene `loader.imageLoadType: 'HTMLImageElement'`: es inofensivo y fue imprescindible mientras Electron cargaba el juego desde `file://`, donde `XHR` está bloqueado.

**Excepción: el arte del juego no vive en `public/`.** Las fuentes de los gráficos (PNG renderizados y SVG) están en `src/view/art/sources/` y se importan con `import.meta.glob` (los SVG como texto, los PNG como URL), de modo que viajan dentro del bundle y el juego puede inyectar la paleta a los SVG antes de rasterizarlos (ver 8.7).

### 8.4 Capa Electron

El proceso principal está repartido en módulos pequeños:

| Fichero | Qué hace |
|---------|----------|
| `electron/main.ts` | Ciclo de vida: instancia única, IPC, crea la ventana y la carga |
| `electron/appPath.ts` | Puro (con pruebas): `APP_URL`, `resolveAppPath` (URL `app://` → fichero de `dist/`, o `null` si sale de él) y `siteOf` |
| `electron/appProtocol.ts` | Registra `app://` como esquema estándar y seguro y lo sirve desde `dist/` con `net.fetch` (404 fuera de `dist/`) |
| `electron/window.ts` | `createGameWindow`: la ventana endurecida, y `senderWindow` para validar el emisor de un IPC |
| `electron/channels.ts` | Nombres de los canales IPC (`app:quit`, `window:set-fullscreen`) |
| `electron/preload.ts` | Puente mínimo `window.xantar` hacia la página |

**Protocolo `app://`.** En producción el juego se carga en `app://xantar/index.html`, no con `file://`. Así tiene un origen estable y estándar: el cargador de Phaser (XHR) funciona, la CSP puede usar `'self'` y `localStorage` tiene un origen propio. En desarrollo (`VITE_DEV_SERVER_URL`) se carga el servidor de Vite.

**Ventana endurecida** (`createGameWindow`, que usan la aplicación y la prueba de humo):

- `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, `webSecurity: true`: la página no tiene `require` ni `process`.
- `will-navigate` y `will-redirect` cancelan cualquier navegación fuera del sitio del juego (`app://xantar` o el servidor de Vite); `setWindowOpenHandler` deniega ventanas nuevas y `will-attach-webview` se cancela.
- Todas las solicitudes y consultas de permisos de la página se deniegan.
- F11 (en `before-input-event`) alterna la pantalla completa **nativa** de la ventana. Esc queda libre para el juego.

**Proceso principal:** pide el bloqueo de instancia única (`requestSingleInstanceLock`; una segunda apertura enfoca la ventana existente y termina) y atiende dos mensajes IPC, solo si vienen de una página del sitio del juego: `app:quit` (`app.quit()`) y `window:set-fullscreen` (con un booleano). No hay excepción de autoplay: el audio arranca con el primer gesto, igual que en la web.

**`electron/preload.ts`** expone una API mínima mediante `contextBridge` (en un preload con sandbox solo están `contextBridge`, `ipcRenderer` y un `process` reducido):

```ts
contextBridge.exposeInMainWorld('xantar', {
  isDesktop: true,
  platform: process.platform,
  quit: (): void => ipcRenderer.send(CHANNELS.quit),
  setFullScreen: (on: boolean): void => ipcRenderer.send(CHANNELS.setFullScreen, on === true)
});
```

**La plataforma en el juego.** El juego no lee `window.xantar` directamente: `createPlatform(window)` (`src/view/platform/Platform.ts`, patrón Strategy) devuelve una `Platform` con `quit` (o `null` si no hay adónde salir) y `enterFullscreen`. `WebPlatform` usa la API de pantalla completa del navegador (con bloqueo de Esc) y, como `quit`, vuelve a la página de origen: la función pura `returnUrl(document.referrer, location.href)` solo la acepta si es de la misma origin y no es el propio juego, y salir hace `history.back()` (o `location.assign` si la pestaña no tiene historial). Sin página de origen (dirección escrita, servidor de desarrollo, enlace de otro sitio) `quit` es `null`. `DesktopPlatform` usa la pantalla completa nativa y cierra la aplicación por el puente. `main.ts` la inyecta en `TitleScene` y `MenuScene`, que solo muestra **Salir** cuando `quit` existe. Cualquier otra comunicación con el sistema operativo (guardar partida, abrir diálogos, etc.) debe pasar también por un canal IPC validado.

**Política de seguridad de contenidos (CSP).** El build web (y por tanto el de escritorio) lleva una etiqueta `<meta http-equiv="Content-Security-Policy">` que inserta un plugin de `vite.config.ts` solo al compilar: scripts, estilos y datos del propio origen, `data:` y `blob:` donde el juego los genera (rasterizado de SVG, audio) y nada de objetos incrustados ni `eval`. Por eso `index.html` no tiene estilos en línea (`src/styles.css`). En `npm run dev` no se aplica, porque Vite necesita scripts en línea; Electron muestra entonces el aviso *Insecure Content-Security-Policy*, que no aparece en el empaquetado. La prueba de humo falla ante cualquier violación (la detecta por el protocolo de DevTools).

**Compilación**: `scripts/build-electron.mjs` usa esbuild para convertir `electron/*.ts` a CommonJS en `dist-electron/` y genera un `dist-electron/package.json` con `{"type":"commonjs"}`. Esto es necesario porque el `package.json` raíz es ESM (`"type": "module"`) y Electron carga `main.js` como CommonJS.

### 8.5 El juego actual (tipo BurgerTime)

**Arquitectura: núcleo y vista.** Las reglas viven en `src/sim/`, que es TypeScript puro y no depende de Phaser, del DOM ni de Node (Oxlint lo impide en `.oxlintrc.json`). La capa de Phaser (`src/scenes`, `src/objects`) solo presenta: lee el estado de la simulación, recoge la entrada y reacciona a sus eventos. Las dependencias van siempre de la vista al núcleo.

- **Paso fijo.** `GameScene` alimenta un `FixedStepper` con el tiempo de cada fotograma y ejecuta en `Simulation` el número de *ticks* resultante (60 por segundo, con un máximo por fotograma). El resultado no depende del framerate. La vista interpola entre el estado de los dos últimos ticks (`prevX`/`prevY` y `alpha`).
- **Unidades lógicas.** El núcleo trabaja en columnas, filas y ticks. Una casilla mide `CELL_UNITS` = 22 unidades de ancho (`src/sim/rules.ts`): un carácter de la pantalla del original a escala ×2 (`ORIGINAL_CELL_UNITS` = 16, medio cocinero) y seis más para aprovechar las pantallas apaisadas, así que solo el dibujo es más ancho (cambiarlo pide volver a generar el arte: ver «Cambiar el ancho de la casilla» en 8.7); y una fila, `ROW_UNITS` = 21 de alto, algo más que medio cocinero, para que entre dos pisos separados por dos filas (un tramo de escalera) quepa el chef (32) bajo plataformas de 8 con 2 de holgura: 2, 3 o 4 tramos miden 2, 3 o 4 cocineros sin contar el solape de la escalera con las plataformas. Las constantes de `rules.ts` son de dos clases: lo medido en el original (velocidades, márgenes, umbrales, el alcance de la pimienta…) se escribe en unidades de su rejilla ×2 y `fromPx` lo pasa a casillas o filas dividiendo por 16 (`ORIGINAL_CELL_UNITS`) en los dos ejes, así que una casilla se cruza y un tramo se sube o se cae en el mismo tiempo que en el original; las alturas de lo que se dibuja (grosor de los ingredientes, altura de un enemigo para aplastarlo, contacto vertical, rebote, salida de la escalera) se escriben en unidades y `rowsOf` las pasa a filas dividiendo por 21. La pimienta mide a lo largo y a lo ancho del lanzamiento en casillas de lado a lado, como en el original, y en filas de arriba abajo, como se dibuja (`PEPPER_REACH_ALONG` y compañía llevan las dos medidas, `CellsAndRows`). La vista convierte a unidades con `TILE` (ancho de columna) y `ROW` (alto de fila), que `src/config.ts` toma de la simulación. Una entidad sobre la fila `r` está en `y = r` (también la base de un ingrediente quieto en esa fila); la línea de plataforma en `y = r + 0,5`; el centro de la columna `c` en `x = c + 0,5`. La vista dibuja la plataforma (de `PLATFORM_THICKNESS` = 8 de grueso) en `platformY(r)`, su suelo `PLATFORM_TOP` (4) más arriba, y a los personajes y sus efectos alrededor de `characterY(r)`, 14 por encima de la línea, para que los pies de los rigs (10 más abajo) queden en el suelo.
- **Niveles como datos.** `Simulation` recibe las pantallas del juego en orden (`screens`, una lista de `Level` cargados con `loadLevel(documento)`; el documento es un JSON versionado, ver 8.6) y en cada tablero juega la que toca (punto 10 de la mecánica). `src/levels/classic.level.json` es la primera pantalla, trazado sobre la primera pantalla del original: 39×30 casillas, ocho pisos en las filas 5, 9, 11, 13, 15, 17, 19 y 23 (a 0, 2, 3, 4, 5, 6, 7 y 9 cocineros del superior), nueve columnas de escalera (una a cada lado de cada hamburguesa y una debajo), 4 ingredientes por plato repartidos por pisos distintos y 4 platos en la fila 28. El campo de juego mide 31 casillas y queda centrado; las filas 0–4 están libres. Como en el original, la pantalla empieza vacía y entran cuatro enemigos por pasarelas de 4 casillas a los lados de los pisos superior e inferior: la mazorca por abajo a la derecha (500 ms), un chorizo por abajo a la izquierda (1000 ms), otro por arriba a la derecha (2750 ms) y otro por arriba a la izquierda (4500 ms). Las pruebas de `classic.level.test.ts` comprueban esa geometría, que el nivel se puede terminar y que un enemigo montado en el pan de la calle 3 lo baja tres pisos. Las otras tres pantallas son de diseño propio y siguen la progresión del original (más enemigos y hamburguesas más difíciles según se avanza) sin calcar su disposición; están en 8.6. `src/levels/screens.ts` las lista en orden (`SCREEN_DOCUMENTS`) y `GameScene` las carga todas al empezar la partida y, cuando un tablero es de otra pantalla, redibuja su laberinto (`MazeView`) y crea una vista por cada uno de sus enemigos (`#followScreen`, que compara `sim.level` y `sim.enemies` con lo que dibuja). `loadLevel` ensambla el nivel con el registro de piezas, deriva el grafo de navegación y, por defecto, rechaza los niveles con errores de jugabilidad (`validateLevel`).
- **Eventos.** `Simulation.step(input)` devuelve los `SimEvent` del tick (`ingredientsTriggered` al empezar a caer, `ingredientLanded` cada vez que un ingrediente toca un piso o su plato, `enemySquashed`, `burgerDone`, `chefHit`, `levelCleared`, `gameOver`, `phaseChanged`…). La vista los traduce a efectos (destello, nube de pimienta, mensajes de fase) y, más adelante, a sonido.
- **Aleatoriedad.** Se inyecta un `Rng` (`SeededRng`, con semilla). Con la misma semilla y la misma secuencia de entradas, la partida es idéntica.

**Modelo de objetos del núcleo** (`src/sim/`):

- `Simulation`: agregado raíz. Lo que hace cada tick depende de la **fase de partida** (`phase`: `ready`, `playing`, `dying`, `levelClear`, `gameOver`; ver 8.8). En `playing` ejecuta chef → ingredientes → enemigos → pimienta → contacto. Órdenes: `startBoard` (monta el tablero de la pantalla del nivel actual) y `newGame`. Opciones: `screens`, `rng`, `difficulty` y `startLevel` (el nivel con el que empieza la partida y al que vuelve `newGame`; 1 por defecto, lo guarda `GameStats`). `level` es la pantalla que se juega y `enemies`, sus enemigos.
- **Grafo de navegación** (`src/sim/nav/`): se deriva del nivel y tiene tramos de plataforma (`PlatformEdge`) y de escalera (`LadderEdge`) unidos en los cruces. La posición de chef y enemigos es un `NavPlace` (arista + desplazamiento); `graph.shortestPath` calcula el camino más corto y `graph.reachableFrom` la alcanzabilidad.
- `Chef`: camina por su tramo de plataforma y se engancha a una escalera a 19,2 unidades o menos del cruce (`LADDER_GRAB_DISTANCE`). Sobre la escalera solo se mueve mientras pulsas arriba o abajo y puede parar e invertir en cualquier punto; a 12,8 unidades o menos de una plataforma (`STEP_OFF_DISTANCE`), pulsar izquierda o derecha le hace pasar a ella. Si en un cruce la escalera sigue en la misma columna y sentido, pasa a la siguiente en el mismo tick con lo que le sobra del paso (`#climbOn`): ni salta al umbral de llegada ni se para en la plataforma, así que tampoco pisa el ingrediente que haya encima del cruce. En plataforma, la entrada lateral tiene prioridad sobre engancharse a una escalera. Su `throwDirection` decide hacia dónde sale la pimienta (`pepper.ts`): hacia donde mira (`left`/`right`) en plataforma y, en la escalera, `up` o `down` según su último movimiento vertical (al engancharse, el sentido con el que se enganchó).
- `Enemy` + `EnemyBrain` (Strategy): tres tipos (`chorizo`, `onion`, `corn`) que hoy comparten `ChaseBrain`, que usa el camino más corto del grafo hacia el chef (en el mismo tramo de plataforma lo persigue en horizontal). Tiene aturdimiento, aplastamiento, viaje montado en un ingrediente (`ride`: mientras dura solo sigue la `y` del ingrediente) y vuelta al tablero. Al empezar cada tablero y tras perder una vida espera fuera (`await`) el retraso de su entrada (`EnemyEntry`: sitio, retraso y, si viene de una pasarela, `fromX`); si su marcador está en una pasarela, aparece en él y entra andando (`entering`) hasta el piso, y solo entonces decide. Un aplastado vuelve a los 150 ticks por una entrada al azar (`squash`); un montado, en el sitio que le da `Simulation` (`dropAt`). Mientras está fuera, `active` es falso y la vista lo oculta.
- `Ingredient` (State: `idle`, `falling`, `bouncing`, `stopped`, `stacked`): una `MovingEntity` cuya `y` es la altura de su base, con sus segmentos pisables y la profundidad de cada uno (`sink`, en escalones; solo en reposo, cero en los demás estados); el estado mueve la base y avisa a su `IngredientHost` de lo que encuentra. `IngredientField` (el host: pisado, soporte de cada caída, golpes por contacto, aterrizajes y puntos; los enemigos le llegan como `EnemyRoster`, una interfaz que implementa `Simulation`: `board` los monta, `crushUnder` los aplasta y `release` suelta a los montados) y `Plate` (huecos, altura de la pila con `heightBelow` y finalización de la hamburguesa).

**Mecánica principal:**

1. Cada ingrediente tiene tantos segmentos como indique el nivel (`segments`: 2, 3 o 4). El chef **pisa** un segmento al entrar en su casilla caminando por la plataforma (no desde una escalera); los segmentos pisados se quedan pisados hasta que el ingrediente cae o el chef pierde una vida. Como en el original, cada segmento nuevo baja un escalón y todos los pisados antes bajan uno más (`sink`), así que el ingrediente a medio pisar queda en rampa hacia donde empezó el chef; la vista dibuja 2 unidades por escalón. Con todos pisados, el ingrediente se activa y cae plano.
2. El ingrediente cae **a velocidad constante** (`FALL_SPEED`, 113 unidades/s: un piso de dos cocineros en 0,57 s, como en el original) hasta el primer soporte por debajo (plataforma o plato bajo cualquiera de sus casillas). Cuando su base alcanza la parte de arriba de un ingrediente quieto de esa fila que solapa alguna de sus casillas (la fila menos su grosor, `INGREDIENT_THICKNESS`), lo **golpea**: el golpeado empieza a caer (se mueve desde el tick siguiente) y el que golpea rebota (sube `BOUNCE_HEIGHT` en `BOUNCE_RISE_TICKS`, espera `BOUNCE_HOLD_TICKS`) y sigue bajando. Así la cadena va de arriba abajo y solo cae lo que se golpea. En el plato rebota igual y vuelve a bajar hasta su sitio, a la altura de los grosores de los que tiene debajo. Las medidas salen de una grabación del original (ver el diseño del cambio archivado `openspec/changes/archive/2026-11-15-is41-ingredient-falls/`), llevadas al tablero con la escala de su rejilla: un píxel del original son 2 unidades en vertical y los tiempos se conservan (un fotograma del original es casi un tick).
3. Mientras un ingrediente cae o rebota, aplasta en cada tick a los enemigos de sus casillas cuya altura (de los pies a `ENEMY_HEIGHT`, 32 unidades, por encima) contiene su base (`isCrushedBy` en `crush.ts`): el que sale a tiempo se salva y el que se mete debajo se aplasta. Reaparecen a los 150 ticks (2,5 s) en uno de los marcadores de enemigo del nivel. El chef nunca se aplasta.
4. Cuando han **quedado quietos** en un plato todos los ingredientes que acaban en él (el destino se calcula al cargar el nivel), la hamburguesa se completa (+400 puntos y +1 pimienta). Al completar todos los platos se sube de nivel.
5. Cada ingrediente da 50 puntos al terminar su caída; aplastar enemigos da 100 x combo.
6. **Enemigos montados.** Cuando el chef suelta un ingrediente, los enemigos que están sobre él (en la plataforma de su fila, dentro de sus casillas y no en una escalera; aturdidos o no; `isStandingOn` en `riders.ts`) quedan montados: bajan con él sin andar, no se aplastan ni quitan vidas. El ingrediente baja `1 + 2n` soportes con `n` enemigos (`EXTRA_SUPPORTS_PER_RIDER`), como el original: en cada piso intermedio se para `RIDER_STOP_TICKS` (fase `stopped`) y sigue, golpeando lo que encuentra; el plato termina la caída. Al quedar quieto, los montados salen del tablero y, a los 150 ticks, vuelven en la plataforma de la fila donde se ha quedado el ingrediente, en su misma `x` (si acabó en el plato, en la plataforma más baja por encima del plato), como en el original; se conceden 500 puntos por el primero, doblando con cada uno más (`GameStats.registerRiders`, sin combo), con el evento `ridersDropped`. Si el chef pierde una vida durante el viaje, vuelven a su sitio y no hay bonificación.
7. **Velocidades.** Son las del original (`src/sim/rules.ts`), medidas en una segunda grabación con la misma escala que las caídas (un píxel del original son 2 unidades y los segundos se conservan). Ojo al medir: MAME muestra la pantalla de 240×240 con proporción 4:3, así que en el recorte cuadrado habitual las distancias horizontales hay que multiplicarlas por 4/3. Los enemigos van a 5/8 del chef y suben a la mitad de lo que andan; `Enemy.step` recibe en cada tick su paso (`EnemyGait`: `walk` y `climb`), que le da `Simulation`, y lo usa también para entrar por la pasarela. Las medidas y el método están en el diseño del cambio archivado `openspec/changes/archive/2026-11-20-is43-difficulty-speed/`.

   | Movimiento                 | Constante           | En el original ×2 | En Xantar                     |
   | -------------------------- | ------------------- | ----------------- | ----------------------------- |
   | Chef andando               | `CHEF_SPEED`        | 86 u/s            | 86 u/s (5,375 casillas/s)     |
   | Chef en una escalera       | `CLIMB_SPEED`       | 43 u/s            | 2,6875 filas/s (56,4 u/s)     |
   | Enemigo andando y entrando | `ENEMY_WALK_SPEED`  | 54 u/s            | 54 u/s (3,375 casillas/s)     |
   | Enemigo en una escalera    | `ENEMY_CLIMB_SPEED` | 27 u/s            | 1,6875 filas/s (35,4 u/s)     |
   | Ingrediente cayendo        | `FALL_SPEED`        | 113 u/s           | 7,0625 filas/s (148,3 u/s)    |

   En vertical se conserva el tiempo por fila del original (una fila del original son 8 píxeles), no las unidades por segundo: con filas de 21 unidades, subir un tramo o caer un piso dura lo mismo que en el original.

8. **Dificultad y ritmo de los enemigos.** `Simulation` recibe la dificultad en sus opciones (`difficulty`: `easy`, `normal` o `hard`; Normal si no se indica) y elige con `paceFor` su `EnemyPace` (Strategy, en `src/sim/difficulty.ts`): el factor por el que se multiplican las velocidades de los enemigos. Fácil y Difícil dan un factor fijo (`EASY_PACE`, 0,85; `HARD_PACE`, 1,25). Normal sigue la curva medida en el original (`PACE_STEPS`: 1, 1,03, 1,07 y 1,25), un escalón más cada `PACE_STEP_TICKS` (1305 ticks, 21,75 s) de tiempo de juego del tablero, sin pasar del último; desde el nivel `LATE_PACE_LEVEL` (4) el tablero empieza en el escalón `LATE_PACE_FIRST_STEP` (el tercero). El tiempo de juego lo cuenta `Simulation` (`#playTicks`): solo suma en `playing` y vuelve a cero al empezar el tablero y al volver a jugar tras perder una vida. En cada tick, `enemyGait(pace)` da el paso de los enemigos; `sim.pace` expone el factor del momento.
9. **Tablero asegurado.** Cada vez que el chef suelta un ingrediente, `IngredientField` prevé el final de las caídas: se hace una copia de sí mismo (`copy()`, patrón Prototype: `Ingredient.copyFor`, `copy()` en cada estado del ingrediente y `Plate.copy`) con colaboradores mudos (eventos que no se emiten, puntos que no se dan —el campo depende de `FieldRewards`, que `GameStats` cumple— y un `EnemyRoster` que no hace nada), la avanza sin chef hasta que nada se mueve y mira si todas las hamburguesas quedan completas. Si lo están, `isSecured` (en la simulación, `boardSecured`) se queda en verdadero hasta el tablero siguiente. Si entonces un enemigo alcanza al chef, como en el original no se pierde la vida: `Simulation` emite `chefHit` con las vidas intactas y devuelve `chefReprieved`, con lo que la partida pasa a `ReprievePhase`, un estado con el nombre de fase `dying` (la vista hace la animación de morir sin saber nada más). En ella, `PhaseHost.reprieveTick()` solo avanza las caídas (`IngredientField.advanceFalls`, con golpes, aplastamientos, montados y puntos) y a los enemigos montados; los demás se quedan quietos. En el tick en que se completa la última hamburguesa pasa a `levelClear` (el chef «revive»), sin esperar los 2 s de `dying`. Si las caídas se pararan sin completar el tablero (no debería pasar: la previsión es exacta), `forfeitLife()` quita la vida y sigue una muerte normal. La previsión es exacta porque solo las pisadas cambian el futuro de los ingredientes (los montados se cuentan al empezar la caída), y es monótona: una caída más solo añade aterrizajes.

10. **Orden de las pantallas.** Cada tablero se juega en la pantalla que da su número de nivel: `screenIndexFor(nivel, pantallas, tablerosPorPantalla)` (función pura en `src/sim/screenOrder.ts`) recorre la lista en orden y vuelve a la primera tras la última, y `boardsPerScreen(dificultad)` dice cuántos tableros seguidos dura cada pantalla: dos en Fácil (`EASY_BOARDS_PER_SCREEN`), para que quien empieza practique cada una, y uno en Normal y Difícil. El número de nivel sigue contando tableros completados (en Fácil, los niveles 1 y 2 son la primera pantalla). `startBoard()` elige la pantalla y, si cambia, rehace el sitio del chef, las entradas y los enemigos (`createEnemy` por cada aparición, así que la lista `enemies` solo cambia al cambiar de pantalla); el campo de ingredientes se rehace en cada tablero. Perder una vida no cambia de pantalla. `firstLevelOfScreen` da el primer nivel de una pantalla para una dificultad. Las pruebas están en `Simulation.screens.test.ts` y `screenOrder.test.ts`.

**Controles**:

| Acción | Tecla |
|--------|-------|
| Moverse / subir-bajar escaleras (en la escalera solo te mueves mientras pulsas arriba o abajo) | Flechas o `WASD` |
| Lanzar pimienta | `Espacio` |
| Adelantar el fin de nivel | `Enter` o `Espacio` |
| Pausar y reanudar | `Esc`, `P` o el botón de pausa del panel |
| Volver al menú tras *GAME OVER* | `Enter`, `Espacio`, clic o toque |

**Vidas y fin de partida**: 3 vidas. Tocar un enemigo no aturdido resta una vida: el chef cae (fase `dying`, 2 s), todos vuelven a su sitio y hay un nuevo *¡PREPARADO!* (1,5 s). Como en el original, los ingredientes quietos vuelven a estar sin pisar (`IngredientField.liftStomps`); los apilados siguen apilados y los que caían terminan su caída al volver a jugar. Con el tablero asegurado (punto 9 de la mecánica) no se pierde la vida: el chef cae mientras las caídas terminan el tablero y revive al completarse. Al llegar a 0 aparece *GAME OVER* con la puntuación y, si lo es, *¡NUEVO RÉCORD!*; confirmar vuelve al menú.

**Pendiente / ideas**: alimentos de bonus (helado, café, patatas), más enemigos, efectos de sonido y controles táctiles en partida.

### 8.6 Formato de nivel y registro de piezas

Un nivel es un documento JSON versionado (`src/sim/level/`). Se lee con `parseLevelJson` o `parseLevelDocument`, se escribe con `serializeLevel` (una cadena por fila, apta para `git diff`) y se carga con `loadLevel`:

```json
{
  "format": "xantar-level",
  "version": 1,
  "name": "Classic",
  "cols": 39,
  "rows": 30,
  "segments": 4,
  "layers": {
    "structure":   ["....", "+==+", "H..H", "+==+", ".__."],
    "ingredients": ["....", ".TT.", "....", ".BB.", "...."],
    "actors":      ["....", "....", "....", ".C..", "...."]
  }
}
```

(Ejemplo abreviado: cada capa tiene `rows` cadenas de `cols` caracteres.) `segments` es opcional (2, 3 o 4; 4 por defecto): fija el número de segmentos de cada ingrediente y el ancho en casillas de ingredientes y platos, para pantallas de minihamburguesas.

`entries` también es opcional: una lista de `{ "row": 23, "col": 38, "delayMs": 500 }` con el retraso de cada marcador de enemigo, contado desde que empieza la fase `playing` (se pasa a ticks al cargar, en `EnemySpawn.delayTicks`). Un marcador sin entrada tiene retraso 0. `serializeLevel` solo escribe el campo si el documento lo tiene.

Los ficheros de nivel de versiones anteriores pueden traer un campo `theme`: se ignora al leer y `serializeLevel` ya no lo escribe.

| Capa | Símbolo | Pieza |
|------|---------|-------|
| `structure` | `.` `=` `H` `+` `_` `-` | vacío, plataforma, escalera, cruce (plataforma con escalera), plato, pasarela de entrada |
| `ingredients` | `T` `L` `P` `B` `Q` `O` | pan superior, lechuga, carne, pan inferior, queso, tomate |
| `actors` | `C` `z` `o` `m` | inicio del chef, aparición de chorizo, cebolla y mazorca |

Reglas: una racha de casillas iguales de una pieza ancha (ingredientes y platos) se divide en unidades del tamaño `segments`; un segmento de ingrediente necesita casilla de plataforma debajo; los marcadores de enemigo son también los puntos de reaparición. Una **pasarela de entrada** (`-`) es una racha pegada, en su fila, al extremo de una plataforma: no es plataforma (`Terrain.hasWalkway`, fuera del grafo de navegación, el chef no la pisa) y solo la recorren los enemigos al entrar. Un marcador de enemigo sobre una pasarela es una entrada: el enemigo aparece en él y entra andando hasta `joinX`, el extremo de la plataforma respetando `EDGE_MARGIN`; un marcador sobre una pasarela suelta se rechaza al ensamblar. Los errores estructurales lanzan `LevelError` con capa, fila y columna. Además, `validateLevel` informa de incidencias de jugabilidad (`ingredient-unreachable`, `ingredient-no-plate`, `ladder-dangling`, `no-ingredients`, `walkway-detached`, `entry-without-enemy` como errores; `ladder-odd-span`, `ladder-at-floor-end`, `floor-headroom`, `plate-empty`, `platform-unreachable`, `spawn-unreachable` como avisos) y `loadLevel` rechaza por defecto los niveles con errores (`requirePlayable: false` los acepta, para el futuro editor).

Una casilla es un carácter del original, medio cocinero, y dos filas son un tramo de escalera, algo más alto que el chef: para que las escaleras midan tramos enteros, como en el original, los pisos unidos por una escalera van a un número par de filas; `ladder-odd-span` avisa de los tramos de escalera de un número impar de filas. Dos avisos más protegen a los personajes: `ladder-at-floor-end`, una escalera que toca un piso en la primera o la última casilla de su tramo (los personajes no se acercan al extremo de un piso a menos de `EDGE_MARGIN`, así que un enemigo nunca llega a esa escalera y se queda atascado; el piso debe seguir al menos una casilla más allá), y `floor-headroom`, algo (plataforma, pasarela o plato) en la fila justo encima de una casilla por la que se anda, que la cabeza atravesaría.

Cada símbolo lo define una `PieceDefinition` (id, símbolo, capa, ancho y qué aporta al nivel) del `PieceRegistry`. Las piezas no contienen nada gráfico.

**Pantallas del juego** (`src/levels/`, en el orden de `SCREEN_DOCUMENTS`). Todas usan la cuadrícula de la clásica: 39×30, campo de las columnas 4 a 34, carriles de hamburguesa en las columnas 7, 14, 21 y 28, escaleras entre carriles en 5, 12, 19, 26 y 33, pisos separados por un número par de filas y el chef en el centro del piso de abajo (fila 23). Las tres nuevas son de diseño propio: siguen la progresión del original sin calcar su disposición.

| Pantalla | Fichero | Idea | Enemigos (orden de entrada) |
|---|---|---|---|
| 1, clásica | `classic.level.json` | La primera pantalla del original. | mazorca, tres chorizos |
| 2, Pirámide | `pyramid.level.json` | Los pisos 5 y 9 solo cubren las hamburguesas centrales; el piso 13, ancho, es el «hombro». | mazorca, tres chorizos (por el hombro y por abajo) |
| 3, Mostrador | `counter.level.json` | Las hamburguesas centrales acaban en platos en la fila 17, cuatro filas por debajo del piso 13; el piso 19 pasa bajo ellos. | cebolla, chorizo, cebolla (por los lados del mostrador), chorizo, mazorca |
| 4, Torres | `towers.level.json` | Torres escalonadas de pisos cortos (filas 3–21), unidas por un puente en la 13; entre la mitad de arriba y la de abajo solo se pasa por las columnas 12 y 26. Hamburguesas dobles de seis ingredientes (pan, lechuga o tomate, carne, queso, carne y pan), con los platos en la fila 29. | dos chorizos, dos cebollas (a media altura), dos chorizos |

Desde la segunda pantalla aparecen el queso y el tomate en lugar de algunas lechugas, sin cambiar el número de ingredientes de ninguna hamburguesa: en la Pirámide, las dos centrales llevan queso; en el Mostrador, las dos centrales (las de los platos de la fila 17) llevan tomate y la de la derecha, queso; en las Torres, todas llevan queso entre las dos carnes y la segunda y la cuarta, tomate arriba en lugar de lechuga. La clásica sigue como la primera pantalla del original.

Cada pantalla tiene su prueba (`src/levels/*.level.test.ts`): sin incidencias, campo centrado, escaleras de cocineros enteros, ingredientes y platos, orden de entrada, que se completa soltando los ingredientes de abajo arriba y queda asegurada con la última caída, e ida y vuelta por texto. `screens.test.ts` comprueba el orden y las alineaciones de enemigos.

### 8.7 Pipeline visual: arte renderizado, SVG, nivel de escala y layout

El juego tiene un único aspecto. Los ingredientes y los personajes son **arte renderizado** (PNG generados con Blender); las piezas del laberinto, los platos, los efectos y los iconos del HUD son **SVG** coloreados con una paleta única. Ambos siguen la guía de estilo (`docs/STYLE_GUIDE.md`):

1. **Catálogo** (`src/view/art/graphics.ts`): lista cerrada de `GraphicId` (`platform.left`, `bunTop.mid`, `chef.hat`, `chorizo.bendBack2`, `fx.pepper`, `hud.life`…) con su tamaño lógico. Las piezas usan el id del registro de piezas como prefijo. Aquí viven también `INGREDIENT_HEIGHTS` (alto de cada segmento) e `INGREDIENT_HANGS` (cuánto más abajo se dibuja un ingrediente cuyo arte cuelga de su base: solo el queso, para que sus lágrimas caigan sobre lo que tiene debajo). El grosor visible de cada ingrediente al apilarse es una regla de la simulación (`INGREDIENT_THICKNESS` en `src/sim/rules.ts`), porque decide cuándo un ingrediente golpea a otro o llega a su plato.
2. **Fuentes** (`src/view/art/sources/`): exactamente una por gráfico, `<id>.png` o `<id>.svg`. `sources.ts` las importa con `import.meta.glob` (los SVG como texto con `?raw`, los PNG como URL con `?url`), así que viajan en el bundle. Los SVG no llevan colores literales: cada forma usa clases `f-<token>`, `s-<token>` o `c-<token>` de `PALETTE` (`palette.ts`). `src/view/art/art.test.ts` comprueba que cada gráfico tiene una sola fuente, que no sobra ninguna, que cada PNG mide su tamaño lógico × 4 y que cada SVG cumple la convención (`svgProblems`).
3. **Rasterizado** (`BootScene` + `ArtRasterizer`): al arrancar, cada gráfico se convierte en una textura con su id como clave y tamaño lógico × `RENDER_TIER`. Un PNG se decodifica y se dibuja reducido con suavizado alto; un SVG recibe la paleta (`applyPalette` inserta un `<style>`), se fija su tamaño (`withSize`) y se decodifica. Si falla, la textura es un damero magenta y la consola dice qué gráfico.
4. **Dibujo** (`ArtFactory`): crea imágenes con escala `1 / RENDER_TIER`, de modo que una textura de 64 px ocupa 16 unidades.
5. **Cámara y layout** (`followBoardCamera`, `computeLayout`): cada escena aplica a su cámara principal zoom `RENDER_TIER` y la centra en el centro del tablero; el tablero ocupa (0,0)–(858,630) en el mundo, el panel izquierdo queda en `x < 0` y el derecho en `x ≥ 858`. Al redimensionar, la cámara se recoloca y la escena recibe el nuevo ancho lógico.

`RENDER_TIER` vale **4**: el objetivo son pantallas Full HD o mayores. No se comprueba la resolución; en pantallas menores el juego se ve reducido. Cambiarlo en `src/config.ts` adapta texturas, cámara y textos (los PNG están a 4×, así que a menos escala se reducen al cargar).

**Arte renderizado con Blender** (`tools/blender/`). Herramienta de autor, no dependencia del juego: los PNG generados se versionan y el build no necesita Blender. Se usa Blender 5.2 LTS (la versión oficial portable de blender.org basta; con una GPU NVIDIA, Cycles usa OptiX):

```bash
# Ingredientes (unos 2 minutos con vistas previas grandes; --no-hero las omite y tarda medio)
blender -b --factory-startup --python tools/blender/ingredients.py -- [--only cheese] [--samples 384] [--no-hero]
# Personajes (menos de un minuto)
blender -b --factory-startup --python tools/blender/characters.py -- [--only chorizo|onion|corn|chef] [--samples 256]
# Escalera y largueros de los cruces (unos segundos)
blender -b --factory-startup --python tools/blender/maze.py -- [--samples 256]
```

- `common.py` reúne la escena de estudio (tres soles, entorno, Cycles, transformación *Khronos PBR Neutral*), los ayudantes de nodos de material y el posprocesado (reducción de 8× a 4× en luz lineal con alfa premultiplicado).
- `ingredients.py` modela cada ingrediente sobre un contorno de estadio de 88 unidades de ancho (cuatro casillas de 22, `TILE` en `common.py`, que debe coincidir con `CELL_UNITS`), con los extremos redondeados dentro del primer y el último tramo y texturas y patrones que se repiten una vez por casilla para que el tramo central encaje consigo mismo, renderiza los cuatro tramos de una vez y los corta en `left`, `mid` y `right`, fundiendo unos píxeles en cada junta. Escribe `tmp/blender/metrics.json`: de ahí salen los grosores de `INGREDIENT_THICKNESS` (`src/sim/rules.ts`) si cambia la forma de un ingrediente. El queso y el tomate no son un contorno barrido: el queso es una loncha que cae en lágrimas por el borde y se renderiza sin el suelo que recoge la sombra, porque ese plano taparía lo que cuelga por debajo de la base (su `low` en `metrics.json` da `INGREDIENT_HANGS`); el tomate son cuatro rodajas torneadas, una por casilla.
- `characters.py` modela cada parte de los personajes en coordenadas del rig y la renderiza sola con el encuadre de su rectángulo; esos rectángulos deben coincidir con `src/view/rigs/rigs.ts` y con el catálogo. También genera los fotogramas del cuerpo de los enemigos que bailan cambiando de forma: los cinco de la doblez del chorizo (`dance_frames`) y los seis de media vuelta de la cebolla (`turn_frames`: la rodaja girada 0°, 30°… 150° alrededor del eje horizontal); la mazorca no tiene. Cada entrada de `ENEMIES` da el color de las piernas, el recuadro y el constructor del cuerpo y de los ojos, los fotogramas si los hay y sus partes extra (la punta atada del chorizo; las hojas de delante y de detrás y el pelo de la mazorca). `add_mouth` pone la boca sonriente (interior oscuro, una fila de dientes continua y la lengua) sobre cualquier cuerpo vertical dado por su eje y su radio, dentro de la imagen del cuerpo; en la mazorca, `in_mouth` quita los granos que caerían en ella.
- `maze.py` modela la escalera de madera pintada (dos largueros y peldaños redondos) y renderiza una fila de 22×21 (`ladder`), con cuatro peldaños por fila y la veta de la madera repetida una vez por fila para que se pueda apilar sin costuras, y los largueros solos de 22×8 que se dibujan sobre cada cruce (`ladder.rails`). El color son dos listas al principio del guion, `RAIL_PAINT` (largueros) y `RUNG_PAINT` (peldaños), del fondo de la veta a lo más claro; por qué es verde azulado está en la guía de estilo, 2.4. `ROW` debe coincidir con `ROW_UNITS`, y `TILE` de `common.py`, con `CELL_UNITS`.
- `common.py` también encuadra la cámara ortográfica sobre un rectángulo en coordenadas del tablero (`frame_camera`, `render_framed`), que comparten `characters.py` y `maze.py`.
- Las vistas previas (render grande, tira montada, cada pieza) quedan en `tmp/blender/` (ignorado por git). El ruido de muestreo hace que cada ejecución cambie un poco los PNG: regenera solo lo que toques (`--only`) y revisa el resultado en la lámina de arte antes de versionarlo.

**Cambiar el ancho de la casilla.** El juego no depende de él, pero el arte sí. Hay que tocar, en este orden:

1. `CELL_UNITS` (`src/sim/rules.ts`) y `TILE` (`tools/blender/common.py`), con el mismo valor.
2. Las piezas en SVG de una casilla (`platform.*`, `plate.*`, `crossing`, `walkway`) y `board.backdrop`, que repiten el ancho en su `viewBox`.
3. En `maze.py`, la separación y el ancho de los largueros (`RAIL_X`, `RAIL_WIDTH`), y en `ingredients.py`, el tomate (`TOMATO_RADIUS`, `TOMATO_TILT` y lo que entran las rodajas de los extremos); lo demás se adapta solo. En `characters.py`, las anchuras de cada parte y su rectángulo, que debe coincidir con `rigs.ts` y con el catálogo.
4. Volver a generar los tres grupos de arte y pasar las pruebas: avisan de los tamaños que no cuadren.
5. Las medidas de `computeLayout.test.ts` y las coordenadas de los toques de `tools/smoke/scenarios.ts`, y mirar cómo quedan los paneles en 16:9 y los controles táctiles en un móvil.

**Personajes por partes** (`src/view/rigs/`): el chef y cada enemigo son un `CharacterRig` (un `Container` con una imagen por parte) descrito como datos en `rigs.ts` (`RigDefinition`: por cada parte, nombre, gráfico, posición respecto al anclaje del personaje (`characterY`, 14 unidades por encima de la línea de su plataforma), punto de giro y, opcionalmente, `frames`: gráficos del mismo tamaño entre los que la parte puede alternar; y la `scale` del personaje). Las partes se dibujan para un personaje de unas 38 unidades con los pies en `FEET_Y` (10), y `rigPlacement` escala el rig alrededor de los pies para que mida 32 de alto, dos caracteres del original. El ancho no se retoca en el juego: `characters.py` modela las partes ya anchas, en proporción a la casilla (`rigSizes.test.ts` comprueba el alto y el ancho con los píxeles opacos). `chefAnimation` y `enemyAnimation` deciden, como funciones puras del snapshot, en qué estado está cada personaje; `RigAnimator` cambia de estado (patrón State: `AnimationState` en `states.ts`) parando los tweens, volviendo a la postura base y arrancando los del nuevo. `RigMotion.cycle` recorre los fotogramas de una parte de ida y vuelta; así se dobla el chorizo al andar (`enemyStates` tiene una tabla por tipo), con los ojos desplazándose a la vez y su punta atada inclinándose un poco por detrás (`swing` acepta un retraso, `delay`, que desfasa una parte de las demás). La mazorca no tiene fotogramas: baila el hula solo con `swing`, inclinando el cuerpo alrededor de su base mientras los ojos y el pelo siguen lo alto del cuerpo y la falda de hojas y el pelo se inclinan a la contra con retraso. `RigMotion.loop` los recorre siempre hacia delante y a ritmo constante, volviendo al primero tras el último: así gira la rodaja de la cebolla, media vuelta por zancada (dos pasos) al andar y a la mitad de ritmo al trepar, y sus ojos (un `FrameFollower` con una postura por fotograma) bajan y suben con el borde de arriba sin desfasarse nunca del giro. Los tweens solo tocan partes y nunca la posición del personaje, que sigue saliendo de la interpolación de la simulación.

**Caída y apilado** (`IngredientView`): la simulación da la altura de la base de cada ingrediente, también en el plato, donde `Plate.heightBelow` suma los grosores de los que tiene debajo; la vista solo la dibuja interpolada (1 unidad más baja en el plato, cuya superficie está más baja que la de una plataforma). Al tocar un piso (`ingredientLanded` sin plato), `touchDown` hunde el cuerpo 8 unidades y lo devuelve en 60 ms, como el original; en el plato no se hunde porque el rebote ya lo da la simulación. La pose de cada segmento la calcula `segmentPoses` (`src/objects/segmentPoses.ts`, función pura con pruebas): baja 2 unidades por escalón de `sink` y gira cada segmento para que sus bordes coincidan con los de sus vecinos, así que el ingrediente a medio pisar es una pendiente continua; los segmentos girados se dibujan media unidad más anchos por lado para tapar las juntas. Mientras el ingrediente rebota, y durante 230 ms tras `touchDown`, se arquea: sus dos extremos bajan 2 unidades (solo con tres o más segmentos). `GameScene` dibuja cada ingrediente del plato por encima de los de debajo (profundidad por `stackSlot`).

**Rendimiento y post-procesado**: la referencia es una gráfica integrada modesta (AMD Radeon de un Ryzen «Renoir»); cualquier efecto debe mantener 60 fps en ella. Por eso la luz y las sombras van horneadas en el arte (renderizado o SVG) y no se usa ningún filtro de Phaser. Los filtros por objeto (brillo o sombra en cada ingrediente o personaje) se descartaron: con unas 20 pasadas extra por fotograma el juego dejaba de ser fluido en el equipo de referencia. Con la escala 4 el lienzo interno ronda 3400×1920; en móviles hay que comprobar que se mantiene fluido.

**Efectos** (`EventEffects`): adornos de vida corta (nube de pimienta, destello al pisar un segmento, aplastamiento de enemigo, también de cada enemigo montado al soltarlo, chispas al completar una hamburguesa) que se destruyen solos y que `GameScene` limpia en `boardStarted`.

### 8.8 Flujo del juego, fases de partida, idioma y ajustes

El juego tiene **dos máquinas de estados** separadas a propósito:

1. **Fases de partida** (reglas, en la simulación, deterministas). `Simulation` delega cada tick en un objeto `GamePhase` (patrón State, `src/sim/phases/`) y emite `phaseChanged { from, to }` al cambiar:

   ```
   new ──► ready ──► playing ──contacto──► dying ──vidas > 0──► ready
                       │                     └──vidas = 0──► gameOver ──newGame()──► ready
                       ├──contacto con el tablero asegurado──► dying (ReprievePhase) ──todo apilado──┐
                       └──todo apilado──► levelClear ◄───────────────────────────────────────────────┘
                                          └──180 ticks o confirm──► ready (tablero nuevo)
   ```

   `ready` dura 90 ticks (1,5 s), `dying` 120 (2 s) y `levelClear` 180 (3 s); las duraciones están en `rules.ts` (`READY_TICKS`, `DYING_TICKS`, `LEVEL_CLEAR_TICKS`). Solo `playing` mueve el mundo. La acción `confirm` de `SimInput` adelanta el fin de nivel. Las fases hablan con la simulación a través de la interfaz `PhaseHost`, así que no conocen sus entidades y se prueban con un doble.

2. **Flujo de la aplicación** (vista). Escenas `BootScene` → `TitleScene` → `MenuScene` → `GameScene` + `HudScene`, y la **pausa**, que no es una fase porque no cambia ninguna regla: la simulación simplemente deja de recibir ticks.
   - `GameScene` publica el estado en un `GameSession` (`src/view/session/`, patrón Observer y mediador) y ejecuta sus órdenes (`pause`, `resume`, `quit`). `HudScene` solo escucha a la sesión: dibuja los paneles, los mensajes de `ready` y `levelClear`, la pantalla de fin de partida y el menú de pausa. Ninguna escena conoce a la otra.
   - Pausar llama a `this.scene.pause()` en `GameScene` (se congelan su `update` y sus tweens) y al reanudar `stepper.reset()` descarta el tiempo acumulado. La acción de pausa (Esc, P o Start del mando) la atiende solo `HudScene`. Perder el foco de la ventana, ocultar la pestaña, salir de la pantalla completa, o desconectar el mando también pausan (`GameScene` recibe estas *interrupciones* inyectadas).
   - Volver al menú detiene `HudScene` y arranca `MenuScene`; nunca se recarga la página. La puntuación se envía a los ajustes al acabar la partida y al salir.
   - Los menús usan `MenuList` (`src/view/ui/`), que lee acciones (ver 8.9): arriba y abajo para moverse, confirmar para elegir, izquierda y derecha para cambiar un valor, volver para volver, y clic o toque sobre cada opción. Elegir una opción con valor (clic, toque o confirmar) llama a su `cycle()` si lo tiene y, si no, a `change(1)`: los volúmenes usan `cycle` con `nextVolume` (de 10 vuelve a 0, para poder bajarlos con el dedo), mientras que la derecha se queda en 10. La escena llama a `menu.update()` en cada fotograma. Los sonidos del menú llegan como `UiSounds`.
   - El menú principal termina con **Salir** cuando la plataforma tiene `quit` (ver 8.4): en la aplicación de escritorio cierra la aplicación por IPC; en el navegador vuelve a la página del mismo sitio que abrió el juego (la portada de la web personal) y no aparece si el juego se abrió directamente. Esc en el menú principal solo selecciona Salir, para no salir por accidente.

**Idioma** (`src/i18n/`): todos los textos visibles salen de los catálogos `catalogs/es.ts` (el de referencia) y `catalogs/en.ts` (declarado como `Catalog`, de modo que si le falta, le sobra o cambia de forma alguna clave, falla `npm run typecheck`). Un texto es una cadena o una función `(parámetros, format) => string`; `format.number` y `format.plural` usan `Intl.NumberFormat` e `Intl.PluralRules` del idioma. `Localization` guarda el idioma activo y avisa a sus suscriptores al cambiarlo; `main.ts` mantiene el atributo `lang` del documento. El idioma inicial sale de `detectLanguage(navigator.languages)`: español si la primera preferencia es cualquier español, si no inglés.

**Ajustes** (`src/settings/`): `Settings` guarda idioma, mejor puntuación, volúmenes de música y efectos (0–10), silencio, teclas asignadas y dificultad (`difficulty`: `easy`, `normal` o `hard`; Normal por defecto, con `isDifficulty` del núcleo para validarla) en un único registro versionado (`{ "version": 1, ... }`) bajo la clave `xantar.settings` de `localStorage`, que también funciona en Electron. `parseSettings` lo lee campo a campo: un campo no válido toma su valor por defecto sin perder los demás, y un registro roto o de otra versión se ignora entero. Las teclas se validan como conjunto (`validateBindings`): si algo no cuadra, todas vuelven a las de por defecto. Los campos añadidos después de escribir un registro simplemente toman su valor por defecto, y los que ya no se usan (como el tema de versiones anteriores) se ignoran, así que no hace falta cambiar de versión para añadir o quitar uno. `Settings` avisa a sus suscriptores en cada cambio (el teclado y el audio se actualizan así). La dificultad no se escucha: `GameScene` la lee al crear la `Simulation` de cada partida, así que el cambio vale desde la partida siguiente (las opciones solo se abren desde el menú principal). En la página de opciones es la primera entrada: izquierda y derecha recorren Fácil, Normal y Difícil en círculo. Si el almacenamiento está bloqueado, el juego funciona sin recordar nada.

### 8.10 Audio: buses, efectos sintetizados y eventos

El audio pasa por el gestor de sonido de Phaser (Web Audio) envuelto en **`GameAudio`** (`src/view/audio/`), que es lo único que conocen las escenas:

- **Buses**: Phaser solo tiene un volumen maestro, así que los canales de **música** y **efectos** son lógicos: cada sonido se crea con la ganancia de su bus (`busGain`, curva `(nivel/10)²`) y, al cambiar un volumen, `GameAudio.apply` actualiza también los sonidos que ya suenan. El **silencio** usa el `mute` de Phaser y no toca los volúmenes. Los niveles salen de los ajustes (`musicVolume`, `sfxVolume`, `muted`) y `main.ts` los aplica en cada cambio. La acción `mute` (M) alterna el silencio en cualquier pantalla.
- **Música**: `BootScene` la carga con `this.load.audio(TITLE_MUSIC, 'music/tap-back.mp3')`; `TitleScene` llama a `playMusic` dentro del primer gesto (Phaser la retiene hasta que el contexto de audio se desbloquea) y Jugar la para.
- **Efectos sintetizados** (`synth/`, puro y con pruebas): cada efecto es una receta de datos (`SfxRecipe`: tonos con onda, barrido de frecuencia, envolvente y vibrato) que `renderRecipe` convierte en muestras deterministas (el ruido usa un generador con semilla, no `Math.random`). `BootScene` las renderiza a la frecuencia del contexto (unos 30 ms en total), crea un `AudioBuffer` por efecto y lo registra en `game.cache.audio`; desde ahí son sonidos normales de Phaser. No hay ficheros de efectos ni licencias que gestionar. Sin Web Audio no hay efectos y el juego sigue.
- **Eventos → efectos**: `EventSounds` recibe los eventos de cada fotograma en `GameScene`, junto a `EventEffects`, y `eventCue` (una tabla por tipo de evento) dice qué efecto suena. `CueThrottle` descarta la repetición del mismo efecto dentro de un intervalo mínimo (pisadas, aterrizajes), para que una cascada no se amontone. Los menús suenan a través de `UiSounds`.
- **Foco**: `pauseOnBlur` de Phaser (activo por defecto) pausa todo el sonido al perder el foco o al ocultar la pestaña, y lo reanuda al volver. Mientras el audio está bloqueado (antes del primer gesto) no se encolan efectos.

### 8.9 Entrada: acciones, teclado, mando y táctil

Ninguna escena lee teclas. Todo pasa por **acciones** (`src/input/actions.ts`): `up`, `down`, `left`, `right`, `pepper`, `confirm`, `back`, `pause` y `mute`.

```
 KeyboardSource ─┐
 GamepadSource  ─┼─► ActionInput.update() (PRE_STEP de Phaser, una vez por fotograma)
 TouchPad       ─┘        │ isDown / justPressed / repeated
                          ├─► GameScene → toSimInput() → Simulation.step
                          ├─► HudScene (pausa, fin de partida, menú de pausa)
                          └─► MenuList, ControlsPage, TitleScene
```

- **Fuentes** (`InputSource`, patrón Strategy): cada una devuelve en `poll()` las acciones mantenidas y las **pulsadas desde la lectura anterior** (así no se pierde una pulsación que empieza y acaba entre dos fotogramas, ni dos pulsaciones seguidas de la misma tecla). `pollAll` las combina: una acción está activa si cualquier dispositivo la activa.
- **`ActionState`** (puro, con pruebas) calcula por fotograma `isDown`, `justPressed` y `repeated` (la pulsación y luego, mantenida, cada 120 ms tras 400 ms: para moverse por los menús). **`ActionInput`** (vista) es el único objeto que leen las escenas; `main.ts` lo crea y lo actualiza en `Phaser.Core.Events.PRE_STEP`, antes de los `update` de las escenas. Así todas ven el mismo estado y una escena en pausa no deja teclas "pegadas".
- **Partida**: `GameScene` acumula `pepper` y `confirm` como pendientes hasta el siguiente tick (un fotograma puede no ejecutar ninguno) y `toSimInput` compone el `SimInput`. La simulación no cambia: sigue recibiendo direcciones, pimienta y confirmar.
- **Teclado** (`KeyboardSource`): escucha `keydown`/`keyup` en `window` con `KeyboardEvent.code` (la tecla física, independiente de la distribución) y las traduce con las **asignaciones** vigentes (`src/input/bindings.ts`): de una a dos teclas por acción reasignable (`up`, `down`, `left`, `right`, `pepper`, `pause`, `mute`), nunca compartidas. Fijas: Esc → `back` y `pause`; Enter → `confirm`; las teclas de la pimienta → también `confirm`. Reservadas (no asignables): Esc, Enter, Intro del teclado numérico y F11. Solo llama a `preventDefault` en las teclas que entiende y suelta todo al perder el foco o al ocultarse la página. Ignora las combinaciones con Ctrl, Alt o Meta (atajos del navegador).
- **Página Controles** (`ControlsPage`, en Opciones): filas por acción con dos huecos; confirmar captura la siguiente tecla (`KeyboardSource.capture`), Esc cancela y Retroceso vacía el hueco. `assign` intercambia la tecla si ya era de otra acción, de modo que ninguna se queda sin tecla y los menús siempre se pueden manejar. Las etiquetas salen de `keyLabel`: el carácter de la distribución del jugador (`navigator.keyboard.getLayoutMap()`, en Chrome, Edge y Electron) o el de una distribución US; las teclas con nombre (Espacio, Mayús…) salen de los catálogos (`key.*`).
- **Mando** (`GamepadSource`): sondea `navigator.getGamepads()` en cada fotograma y lee cada mando conectado con su **trazado** (`PadLayout`, patrón Strategy, en `src/input/padLayouts.ts`: puro y con pruebas), que dice qué acciones mantiene. Avisa de la desconexión de un mando en uso y `GameScene` pausa. Los navegadores solo muestran el mando tras pulsar un botón con la página delante, y solo en contextos seguros (`https`, `localhost` o la aplicación de escritorio). Hay dos trazados, ambos fijos:
  - **`StandardPadLayout`**, para los mandos que el navegador conoce (mapeo `standard`): cruceta o stick izquierdo (zona muerta 0,5) → direcciones; A → `pepper` y `confirm`; X → `pepper`; B → `back`; Start → `pause`.
  - **`RawPadLayout`**, para los demás, como la mayoría de las palancas arcade, que llegan con botones y ejes numerados sin decir qué son: botones 0–7 → `pepper` y `confirm`; 8 (Select) → `back`; 9 (Start) → `pause`; el resto, nada. Las direcciones salen del primer stick (ejes 0 y 1) y de la cruceta, que en Linux son los dos últimos ejes (mandos de cuatro a nueve) y en Chromium para Windows y macOS solo el eje 9, con ocho posiciones de −1 a 1. Si esos ejes dan un valor que una cruceta no puede dar, son de un stick o de un gatillo y dejan de leerse en ese mando: un gatillo suelto descansa en −1 y dejaría al chef subiendo solo. Como lo recuerda, cada mando tiene su propio trazado.
- **Táctil**: `InputModality` detecta el primer toque (`pointerdown` con `pointerType === 'touch'`); desde entonces `HudScene` muestra `TouchControls`: cruceta (`hud.dpad`) abajo en el panel izquierdo y botón de pimienta (`hud.pepperButton`, que también confirma) abajo en el derecho, de hasta 160 unidades según el ancho del panel. La zona que responde al dedo no encoge con ellos: es siempre la del control más grande (`REACH`), para que en un panel estrecho se dibujen más pequeños pero se acierten igual. Cada dedo se sigue por separado (Phaser con `input.activePointers: 3`) y se escribe en el `TouchPad` compartido; `dpadDirection` (pura) elige la dirección por el eje dominante con una zona muerta central, y deslizar el dedo cambia de dirección.
- **Siempre en horizontal** (`ForcedLandscape`, `src/view/platform/`): con una pantalla táctil en vertical (media query `(orientation: portrait) and (pointer: coarse)`), el contenedor `#game` de `index.html` se gira un cuarto de vuelta en sentido horario (`translateX(anchoWindow) rotate(90deg)`) y toma el tamaño de la ventana intercambiado, así que el juego se ve y se juega en horizontal aunque el teléfono tenga la rotación bloqueada; no hay aviso ni pausa al girar. Phaser mide con `getBoundingClientRect`, que ve la caja girada desde fuera, así que `ForcedLandscape.attach` sustituye, solo mientras está girado, cuatro pasos de sus gestores de escala y entrada (patrón Adapter): el tamaño del padre, los límites y el centrado del lienzo (medidos en el marco girado) y la transformación del puntero (`toTurnedFrame`, pura y con pruebas). `main.ts` llama a `apply()` al cambiar el tamaño de la ventana y calcula el layout con `viewport()`. En Android, al entrar en pantalla completa también se pide `screen.orientation.lock('landscape')`; si el sistema gira de verdad, el juego deja de girarse solo. La prueba de humo `portrait` lo cubre (arranque en vertical, menú y partida táctiles, y paso a horizontal).

---

## 9. Recetas para tareas comunes

### 9.1 Añadir una nueva escena

1. Crea `src/scenes/MiEscena.ts`:

   ```ts
   import Phaser from 'phaser';

   export default class MiEscena extends Phaser.Scene {
     constructor() {
       super({ key: 'MiEscena' });
     }

     create(): void {
       this.add.text(100, 100, 'Hola', { color: '#ffffff' });
     }
   }
   ```

2. Impórtala y regístrala en `src/main.ts`:

   ```ts
   import MiEscena from './scenes/MiEscena';
   // ...
   scene: [/* ... */, new MiEscena(/* dependencias */)]
   ```

3. Navega a ella con `this.scene.start('MiEscena')`.

### 9.2 Añadir un asset

1. Coloca el fichero en `public/` (por ejemplo `public/assets/nave.png`).
2. Cárgalo en `preload()` y úsalo en `create()`:

   ```ts
   preload(): void {
     this.load.image('nave', 'assets/nave.png');
   }

   create(): void {
     this.add.image(400, 300, 'nave');
   }
   ```

3. Recuerda que la ruta es relativa a la raíz y que `loader.imageLoadType: 'HTMLImageElement'` es lo que permite que funcione en Electron.

Para gráficos del juego (piezas, ingredientes, personajes, efectos, iconos del HUD) no se usan imágenes de `public/` sino las fuentes del catálogo de arte: ver 9.8.

### 9.3 Comunicar renderer ↔ main (IPC)

Si en el futuro necesitas guardar datos en disco, mostrar diálogos nativos, etc.:

1. Añade el nombre del canal a `CHANNELS` (`electron/channels.ts`).
2. En `electron/main.ts`, atiéndelo **validando el emisor y los argumentos**: la página se trata como no fiable.

   ```ts
   ipcMain.handle(CHANNELS.saveGame, async (event, data: unknown) => {
     if (!senderWindow(event.sender, site) || typeof data !== 'string') return { ok: false };
     // aquí escribirías en disco
     return { ok: true };
   });
   ```

3. En `electron/preload.ts`, expón solo una función con argumentos concretos (nunca `ipcRenderer` entero):

   ```ts
   saveGame: (data: string) => ipcRenderer.invoke(CHANNELS.saveGame, data)
   ```

4. En el juego, amplía la interfaz `Platform` (`src/view/platform/Platform.ts`) con la operación y dale una implementación en `DesktopPlatform` y otra (o `null`) en `WebPlatform`, con su prueba en `Platform.test.ts`.

### 9.4 Publicar en web (GitHub Pages)

La versión web se publica en la web personal del autor, en https://madialeva.com/js/xantar/. La web vive en dos repositorios más:

- **`madialeva/web`**, las fuentes de la web (privado). Es un proyecto Astro: el build de Xantar va en `public/js/xantar/`, y Astro lo copia tal cual a `/js/xantar/`. Su CI (GitHub Actions) verifica cada push y publica cuando se lanza a mano.
- **`madialeva/madialeva.github.io`**, el sitio publicado (público). Solo contiene el resultado compilado, lo genera la publicación de la web y GitHub Pages lo sirve desde la raíz de su rama `main`. No se edita a mano.

Como `vite.config.ts` usa `base: './'`, las rutas son relativas y el build funciona en la subruta `js/xantar/` sin configuración.

1. Clona las fuentes de la web junto a Xantar (`../web`). Si están en otro sitio, indícalas con `XANTAR_WEB_DIR`.
2. Ejecuta `npm run publish:site`. El script (`scripts/publish-site.mjs`):
   1. Comprueba que `XANTAR_WEB_DIR` son las fuentes de la web (tienen `deploy.sh` y `astro.config.mjs`) antes de tocar nada.
   2. Compila (`npm run build`). Si falla, no cambia la web.
   3. Sustituye entero `public/js/xantar/` de la web por `dist/`, sin dejar bundles de builds anteriores.
   4. Pasa la batería de calidad de la web (`npm run check`). Si falla, avisa de que no se ha validado nada y explica cómo deshacer la copia.
3. Revisa en local desde la web: `npm run build && npm run preview` → entrar → Juegos → Xantar → partida → Salir vuelve a la página del portal desde la que se abrió.
4. Haz commit de `public/js/xantar/` en `../web` y súbelo. Su CI lo verifica: lint, tipos, tests, build y pruebas en navegador.
5. Publica lanzando el workflow de la web sobre `main`, con «Run workflow» en GitHub o con `gh workflow run ci.yml --repo madialeva/web --ref main`. La propia ejecución:
   - vuelve a verificar el commit;
   - publica en `madialeva.github.io` exactamente lo verificado;
   - comprueba que producción sirve la versión nueva.

   Síguela con `gh run watch --repo madialeva/web`.

El script no hace commit, ni push, ni publica. Si el CI de la web no estuviera disponible, la web tiene una publicación de emergencia local (`./deploy.sh`), documentada en su README.

---

### 9.5 Añadir o cambiar una regla de juego

1. La regla va en el núcleo (`src/sim/`), nunca en la escena. Localiza el objeto que la posee (`Chef`, `Enemy`, `Ingredient`, `IngredientField`, `Plate` o `Simulation`) y modifica su comportamiento.
2. Si necesita un número, añádelo a `src/sim/rules.ts` en tiles y ticks (no en píxeles ni milisegundos).
3. Si el cambio es observable por la vista, emite un `SimEvent` (`src/sim/events.ts`) con los datos necesarios y trátalo en `GameScene.#handleEvents`.
4. Escribe la prueba junto al código (`*.test.ts`) con un nivel mínimo hecho con cuadrículas de texto (`levelFromGrid`, `tinyGrid` en `src/sim/testing/grids.ts`) y un `Rng` falso (`StubRng`) si interviene el azar. `npm run test:watch` ayuda a iterar.
5. Comprueba que se mantiene el determinismo (`Simulation.determinism.test.ts`) y ejecuta `npm run lint && npm run typecheck && npm run test`.

### 9.6 Añadir una pieza al registro

1. Define una `PieceDefinition` (`src/sim/level/pieces/`): `id`, `symbol` (un carácter, único en su capa), `layer`, `width` (un número, o `'unit'` para el tamaño de unidad del nivel) y `contribute(placement, builder)`, que llama a los métodos del `LevelBuilder` (`addPlatform`, `addLadder`, `addPlate`, `addIngredient`, `setChefStart`, `addEnemySpawn`).
2. Regístrala: en `defaultPieces.ts` si forma parte de la versión actual del formato, o con `registry.register(...)` para pruebas y extensiones. Añadir piezas no cambia la versión del formato; cambiar el significado de un símbolo existente sí.
3. Si la pieza necesita una regla nueva, impleméntala en el núcleo (receta 9.5) y, si procede, una regla de validación (`src/sim/level/validation/rules.ts`).
4. Prueba con una cuadrícula pequeña (`levelFromGrid` en `src/sim/testing/grids.ts`) y comprueba el registro (`PieceRegistry.test.ts`).

### 9.7 Crear un nivel a mano y validarlo

1. Copia uno de los niveles de `src/levels/` y edita las tres capas (todas con `rows` filas de `cols` caracteres). Usa `+` donde una escalera toca una plataforma, `H` entre los cruces, y grupos de `segments` casillas iguales para ingredientes y platos. Separa los pisos unidos por escaleras un número par de filas (dos filas son un cocinero) y deja al menos una casilla libre a cada lado de las escaleras que separan dos ingredientes. Para que un enemigo entre desde el borde, pon una pasarela `-` desde el borde hasta el extremo de un piso, su marcador en la casilla exterior y su retraso en `entries`.
2. Escribe una prueba (o un script) que lo cargue: `loadLevel(parseLevelJson(texto))` lanza `LevelError` si es estructuralmente incorrecto o `UnplayableLevelError` (con `issues`) si no se puede jugar; `validateLevel(loadLevel(doc, { requirePlayable: false }))` devuelve todas las incidencias, avisos incluidos.
3. Para que sea una pantalla del juego, añade su documento a `SCREEN_DOCUMENTS` (`src/levels/screens.ts`) en el lugar que le toque y una prueba como las de las otras pantallas (`src/levels/*.level.test.ts`, con los ayudantes de `src/sim/testing/screens.ts` y `dropFromBelow` de `src/sim/testing/drops.ts`, que suelta los ingredientes de abajo arriba hasta completar el tablero). En el servidor de desarrollo, `?screen=N` empieza la partida en la pantalla N (ver 9.11).

---

### 9.8 Añadir un gráfico

1. Añade su id y su tamaño lógico al catálogo `GRAPHICS` de `src/view/art/graphics.ts` (las piezas llevan como prefijo el id del registro de piezas: `platform.left`, `plate.mid`…).
2. Crea **una** fuente en `src/view/art/sources/`:
   - **Vectorial** (laberinto, platos, efectos, HUD): `<id>.svg` siguiendo `docs/STYLE_GUIDE.md`, con `viewBox`, `width` y `height` iguales al tamaño del catálogo y colores solo con clases `f-`/`s-`/`c-` de la paleta.
   - **Renderizada** (ingredientes, personajes): `<id>.png` a 4× el tamaño del catálogo, generada por un script de `tools/blender/` (ver 8.7). Añade el modelo y su rectángulo al script en lugar de pintar el PNG a mano.
3. Ejecuta `npx vitest run src/view/art`: la prueba de arte dice si falta o sobra una fuente, si un PNG no mide lo que debe o qué fichero y qué atributo de un SVG no cumplen la convención.
4. Úsalo desde la vista con `art.image('<id>', x, y)` (`ArtFactory`): `BootScene` ya lo rasteriza.

### 9.9 Añadir un fotograma de baile o de giro

1. Añade los ids de los fotogramas al catálogo con el mismo tamaño que el cuerpo (para un baile, `<enemigo>.<baile>Back2`, `Back1`, `Front1`, `Front2`; para un giro, `<enemigo>.turn1`…) y genéralos en `tools/blender/characters.py` (`dance_frames` o `turn_frames`, en la entrada `frames` del enemigo).
2. Lista los fotogramas en orden en `frames` de la parte del rig (`src/view/rigs/rigs.ts`): un baile con el cuerpo en el centro; un giro empezando por el cuerpo, que es su postura base.
3. En el estado de andar de ese enemigo (`enemyStates`, `src/view/rigs/states.ts`), un baile llama a `motion.cycle('body', STEP_MS)` y desplaza los ojos con un `swing` del mismo periodo (las partes que deben ir por detrás, con un `delay`); un giro llama a `motion.loop('body', ms, seguidores)`, con una postura de los ojos por fotograma para que nunca se desfasen. `rigs.test.ts` comprueba que los fotogramas existen y tienen el tamaño del cuerpo.

### 9.10 Añadir o animar una parte de un personaje

1. Para una parte nueva: añade su gráfico (9.8), modélala en `tools/blender/characters.py` con el mismo rectángulo que tendrá en el rig, y añade una entrada en el rig correspondiente de `src/view/rigs/rigs.ts` con su posición respecto al anclaje del personaje (las posiciones son las del personaje sin escalar) y su punto de giro (`originX`/`originY`; por ejemplo, el hombro para un brazo). El orden de la lista es el orden de dibujo.
2. Para animarla, edita el estado en `src/view/rigs/states.ts`: `motion.swing(parte, desde, hasta, ms)` la mueve de ida y vuelta, `motion.once(...)` una sola vez y `motion.hold(...)` la deja en una postura. Los desplazamientos son relativos a la postura base (`dx`, `dy`, `angle`, `scaleX`, `scaleY`).
3. Un estado nuevo se añade al tipo (`ChefAnimation` o `EnemyAnimation`), a la función que lo elige (`chooseAnimation.ts`, con su prueba) y a la tabla de estados.

### 9.11 Verificar visualmente un cambio

1. **Prueba de humo**: `npm run smoke` compila la web y Electron y abre `dist/` en Electron (bajo `file://` y con el preload real de la aplicación, como la app de escritorio). En lugar de cerrar, registra las peticiones de salida (`app:quit`). Por defecto ejecuta el escenario `review`: el juego a 1920×1080, 1024×768 y 2340×1080, pulsando derecha un momento. Por cada ejecución guarda `.smoke/<escenario>/<ejecución>/*.png` y `console.log`, imprime `ok` o `FAILED` y termina con código 1 si la consola registra algún error o el renderizador se cae.
   - Otros escenarios: `npm run smoke -- quick`, `climb`, `game-over`, `menu` (menú y opciones en los dos idiomas), `gamepad` (una palanca arcade simulada sale del título con Start, empieza, anda, lanza pimienta y pausa), `pause` o `quit` (Esc selecciona Salir y Enter pide cerrar; el paso `expectQuit` falla si no llegó la petición) (definidos en `tools/smoke/scenarios.ts`; añadir uno es añadir datos). Los de teclado pasan por el título (clic) y el menú (`Enter` en Jugar). Cada ventana usa un almacenamiento propio en memoria, así que los ajustes de una ejecución no afectan a la siguiente.
   - Una ejecución a medida: `npm run smoke -- --size 1280x720 --query lang=en --steps "wait:2500,click,wait:2000,down:Up,wait:500,shot:sube,up:Up" --name prueba`. Pasos: `wait:<ms>`, `click` (centro de la ventana), `key:<tecla>[:<ms>]`, `down:<tecla>`, `up:<tecla>` y `shot:<nombre>`; las teclas usan los nombres de Electron (`Left`, `Up`, `Space`, `Return`…).
   - **Mando simulado**: `pad:<entradas>` hace que la página vea una palanca arcade sin mapeo estándar, de ocho ejes y 14 botones. `pad:b0+a6=-1` mantiene el botón 0 y el eje 6 a −1 (la palanca a la izquierda) y suelta lo demás; `pad:rest` lo suelta todo. Electron no puede simular mandos, así que el paso sustituye `navigator.getGamepads` en la página.
   - En Linux usa `xvfb-run` si está instalado, sin abrir ventanas y con WebGL por software; `--visible` lo desactiva. Si `dist/` y `dist-electron/` ya están al día, `node scripts/smoke.mjs <escenario>` se salta la compilación.
2. **Pantallas**: con `npm run dev`, http://localhost:5173/?screen=N empieza la partida en la pantalla N (ver 7.1), para ver su laberinto, sus platos y sus enemigos sin jugar las anteriores.
3. **Lámina de arte**: con `npm run dev`, abre http://localhost:5173/tools/art-sheet.html. Dibuja con el código del juego (rasterizador y rigs) todos los gráficos del catálogo, las tiras de ingredientes y platos de 4, 3 y 2 segmentos, un tramo de plataforma con escalera y cada personaje en cada estado de animación, con sus bailes. Al editar un SVG o regenerar un PNG, Vite recarga la página. Solo existe en desarrollo: `npm run build` no la incluye.

### 9.12 Añadir un texto a la interfaz

1. Añade la clave al catálogo español (`src/i18n/catalogs/es.ts`): una cadena, o una función si lleva parámetros, por ejemplo:

   ```ts
   'hud.combo': (p: { combo: number }, f: Format) => `COMBO ×${f.number(p.combo)}`,
   ```

2. Añádela con la misma forma al catálogo inglés. Si te olvidas, `npm run typecheck` falla señalando la clave.
3. Úsala con `localization.t('hud.combo', { combo })`. Nunca escribas el texto directamente en una escena.

### 9.13 Añadir un idioma

1. Añade su código a `LANGUAGES` (`src/i18n/language.ts`) y, si quieres que se elija solo, ajusta `detectLanguage` y su prueba.
2. Crea `src/i18n/catalogs/<código>.ts` como `export const fr: Catalog = { ... }` y regístralo en `CATALOGS` (`src/i18n/Localization.ts`).
3. Añade su nombre a los catálogos (`'language.fr'`): el selector de Opciones lo recorre solo. Revisa los plurales con `format.plural` (algunos idiomas tienen más formas que `one` y `other`; amplía `PluralForms` si hace falta).

### 9.14 Añadir una opción del jugador

1. Añade el campo a `PlayerSettings` con su validación en `parseSettings` y su prueba (un valor no válido debe caer al valor por defecto sin afectar a los demás).
2. Añade el método para cambiarlo en `Settings` (guarda en cada cambio) y su valor por defecto en `defaultSettings` (o en `main.ts` si depende del entorno, como el idioma).
3. Añade la entrada al menú de opciones en `MenuScene.#optionItems` con `label`, `value` y `change`, y sus textos a los catálogos. Si cambias el orden de las entradas, revisa `OPTION_ROWS` y los escenarios de `tools/smoke/scenarios.ts` que se mueven por posición (`menu`, `controls`, `audio`).
4. Si la opción cambia una regla del juego, no hagas que el núcleo lea los ajustes: pásala a la `Simulation` en sus opciones al crearla en `GameScene`, como la dificultad.

### 9.16 Añadir un efecto de sonido

1. Añade el nombre a `SOUND_CUES` y su receta a `CUE_RECIPES` (`src/view/audio/synth/soundCues.ts`). Una receta es una lista de tonos (forma de onda, frecuencia inicial y final, ataque, sostén y caída, vibrato, inicio); los jingles son varios tonos con distinto `start`. Afínala de oído: `npm run dev`, ajusta y recarga.
2. Si llega en ráfagas, dale un intervalo mínimo en `CUE_INTERVALS_MS` (`src/view/audio/mixing.ts`).
3. `npm run test` comprueba que suena, que no satura, que dura como mucho 3 s y que acaba en silencio.

### 9.17 Asociar un sonido a un evento

- **Evento de la simulación**: cambia su entrada en `EVENT_CUES` (`src/view/audio/mixing.ts`); el tipo obliga a tener una entrada por cada tipo de evento, así que un evento nuevo no compila hasta decidir su sonido (o `null`). Añade el caso a la prueba de `eventCue`.
- **Interfaz**: los menús llaman a `UiSounds` (`move`, `select`, `back`); otros componentes pueden recibir `GameAudio` (o la interfaz `CuePlayer`) y llamar a `cue(...)`.

### 9.15 Añadir una acción

1. Añádela a `ACTIONS` (`src/input/actions.ts`) y, si el jugador debe poder cambiar su tecla, a `REMAPPABLE_ACTIONS` con su tecla por defecto en `DEFAULT_BINDINGS` (`src/input/bindings.ts`). Las asignaciones guardadas sin la acción nueva dejan de validar y vuelven a las de por defecto: avísalo en el PR.
2. Si un botón del mando la produce, añádelo a `src/input/padLayouts.ts`: a `STANDARD_BUTTONS` para los mandos que el navegador conoce y a `RAW_BUTTONS` para los demás. Si tiene control táctil, a `TouchControls`.
3. Añade su nombre a los catálogos (`action.<nombre>`) para la página Controles.
4. Léela en la escena que corresponda con `input.justPressed(...)` o `input.isDown(...)`, y añade las pruebas de `bindings`, de la fuente y, si toca, un escenario de humo.

## 10. Build y empaquetado

### 10.1 Web

```bash
npm run build     # -> dist/
npm run preview   # sirve dist/ en local para probarlo
```

`dist/` contiene `index.html`, el JS con Phaser incluido y los assets de `public/`. Es 100 % estático: se puede subir a cualquier hosting.

### 10.2 Escritorio

```bash
npm run build:desktop:dir   # app desempaquetada en release/linux-unpacked/ (u OS equivalente)
npm run build:desktop       # instaladores en release/
```

Objetivos configurados en `package.json` (campo `build`):

| Plataforma | Formato |
|-----------|---------|
| Linux | AppImage |
| Windows | NSIS (`.exe`) |
| macOS | DMG |

**Limitación importante:** electron-builder solo puede generar el instalador de la plataforma en la que ejecutas el build. Los tres instaladores los genera la CI con una matriz Linux/Windows/macOS (ver 10.4).

**Iconos.** La fuente es `build/icon.svg`: la cabeza, los ojos y el gorro del antiguo chef vectorial colocados como en su rig, con la paleta del juego (al ser un recurso de empaquetado, lleva los colores escritos en un `<style>`). `npm run icon` la rasteriza a `build/icon.png` (1024×1024) con una ventana oculta de Electron (`scripts/build-icon.mjs`); el PNG se versiona y electron-builder deriva de él el `.ico` y el `.icns`. Si cambias el SVG, vuelve a ejecutar `npm run icon` (en Linux sin pantalla: `xvfb-run -a npm run icon`).

**Fusibles de Electron** (`build.electronFuses`): el ejecutable empaquetado no se puede usar como Node (`ELECTRON_RUN_AS_NODE`), ignora `NODE_OPTIONS` y `--inspect`, solo carga la aplicación desde `app.asar` (con validación de integridad donde Electron la admite), cifra las cookies y no da privilegios extra a `file://`. No afectan a `npm run dev:desktop` ni a la prueba de humo, que usan el Electron de `node_modules`.

**Firma.** Los instaladores de la v1.0.0 se generan **sin firma de código ni notarización** (`mac.identity: null`; en CI, `CSC_IDENTITY_AUTO_DISCOVERY=false`). Windows (SmartScreen) y macOS (Gatekeeper) avisan al abrirlos; el README explica cómo continuar. Firmar exige certificados de pago (Apple Developer, certificado de Windows) y queda para cuando se distribuya públicamente.

### 10.3 Qué se incluye en el paquete

Gracias a la configuración de `build.files`, el `app.asar` solo contiene:

```
/dist/**            (juego compilado)
/dist-electron/**   (main.js + preload.js; el proceso principal incluye sus módulos)
/package.json
```

Phaser va dentro del bundle de Vite, por lo que **no** se incluye `node_modules/phaser` (evita ~140 MB extra). Por eso `phaser` figura en `devDependencies`.

### 10.4 Integración continua (GitHub Actions)

Dos workflows en `.github/workflows/`, solo con acciones oficiales de GitHub (`actions/*`) y la versión de Node de `.nvmrc`:

| Workflow | Cuándo | Jobs |
|----------|--------|------|
| `ci.yml` | Solo PR hacia `develop/**` o `release/**` (un push nunca la dispara: lo que llega a esas ramas ya pasó por su PR) | `check`: lint, formato, tipos, pruebas y build web. `version`: `npm run check:version`. `smoke`: prueba de humo en Linux con `xvfb` (tras `check`), capturas como artefacto `smoke` |
| `desktop.yml` | Push a `release/**`, etiquetas `v*` y ejecución manual (*Run workflow*) | Matriz `ubuntu-latest`, `windows-latest`, `macos-latest`: `npm run build:desktop -- --publish never`; instaladores como artefactos `xantar-<os>` (14 días) |

**Versión frente a la rama.** `tools/ci/branchVersion.ts` (`expectedVersion`, con pruebas) deduce la versión esperada a partir de la rama destino del PR: `develop/vX.Y.Z` y `release/vX.Y.Z` exigen `X.Y.Z`; las demás no se comprueban. (También entiende una rama o etiqueta sin PR, `GITHUB_REF_NAME`, para probarlo en local.) `tools/ci/checkVersion.ts` la compara con `package.json`; Node 24 lo ejecuta directamente, sin compilar (elimina los tipos al cargarlo). Para probarlo en local:

```bash
GITHUB_REF_NAME=develop/v1.0.0 npm run check:version
```

**Detalles del entorno de Actions:**

- `check` instala sin el binario de Electron (`ELECTRON_SKIP_BINARY_DOWNLOAD=1`), que no necesita.
- `smoke` desactiva la restricción de AppArmor sobre los espacios de nombres de usuario (`kernel.apparmor_restrict_unprivileged_userns=0`); sin eso, el sandbox de Chromium no arranca en Ubuntu 24.04.
- `desktop.yml` fija `CSC_IDENTITY_AUTO_DISCOVERY=false`: los instaladores se generan **sin firmar** (ver 10.2). No se publican como versión de GitHub; se descargan desde la ejecución del workflow (*Artifacts*).
- La ejecución manual de `desktop.yml` solo aparece cuando el workflow está en la rama por defecto del repositorio.

**Protección de ramas.** Tras el primer merge, marcar `Lint, format, types, tests and build`, `Version matches the branch` y `Desktop smoke test` como comprobaciones obligatorias en la regla de protección de `develop/**` (Settings → Rules) para que un PR no se pueda fusionar con la CI en rojo.

---

## 11. Convenciones de TypeScript

- **Tipado estricto** activado (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitOverride`) tanto en `tsconfig.json` como en `tsconfig.electron.json`.
- **Campos privados** con `#` (estándar ES2022) para el interior de las clases; `protected` solo en puntos de extensión deliberados y `readonly` para lo que no cambia tras construirse.
- **TypeScript 7** (compilador nativo): `npm run typecheck` usa su `tsc`. El editor puede usar otra versión de TypeScript para el servidor de lenguaje; no afecta a la comprobación de tipos del proyecto.
- **Diseño**: orientado a objetos por defecto (objetos con estado y comportamiento, inyección de dependencias por constructor, composición sobre herencia), con estilo funcional para cálculo sin estado, eventos y datos inmutables. La lógica de dominio vive en `src/sim/` sin depender de Phaser; el detalle está en `AGENTS.md`.
- **Comentario de clase obligatorio**: toda clase lleva encima un comentario breve `/** ... */` (de una a tres líneas, en inglés) que explica para qué sirve y, si ayuda, su papel en el diseño (Strategy, State…). Lo mismo para las interfaces que definen el papel de un colaborador. Fuera de eso, **sin comentarios** salvo que aporten algo que el código no exprese.
- El renderer (`tsconfig.json`) solo incluye librerías de navegador (`DOM`); **no** tiene acceso a APIs de Node (`types: []`). Esto evita usar por error `fs`, `path`, etc. en el juego.
- El proceso Electron (`tsconfig.electron.json`) es lo contrario: solo Node, sin DOM.
- Código, identificadores y comentarios van en **inglés**; este manual es la única documentación en español.

---

## 12. Solución de problemas

### La música no suena la primera vez en el navegador
Es la **política de autoplay** del navegador: el audio no puede empezar sin una interacción del usuario. Por eso `TitleScene` espera al primer clic, toque o tecla para arrancar la música. La aplicación de escritorio se comporta igual: ya no desactiva esa política.

### Esc no pausa o no vuelve atrás en pantalla completa
En la aplicación de escritorio no ocurre: la pantalla completa es nativa (F11) y Esc siempre llega al juego. En el navegador, Esc sirve para salir de la pantalla completa y normalmente no se entrega a la página. Al entrar en pantalla completa el juego pide `navigator.keyboard.lock(['Escape'])` (Chrome, Edge y Electron), de modo que Esc llega al juego y mantenerla pulsada sigue saliendo. En navegadores sin esa API, salir de la pantalla completa pausa la partida; usa `P` para pausar.

### Pantalla negra al abrir el juego desde el fichero
Ocurre al abrir `index.html` o `dist/index.html` con `file://` (doble clic): el navegador bloquea los módulos y la carga de ficheros. Usa `npm run dev` o `npm run preview`. La aplicación de escritorio no tiene este problema porque sirve `dist/` por `app://`.

### Un asset no carga en la app de escritorio
El protocolo `app://` solo sirve ficheros de `dist/` y responde 404 a lo demás. Comprueba que el asset está en `public/` (o importado desde `src/`) y que se referencia con una ruta relativa (`music/foo.mp3`, no `/music/foo.mp3`). Si la consola muestra *Refused to load … Content Security Policy*, el tipo de recurso u origen no está permitido por la CSP de `vite.config.ts`.

### Errores `vaInitialize failed ... libva` al abrir Electron en Linux
Son avisos de aceleración de vídeo por hardware; no impiden jugar. Ignóralos o ejecuta en un entorno con soporte VAAPI.

### Aviso de npm: `packages have install scripts not yet covered by allowScripts`
Es una función de seguridad de npm 11. Electron descarga su binario en el `postinstall`; si no se ejecuta, la primera vez que lances `electron` lo descargará igualmente. Si un `npm install` limpio no deja Electron operativo, ejecuta `npm approve-scripts electron` o `npm rebuild electron`.

### Electron se cierra al instante o responde `bad option`

Comprueba `echo $ELECTRON_RUN_AS_NODE`. Algunas terminales de editor lo definen y hacen que Electron se comporte como Node. Ejecuta con `env -u ELECTRON_RUN_AS_NODE ./release/linux-unpacked/xantar` o desactívalo en esa terminal.

### El puerto 5173 está ocupado
Vite está configurado con `strictPort: true`, así que fallará en vez de cambiar de puerto. Libera el puerto o cámbialo en `vite.config.ts` (y también en el script `dev:desktop`, que usa `wait-on tcp:127.0.0.1:5173`).

### `Cannot find module 'electron'` al tipar el proceso principal
Comprueba que usas `npm run typecheck` (ejecuta también `tsconfig.electron.json`) y que `electron` está instalado en `devDependencies`.

---

## 13. Notas sobre Phaser 3 vs Phaser 4

- El proyecto usa **Phaser 4** (`^4.2.1`). La API utilizada (escenas, `add.text`, `add.graphics`, tweens, `scale`, `device.os`, `scene.start`, input de puntero) es compatible con lo que había en Phaser 3.
- El bundle de Phaser 4 es algo mayor que el antiguo build mínimo `phaser-arcade-physics` que se usaba antes (~1,39 MB frente a ~1,21 MB), pero a cambio se tiene el motor completo y los tipos oficiales al día.
- Si en algún momento se necesita reducir tamaño, se puede activar *code splitting* en Vite o estudiar los builds personalizados de Phaser. El aviso de "chunk > 500 kB" de Vite es normal con este motor.

---

## 14. Entorno de desarrollo en VS Code

El soporte de **TypeScript** y el **depurador de JS/TS** (`js-debug`) vienen integrados en VS Code: no hace falta instalar ninguna extensión para eso.

### 14.1 Extensiones recomendadas

**Imprescindibles**

| Extensión | ID | Para qué |
|-----------|----|----------|
| Oxc | `oxc.oxc-vscode` | Diagnósticos de Oxlint en el editor |
| Prettier | `esbenp.prettier-vscode` | Formato consistente al guardar |
| EditorConfig | `EditorConfig.EditorConfig` | Respetar indentación y finales de línea entre editores |
| Error Lens | `usernamehw.errorlens` | Muestra los errores TS en la misma línea, sin abrir la pestaña de problemas |
| Pretty TypeScript Errors | `yoavbls.pretty-ts-errors` | Errores de tipos legibles y con enlaces |

**Muy recomendables**

| Extensión | ID | Para qué |
|-----------|----|----------|
| Path Intellisense | `christian-kohler.path-intellisense` | Autocompletar rutas de assets e imports |
| npm Intellisense | `christian-kohler.npm-intellisense` | Autocompletar nombres de módulos en `import` |
| Import Cost | `wix.vscode-import-cost` | Ver el peso de cada import (útil con Phaser) |
| Code Spell Checker | `streetsidesoftware.code-spell-checker` | Corrección ortográfica en código |
| Spanish - Code Spell Checker | `streetsidesoftware.code-spell-checker-spanish` | Diccionario español (para los `.md` y comentarios) |
| Todo Tree | `Gruntfuggly.todo-tree` | Panel con los `TODO`/`FIXME` del proyecto |

**Opcionales**

| Extensión | ID | Para qué |
|-----------|----|----------|
| GitLens | `eamodio.gitlens` | Historial y autores por línea |
| Console Ninja | `wallabyjs.console-ninja` | Ver `console.log` inline durante la depuración |

> **No instales Live Server.** No es necesario con Vite y además interfiere. Para desarrollo, usa siempre `npm run dev`.

### 14.2 Recomendaciones del workspace

La lista está guardada en `.vscode/extensions.json`, de modo que al abrir el proyecto VS Code ofrece instalarlas todas con un clic (pestaña *Extensions* → *Install All* / *Show Recommendations*).

### 14.3 Lint y formato

El proyecto usa **Oxlint** (con **oxlint-tsgolint** para las reglas con información de tipos) para el análisis y **Prettier** para el formato. En el editor, Prettier formatea al guardar y la extensión de Oxc muestra los diagnósticos.

Ficheros de configuración:

| Fichero | Función |
|---------|---------|
| `.oxlintrc.json` | Configuración de Oxlint: reglas, entornos por carpeta y fronteras de `src/sim/` |
| `.prettierrc.json` | Reglas de estilo de Prettier |
| `.prettierignore` | Rutas que Prettier no debe tocar (builds, docs, tooling) |
| `.editorconfig` | Convenciones básicas de editor (2 espacios, LF, UTF-8) |
| `.vscode/settings.json` | Configuración local del editor (no se publica) |
| `.vscode/extensions.json` | Extensiones recomendadas del workspace (no se publica) |

Reglas destacadas de `.oxlintrc.json`:

- Categoría `correctness` en error, más reglas con tipos: `no-floating-promises`, `no-misused-promises`, `await-thenable`, `unbound-method` y `switch-exhaustiveness-check`.
- `no-empty` con `allowEmptyCatch: true`: permite `catch {}` vacíos (se usan, por ejemplo, en el almacenamiento de ajustes para que un fallo de `localStorage` no rompa el juego).
- `no-unused-vars` (aviso) ignora parámetros y capturas con prefijo `_`.
- Entorno de navegador por defecto y Node solo en `electron/`, `scripts/` y `tools/smoke/`.
- **Fronteras de `src/sim/`**: no puede importar Phaser, Node, `scenes/`, `objects/` ni `config`, ni usar globales de navegador, `Date` o `Math.random` (se inyecta un `Rng`). Garantiza que el núcleo sea puro y determinista.

El análisis con tipos usa un `tsconfig` por ejecución, por eso `npm run lint` lanza dos: una para el renderer (`tsconfig.json`) y otra para `electron/`, `scripts/` y `tools/` (`tsconfig.electron.json`, que también comprueba los tipos de `tools/smoke/`).

Comandos:

```bash
npm run lint          # analizar el código
npm run lint:fix      # analizar y corregir automáticamente
npm run format        # formatear con Prettier
npm run format:check  # solo comprobar (útil en CI)
```

Notas:

- `.prettierignore` excluye `docs/`, `.opencode/` y `openspec/` para no reformatear la documentación ni ficheros de herramientas.
- En CI, encadena `npm run lint && npm run format:check && npm run typecheck && npm run test`.

---

## 15. Próximos pasos

La hoja de ruta vigente está en el README (tabla *Roadmap*) y se gestiona con issues de GitHub y milestones por versión. Pendientes para después de la v1.0.0: alimentos de bonus (#13) y publicación de la web (#14). Ideas sin issue propia:

- Más tipos de enemigos.
