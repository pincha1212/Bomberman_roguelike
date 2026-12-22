# Bomberman Roguelike — v10.21.0 (Arena & Skins Expansion)

Un roguelike de acción con laberintos procedurales, reliquias, bombas elementales y jefes. Esta edición remasterizada renueva la interfaz, mejora la lectura en pantallas pequeñas y separa las herramientas de desarrollo de la versión pública.

## Inicio rápido

```bash
npm install
npm run dev
```

Controles: movete con WASD o las flechas, colocá bombas con Espacio y usá Dash con Shift o X. En pantallas táctiles, deslizá para moverte, tocá para colocar bombas y hacé doble toque para el Dash.

---

## Versión 10.21.0 — Arena & Skins Expansion

- **2 nuevos biomas de campaña y jefes (`src/game/powerups.ts`, `src/game/dungeon.ts`, `src/game/rules.ts`, `src/engine/boardSprites.ts`, `src/engine/spriteManifest.ts`, `src/engine/sprites2d.ts`)**:
  - **Mundo 6 — Ciudadela de Obsidiana** (`obsidian`) con el jefe **Soberano de Obsidiana** (`BOSS_OBSIDIANA`), que lanza bombas sombrías perforantes y nuevos enemigos (`Espectro Sombrío`, `Escarabajo de Obsidiana`, `Death Echo Abisal`).
  - **Mundo 7 — Templo de Arena** (`sandstone`) con el jefe **Coloso de Arena** (`BOSS_ARENA`), que invoca escarabajos del desierto o desata embestidas de tormenta de arena (`Escorpión de Duna`, `Escarabajo Dorado`, `Death Echo Faraónico`).
  - Ambos biomas usan atlas de muros y jefes recolorados en caché sobre las hojas pixel-art reales existentes y ajustan el escalado de ciclo de jefes a 28 niveles (`WORLD_BIOMES.length * BOSS_STAGE_INTERVAL`).
- **Física avanzada de bombas: cintas transportadoras y trampas de presión (`src/game/arenaMechanics.ts`, `src/game/arenaMechanics.test.ts`, `src/engine/CanvasGameRenderer.ts`, `src/engine/GameSimulation.ts`)**:
  - Módulo puro determinista `src/game/arenaMechanics.ts` que genera cintas direccionales y trampas de pinchos/escarcha únicamente sobre suelo libre fuera de las esquinas de inicio y géiseres.
  - Las cintas empujan bombas en estado `IDLE` (respetando muros, bloques y otras bombas) y **se encadenan directamente con los géiseres** para lanzar bombas por el aire; también impulsan sutilmente a jugadores y enemigos terrestres.
  - Las trampas de presión (`armed -> warning -> triggered -> cooldown`) telegrafían su activación: **pinchos** dañan entidades y aceleran la mecha de las bombas; **escarcha** aturde enemigos y extiende la mecha (`+1200ms`).
- **Personalización de skins y paletas alternativas (`src/game/skins.ts`, `src/game/skins.test.ts`, `src/components/TitleScreen.tsx`, `src/App.tsx`)**:
  - 5 paletas seleccionables por personaje (**Original**, **Solar**, **Neón**, **Sombra**, **Esmeralda**) guardadas en `localStorage` y aplicadas con filtros en `drawPlayer2D` tanto a pie como montado y en estelas de dash, además del anillo/brillo del héroe.
- **Supervivencia Arcade infinita mejorada (`src/engine/GameSimulation.ts`, `src/components/PlayingHud.tsx`, `src/components/Modals.tsx`)**:
  - Cada **5 oleadas** rota el bioma visual e invoca un **Jefe de Bioma real** (la oleada no avanza hasta derrotarlo), cada oleada superada entrega una **caja de suministros** (`HEALTH_UP` o `BOMB_PACK_*`) y se guarda el **récord de oleadas** (`bestSurvivalWave`) en el HUD y en la pantalla de fin de partida.

## Versión 10.20.0 — Montura Update

- **Seguimiento cardinal estricto y anti-traspaso de paredes (`src/game/petMovement.ts`, `src/game/pets.test.ts`)**:
  - Se creó el módulo puro sin ciclos `src/game/petMovement.ts` que reutiliza `canOccupyRect` y `movePlayerWithCornerAssist` desde `src/game/rules.ts`.
  - Todas las monturas a pie (J1, J2 y bots) se desplazan **estrictamente en vertical u horizontal** (nunca en diagonal) usando búsqueda BFS de camino más corto alrededor de paredes sólidas (`TileType.WALL`) y bloques destruibles (`TileType.BLOCK`), con rescate automático si quedaran dentro de un muro.
  - `findPetRearTile` apunta siempre a la **casilla de atrás del Bomberman** (`getTileBehind`) para mantenerlos juntos; si esa casilla está bloqueada, elige ordenadamente la casilla transitable previa del dueño, los lados perpendiculares, el frente o la propia casilla del dueño.
- **Consistencia total para monturas de bots y recuperación real (`src/engine/GameSimulation.ts`, `src/engine/CanvasGameRenderer.ts`)**:
  - Se reemplazó `updatePet` (que solo actualizaba `this.player`) por `updateAllPets` + `updatePetForPlayer`, ejecutando para **todos** los Bomberman: temporizador de invulnerabilidad (`invincibleTimerMs`), curación y remonte automático (`stepPetRecovery`), alerta de peligro, imán de Louie Esmeralda, seguimiento tras el dueño y riesgo de pérdida ante segundo golpe (respetando `shouldHarmTargetInMode`).
  - Se reemplazó el rastro único `playerTrail` por `petOwnerTiles` indexado por cada jugador/bot, se limpian las monturas al ser eliminado un Bomberman (`isDead`) y se preservan recuperándose junto a aliados caídos en cooperativo (`isDowned`).
  - `damageBomber` deja de mostrar toasts personales o sonido de herida cuando la montura herida pertenece a un bot y conserva la posición de la montura si ya estaba desmontada.
  - `CanvasGameRenderer` ordena en eje Y la montura suelta respecto a su dueño (`bp.pet.y < bp.y`) para que el seguimiento vertical detrás/delante se dibuje correctamente.

## Versión 10.19.0

- **Contrato unificado de modos de juego (`src/game/modes.ts`, `src/game/modes.test.ts`)**:
  - **Aventura Individual (`roguelike`)**: ahora es un verdadero modo **1P en solitario** (sin 3 bots aliados ocupando las esquinas ni compartiendo puntaje/visión), conservando el personaje elegido al guardar y reanudar.
  - **Cooperativo Aventura (`coop`)**: escuadrón aliado de **4 Bombers** (J1 + J2 opcional + bots) con visión y mejoras compartidas, fuego amigo desactivado y estado **CAÍDO/REVIVIR** (el HUD ahora muestra `HP` real en lugar de vidas fijas).
  - **Todos contra Todos (`ffa`)**: 4 Bombers independientes con visión propia (sin revelar bots enemigos fuera del visor), `-25 pts` reales por autodaño (`applyScoreDelta` respeta penalizaciones hasta piso `0`) y cronómetro sincronizado con la ventana de **Muerte súbita**.
  - **Batallas 2 vs 2 (`teams2v2`)**: 2 Azul vs 2 Rojo con visión, mejoras y telegrafía de bombas compartidas solo dentro del mismo bando, vidas totales del equipo calculadas en vivo (`computeTeamLives`) y cronómetro visible en el marcador.
- **Resolución de ganador consistente y cierre de partida (`src/engine/GameSimulation.ts`, `src/engine/CanvasGameRenderer.ts`, `src/components/Modals.tsx`)**:
  - `resolveTeams2v2Winner` y `resolveFfaWinner` priorizan la eliminación total sobre el puntaje acumulado (corrigiendo el conflicto donde un equipo eliminado con más puntos aparecía como ganador en el cartel).
  - `GameOverModal` muestra borde/encabezado de victoria coherente, evita textos duplicados y añade el **Resumen del Escuadrón** en modos cooperativos y de supervivencia.
- **Selector de modos y HUD claros (`src/components/TitleScreen.tsx`, `src/components/PlayingHud.tsx`)**:
  - El menú principal muestra la descripción de cada modo y el rol exacto del **Jugador 2 Local** (`J1 + J2 en el mismo equipo`, `J1 vs J2 vs 2 Bots`, `J1 (Azul) vs J2 (Rojo)`).
  - La franja de jugadores se oculta en **Aventura Individual**, resalta a `J1` y sincroniza el temporizador de **Colapso / Muerte súbita / Oleada** con la lógica real de cada modo.

## Versión 10.18.0

- **8 nuevas hojas de sprites pixel-art de acción para los 4 héroes (`src/assets/images/char_*_actions_*.jpg`, `src/assets/images/char_*_extra_*.jpg`, `src/engine/spriteManifest.ts`, `src/engine/sprites2d.ts`)**:
  - **Blanco**, **Ignis**, **Volt** y **Titán** ahora tienen sprites reales procesados con chroma-key magenta para **montura sentada** (`up/down/left/right`), **agarrar/cargar sobre la cabeza** (`up/down/left/right`), **patada** (`left/right` con arco dinámico en las 4 direcciones) y **lanzamiento en 2 fases** (`throwWindup` → `throwRelease`).
- **Montura integrada con montura de cuero y pose sentada real (`src/engine/spriteManifest.ts`, `src/engine/sprites2d.ts`)**:
  - `getMountedRiderLayout` ubica al personaje sentado dentro de la montura de **Louie** en las 4 direcciones con piernas flexionadas a horcajadas, sillín con correa lateral, sombra de contacto, inclinación al galope y rebote secundario (`riderLagBob`).
  - Al agarrar o lanzar una bomba mientras se cabalga, el personaje conserva la mitad inferior sentada (`clipRegion: 'lower'`) mientras el torso superior levanta o lanza la bomba (`clipRegion: 'upper'`), y `drawBomb2D` alinea la bomba cargada directamente sobre los guantes levantados.
- **Máquina de estados de animaciones de acción y pruebas unitarias (`src/game/types.ts`, `src/engine/GameSimulation.ts`, `src/engine/spriteManifest.test.ts`)**:
  - Se añadieron `PlayerActionAnimState`, `createPlayerActionAnim`, `stepPlayerActionAnim` y `resolvePlayerSpritePose` conectados a patada, agarre, lanzamiento y `SNATCH` (Louie Esmeralda), con cobertura completa en `spriteManifest.test.ts`.

## Versión 10.17.1

- **Retratos busto `80×96` alineados con Blanco (`src/engine/spriteManifest.ts`, `src/engine/sprites2d.ts`, `src/engine/spriteManifest.test.ts`)**:
  - Se agregó `computeCharacterBustCropRect` (`80×96`, proporción `5:6` idéntica a `public/assets/sprites/bomberman-avatar.png`).
  - `bakeCharacterAvatarDataUrl` ahora recorta el primer plano cabeza-hombros directamente desde el sprite chroma-keyed de alta resolución de **Ignis**, **Volt** y **Titán**, igualando el encuadre de retrato clásico de **Blanco**.

## Versión 10.17.0

- **Manifiesto y extracción determinista de hojas de sprites (`src/engine/spriteManifest.ts`, `src/engine/spriteManifest.test.ts`)**:
  - Se creó un manifiesto puro y probado con `node:test` que cubre el 100 % de las entidades: 5 variantes de bomba, 18 IDs de power-ups/huevos, 4 personajes, 4 variantes de mascota, 4 enemigos, 5 jefes y 4 roles de explosión.
  - Incluye extracción por componente conexo (`findLargestOpaqueComponentBounds`) para descartar subtítulos bajo los íconos de atlas, recorte con margen (`computeInsetQuadRect`) para evitar líneas divisoras y extracción horizontal de filas (`extractHorizontalBlobBounds` + `pickEvenlySpacedItems`) para hojas de caminata irregulares.
- **6 nuevas hojas de sprites pixel-art integradas (`src/engine/sprites2d.ts`, `src/components/GameIcons.tsx`, `src/assets/images/*`)**:
  - **Bombas especiales (`special_bombs_sheet`)**: sprites dedicados 2×2 para `pierce`, `cryo`, `cluster` y `remote` reemplazando las superposiciones vectoriales.
  - **Cajas de bombas y huevos de mascota (`missing_pickups_sheet`)**: atlas 4×2 para `BOMB_PACK_PIERCE`, `BOMB_PACK_CRYO`, `BOMB_PACK_CLUSTER`, `BOMB_PACK_REMOTE`, `PET_EGG_AMBER`/`MOUNT_BEAST`, `PET_EGG_CRIMSON`, `PET_EGG_CYAN` y `PET_EGG_EMERALD`, visibles tanto en el tablero como en los íconos de HUD.
  - **Explosiones pixel-art (`explosion_fx_sheet`)**: sprites 2×2 para centro, haz, punta rotada y nova criogénica, con tintado cacheado por variante de bomba sin coste de `ctx.filter` por cuadro.
  - **Hojas de caminata 4×4 de héroes (`char_ignis_walk`, `char_volt_walk`, `char_titan_walk`)**: atlases reales de 4 direcciones × 4 cuadros (y retratos frontales en `CharacterAvatar` de `TitleScreen`) para Ignis, Volt y Titán.

## Versión 10.16.0

- **Aislamiento de contador de bombas y sincronización HUD de escuadrón (`src/game/bombs.ts`, `src/engine/GameSimulation.ts`, `src/game/bombs.test.ts`)**:
  - Se extrajo `countPlayerOwnedBombs` en `src/game/bombs.ts` para filtrar estrictamente por `ownerPlayerId` y excluir bombas de bots y sub-municiones del contador `bombsAvailable` y `activeRemoteCount` de J1.
  - Se corrigió `eliminated` en `getHudSnapshot` para coincidir con `Boolean(bp.isDead)` y se amplió el hash de `emitHud` con `matchPlayers`, `teamScores`, `tempBuffs`, `wave` y `matchTimeLeftMs` para mantener el marcador sincronizado en vivo.
- **Encuadre dinámico del tablero debajo del marcador (`src/engine/CanvasGameRenderer.ts`, `src/engine/GameSimulation.ts`, `src/components/PlayingHud.tsx`, `src/App.tsx`)**:
  - `ArcadeScoreboardBar` mide su altura real con `ResizeObserver` (`onHeaderBottomChange`) y la envía a `CanvasGameRenderer.setTopHudInsetPx`, evitando que el muro superior y la etiqueta `J1` queden cubiertos por el marcador en modos con barra de escuadrón, buffs o jefes.
- **Panel de información `v10.16.0` completo y grilla de modos equilibrada (`src/components/PlayingHud.tsx`, `src/components/TitleScreen.tsx`)**:
  - Se completó `#game-info-panel` consumiendo los módulos reales (`getWorldBiomeForLevel`, `getCharacterDef`, `BOMB_VARIANTS`, `PET_VARIANTS`, `getGameModeDef`) e incluyendo el control de God Mode limitado a builds de desarrollo (`import.meta.env.DEV`), además de limpiar imports sin uso.
  - En `TitleScreen.tsx` se equilibró la grilla de 5 modos (`sm:grid-cols-6` con 3+2 filas simétricas) y se sincronizó el rótulo visible a `v10.16.0`.

## Versión 10.15.0

- **Desaparición gradual por pasos ("fade-out") en el visor circular (`src/game/vision.ts`, `src/engine/CanvasGameRenderer.ts`)**:
  - Se incorporaron `computeCircularSightAlpha` y `stepVisibilityAlpha` para evitar cortes bruscos de un solo cuadro al alejarse o doblar esquinas: los enemigos, jefes, bombas y power-ups mantienen opacidad completa dentro del núcleo visible y se desvanecen suavemente durante ~1.5 casillas extra (`softCircleRadiusPx + 64 px`) o ~0.66 s al salir de la línea directa detrás de un muro.
  - Los elementos nunca vistos que permanecen detrás de paredes o fuera del radio siguen arrancando completamente ocultos (`alpha = 0`).

## Versión 10.14.0

- **Ocultamiento completo de power-ups y bombas fuera del visor (`src/engine/CanvasGameRenderer.ts`, `src/components/PlayingHud.tsx`)**:
  - Los power-ups revelados, huevos de bestia y bombas (en el suelo, deslizando o lanzadas) fuera del radio del visor circular o detrás de paredes sólidas/bloques destruibles dejan de dibujarse bajo la niebla para evitar siluetas visibles en la oscuridad.
  - Se conservan visibles únicamente los objetos y bombas dentro de la línea de visión directa del visor circular del jugador (o la bomba cargada por el propio jugador).

## Versión 10.13.0

- **Visor circular único sin conos dobles (`src/game/vision.ts`, `src/engine/CanvasGameRenderer.ts`, `src/components/PlayingHud.tsx`, `src/game/powerups.ts`)**:
  - Se eliminaron el cono triangular direccional del jugador (`drawPlayerConeTint` / `conePoly`) y los conos visibles sobre enemigos y jefes (`drawEntityVisionCone`), dejando únicamente un **visor circular difuminado** limpio centrado en el personaje (`3.8` casillas en Nv.0 hasta `7.4` casillas en Nv.4).
  - Se mantiene el recorte real de línea de visión por paredes sólidas (`TileType.WALL`) y bloques destruibles (`TileType.BLOCK`) para mantener ocultos a los enemigos y jefes detrás de muros o fuera del círculo.
  - El marcador y el panel de información pasan a mostrar el radio del visor circular en casillas (`3.8c` → `7.4c`) acorde al nivel de `VISOR +1`.

## Versión 10.12.0

- **Círculo de visión difuminado y balance táctico (`src/game/vision.ts`, `src/engine/CanvasGameRenderer.ts`, `src/components/PlayingHud.tsx`)**:
  - Se añadió `softCircleRadiusPx` progresivo por nivel de `VISOR +1` (`168 px` en Nv.0 → `340 px` en Nv.4) para dibujar un **círculo difuminado radial** suave alrededor del jugador que revela paredes, bloques, bombas y salidas cercanas para planificar escapatorias sin perder el suspenso del tablero oscuro.
  - Se ajustó la niebla base del mapa a `rgba(4, 7, 15, 0.86)` sobre una máscara expandida con el margen del terreno (`TERRAIN_PADDING_PX`), evitando bordes duros en el perímetro y mejorando la lectura del laberinto.
  - Se reequilibró el perfil base de visión (`68°` totales de cono frontal, `4.8` casillas de alcance y `68 px` de halo cercano recortado por muros), manteniendo invisibles a los enemigos y jefes fuera de la línea de visión real sin paredes de por medio.

## Versión 10.11.0

- **Sistema de visión táctica estilo Bullet Echo (`src/game/vision.ts`, `src/engine/CanvasGameRenderer.ts`)**:
  - Nuevo motor de raycasting DDA sobre grilla (`castVisionRay`, `computeVisionConePolygon`, `computeAmbientHaloPolygon`, `isRectVisibleInCone`) donde tanto las paredes sólidas (`TileType.WALL`) como los bloques destruibles (`TileType.BLOCK`) cortan de forma estricta las líneas de visión y sombras del pasillo.
  - El tablero en partida queda sumido en oscuridad (`rgba(3, 5, 12, 0.96)`) fuera del cono frontal y halo cercano del jugador; los enemigos, mini-jefes, jefes y textos flotantes fuera de la línea de visión directa permanecen completamente invisibles para generar encuentros sorpresa reales.
- **Nuevo Power-Up `VISOR +1` (`VISION_UP`) y sprites pixel-art (`public/assets/sprites/powerup-vision-up-96.png`, `powerup-vision-up-48.png`, `src/game/powerups.ts`, `src/game/dungeon.ts`, `src/components/GameIcons.tsx`, `src/components/PlayingHud.tsx`)**:
  - Aumenta progresivamente hasta nivel 4 (`PLAYER_VISION_TABLE`) la apertura lateral del cono (`56°` → `216°`) y el alcance en pasillos (`4.3` → `9.5` casillas), con indicador de ángulo/alcance integrado en el marcador y persistencia en partida guardada.
- **Campo de visión e IA realista para enemigos y jefes (`src/engine/GameSimulation.ts`, `src/game/rules.ts`)**:
  - Cada enemigo y jefe posee su propio cono de visión frontal recortado por muros (`getEnemyVisionProfile`, `getBossVisionProfile`) que solo se revela cuando entra en la visión del jugador; patrullan el mapa a ciegas (`chooseEnemyDirection(..., null)`) y solo persiguen, saltan o atacan al avistar al jugador o investigar brevemente su última posición conocida.

## Versión 10.10.0

- **Giro suave en esquinas y enganche a pasillos (`src/game/rules.ts`, `src/engine/GameSimulation.ts`)**:
  - `moveSingleSubStep` amplía el deslizamiento arcade en bordes de pilar (`assistMarginPx = 20`, holgura efectiva de `28 px`) para rodear esquinas a velocidad completa y entrar en pasillos perpendiculares sin trabarse al escapar o maniobrar, manteniendo el pataleo directo de bombas cuando el jugador está alineado con el carril.
- **Nuevas hojas de sprites y ciclo de caminata real (`src/engine/sprites2d.ts`, `src/engine/GameSimulation.ts`)**:
  - Nuevas hojas pixel-art 16-bit para `ARANA`, `BOSS_ARANA`, `ESCARABAJO` y `VOLADOR` procesadas con atlas normalizados y espejado direccional (`DOWN / UP / LEFT / RIGHT`).
  - Los cuadros de animación (`walkCycle`) ahora avanzan sincronizados con el desplazamiento real en píxeles de cada enemigo, acompañados de un leve vaivén e inclinación de pisada.
- **Death Echo Mini-Jefe Fantasmal (`src/engine/sprites2d.ts`, `src/game/dungeon.ts`, `src/engine/GameSimulation.ts`, `src/components/PlayingHud.tsx`)**:
  - En niveles clave (`level % 4 === 3`), `DEATH_ECHO` aparece como Mini-Jefe cazador con barra de vida espectral cian en el HUD (`hud.miniBoss`), IA agresiva de persecución/evasión y escudo fantasmal.
  - Su sprite se genera directamente desde el atlas real del jugador (`bomberman-walk-48.png`) teñido en cian translúcido con estelas fantasmales y ojos brillantes.

## Versión 10.9.0

- **5 Mundos Progresivos por Bioma (`WORLD_BIOMES` en `src/game/powerups.ts`, `src/game/dungeon.ts`)**:
  - Los 5 biomas pasan a ordenarse en campañas fijas de 4 niveles cada una (niveles 1–4 Fortaleza de Piedra, 5–8 Bastión Glacial, 9–12 Cráter Volcánico, 13–16 Ruinas de Musgo, 17–20 Arrecife Coralino y ciclo continuo a partir del 21).
  - Cada mundo filtra su propio subconjunto temático de destruibles de `destructibles-96.png`, su paleta de fondo y atmósfera en `CanvasGameRenderer` y una variante cromática en caché del suelo en `sprites2d.ts`.
- **Enemigos y 5 Jefes Exclusivos con Spritesheets Pixel-Art (`src/engine/sprites2d.ts`, `src/engine/GameSimulation.ts`, `src/game/rules.ts`)**:
  - Nuevos arquetipos con mecánicas propias sobre spritesheets procesados por chroma-key real: `ESCARABAJO` blindado de 2 HP (se enfurece al perder armadura y patea bombas en el Cráter Volcánico), `VOLADOR` aéreo sobre bloques (salta obstáculos en Ruinas de Musgo) y `DEATH_ECHO` con bombas tácticas de enemigo sobre `death-echo-walk-48.png`.
  - Cada mundo culmina en su propio jefe exclusivo procesado en atlas 4×2 (`BOSS_ARANA`, `BOSS_HIELO` con pulsos gélidos ralentizadores, `BOSS_VOLCAN` lanzador de bombas ígneas, `BOSS_MUSGO` invocador de esporas y `BOSS_CORAL` con ráfagas dobles abisales).
- **HUD de Mundo y Bioma (`src/components/PlayingHud.tsx`)**:
  - El marcador y el panel de nivel muestran el mundo activo, su etiqueta de bioma y el resumen del jefe correspondiente.

## Versión 10.8.0

- **Nuevos spritesheets de pared de ruina con musgo y arrecife coralino** (`src/engine/sprites2d.ts`, `src/game/dungeon.ts`, `src/game/types.ts`, `src/game/dungeon.test.ts`):
  - Se agregaron `USER_MOSS_WALL_SPRITE_SRC` y `USER_CORAL_WALL_SPRITE_SRC` procesados con el mismo módulo real `buildWallAtlasFromImage` y sus estilos dedicados (`WALL_THEME_STYLES.moss` y `WALL_THEME_STYLES.coral`) en `drawWallTile2D`.
  - Se ajustó `isCheckerBg` en `extractWallPieceCanvas` (`maxDiff <= 14 && minC >= 115`) para remover limpiamente también los cuadros grises más oscuros del tablero de fondo en estas nuevas hojas sin afectar el arte de los bloques.
  - `WALL_THEMES` y `selectLevelWallTheme` eligen exclusivamente una de las cinco texturas (`'stone'`, `'ice'`, `'volcanic'`, `'moss'` o `'coral'`) por nivel.

## Versión 10.7.0

- **Nuevo spritesheet de pared de roca volcánica** (`src/engine/sprites2d.ts`, `src/game/dungeon.ts`, `src/game/types.ts`, `src/game/dungeon.test.ts`):
  - Se agregó `USER_VOLCANIC_WALL_SPRITE_SRC` procesado con el mismo módulo real `buildWallAtlasFromImage` y su estilo dedicado (`WALL_THEME_STYLES.volcanic`) en `drawWallTile2D`.
  - `WALL_THEMES` y `selectLevelWallTheme` ahora eligen exclusivamente una de las tres texturas (`'stone'`, `'ice'` o `'volcanic'`) por nivel, sin mezclarlas en el mismo mapa.

## Versión 10.6.0

- **Nuevo spritesheet de pared de hielo y selección exclusiva por nivel** (`src/engine/sprites2d.ts`, `src/game/dungeon.ts`, `src/game/types.ts`, `src/engine/CanvasGameRenderer.ts`, `src/engine/GameSimulation.ts`):
  - Se incorporó el spritesheet de pared de hielo (`USER_ICE_WALL_SPRITE_SRC`) procesado con el mismo módulo real `buildWallAtlasFromImage` (`extractWallPieceCanvas`, `buildSeamlessWallTextureVariant`, `soloVariants` y `connectedVariants`) que la pared de piedra original, conservando las mismas uniones continuas, biseles e ingletes en `drawWallTile2D`.
  - `selectLevelWallTheme` y `generateArcadeStage` eligen de forma determinística una sola textura de pared (`'stone'` o `'ice'`) para todo el mapa del nivel, garantizando que nunca se mezclen ambas texturas dentro de un mismo nivel (incluyendo muros de colapso en `CanvasGameRenderer` y `GameSimulation`).

## Versión 10.5.0

- **Textura de pared unificada sin capas superpuestas** (`src/engine/sprites2d.ts`):
  - Se eliminó `composeOverWallBase` (que colocaba una pared oscurecida debajo de esquinas, L, T y cruces creando un efecto de doble suelo).
  - `buildSeamlessWallTextureVariant` unifica los muros conectados bajo la textura de ladrillo pétreo y usa las demás texturas de la hoja (`stones[0..5]`, `vertStrip`, `topLeftSq`, `topRightSq`) como texturizador superficial y variantes entre bloques.
  - `drawWallTile2D` dibuja bordes, biseles 2.5D y esquinas interiores ingletadas únicamente en los lados expuestos al suelo abierto, manteniendo las uniones entre paredes completamente continuas.

## Versión 10.4.0

- **Generador de mapa clásico Bomberman con uniones de paredes aleatorias y con sentido** (`src/game/dungeon.ts`, `src/engine/sprites2d.ts`, `src/game/dungeon.test.ts`):
  - `buildBombermanPillarUnions` construye la grilla clásica de pilares indestructibles Bomberman en coordenadas pares `(even, even)` manteniendo despejado el corredor perimetral (`x=1`, `x=13`, `y=1`, `y=13`) y la arena central 7×7 en niveles de jefe.
  - Une aleatoriamente subconjuntos de pilares adyacentes mediante puentes horizontales y verticales, formando barras, esquinas en L, uniones en T y cruces ocasionales mientras la mayoría de pilares permanecen individuales.
  - `hasWalkableArticulationPoint` (algoritmo de Tarjan) junto con Disjoint-Set acíclico y límite de tramo recto (`<= 5` casillas) garantizan 0 ciclos cerrados, 0 bloques 2×2 interiores, 0 callejones sin salida y doble ruta de escape en cada baldosa caminable.
  - `drawWallTile2D` en `src/engine/sprites2d.ts` renderiza las uniones horizontales interiores con ladrillos continuos sin costuras cuadradas intermedias.

## Versión 10.2.0

- **Un único tipo de objeto destruible por nivel** (`src/game/dungeon.ts`, `src/game/types.ts`, `src/engine/sprites2d.ts`, `src/engine/GameSimulation.ts`):
  - `selectLevelDestructibleVariant` elige determinísticamente un solo sprite de los 57 disponibles en `destructibles-96.png` para todo el nivel (evitando repetir el del nivel inmediatamente anterior).
  - La distribución espacial de bloques destruibles (`TileType.BLOCK`) sobre el mapa sigue siendo aleatoria por nivel en `generateArcadeStage`.
  - `getDestructibleVariantIndex` y `getDestructibleParticleColor` aplican esa única variante a todos los bloques y partículas de escombros del nivel.

## Remaster v7.0.0

- Nueva identidad visual para el menú, los indicadores de partida y las pantallas de pausa y recompensa.
- Menú más claro y cómodo en escritorio, tablet y móvil; controles y niveles de calidad explicados en pantalla.
- God Mode queda limitado a builds de desarrollo.

## Versión 7.2.1

- Remaster redondeado de Bomberman y Death Echo en sprite sheets de 48×48.
- Cuatro direcciones y cuatro poses de caminata por dirección; el dibujo queda centrado en la baldosa de 48 px.
- Death Echo mantiene la silueta y el movimiento del jugador en escala de grises.

## Versión 7.2.0

- El jugador ahora usa un sprite sheet pixel-art de 32×32 con cuatro direcciones y cuatro poses de caminata.
- Death Echo comparte la misma silueta y animación con su propio sprite sheet en escala de grises.
- El motor conserva el dibujo anterior como respaldo mientras se cargan los sprites.

## Versión 7.1.0

- El estado del envío al ranking ahora distingue entre sincronización, éxito y error.
- Si una partida no se puede enviar, podés reintentar desde la pantalla de resultados.

## Historial de versiones anteriores

### Versión v6.48.0 — Auditoría Integral de Poderes, Favores de Santuario e IA Ofensiva de Echo (Bomba Póstuma y Lanzamiento)
- **Auditoría y Activación de Reliquias y Bonificaciones Silenciosas**:
  - `salvage_hook` (Gancho de Salvamento): Otorga +1 moneda adicional cada vez que se destruye un bloque destructible, con cálculo de multiplicador activo en el motor de juego.
  - `bounty_seal` (Sello de Recompensa): Otorga +2 monedas adicionales garantizadas por cada enemigo derrotado.
  - `greedy_spark` (Chispa Codiciosa): Aumenta un +20% las monedas obtenidas en recompensas y cofres.
  - `blast_capacitor` y `quick_wick`: Ahora reducen efectivamente el temporizador de la mecha (`fuseMs`) en `placeBomb()`, haciendo las bombas más reactivas en combate.
  - `last_stand` (Último Aliento): Al avanzar de sala con salud crítica (1 HP), recupera automáticamente 1 punto de vida con aviso visual emergente.
  - `ember_core` (Núcleo Ígneo): Suma +25 puntos adicionales en cada detonación de bomba.
- **Cumplimiento Real del Favor de Santuario (`SHRINE`)**:
  - Al acceder a una sala de tipo Santuario (`✚`), el sistema ahora cumple efectivamente su descripción concediendo +1 de salud (respetando la vida máxima o expandiéndola si está al tope) y recargando el Escudo (`hasShield = true`) con aviso flotante y feedback sonoro.
- **Corrección de la IA de Bomba de Death Echo / Espectro**:
  - **Fin de la Retención Indefinida**: Se ajustó el tiempo de carga a un máximo de 2.8s (en lugar de 10s) con umbral mínimo de 600ms. Si el Echo se acerca al jugador (distancia <= 3 baldosas) o se encuentra alineado en rango visual, suelta inmediatamente la bomba (`DROP`) o la lanza (`THROW`) con determinación táctica para emboscar al jugador.
  - **Bomba Póstuma / Martirio (`dropDeathMartyrBomb`)**: Si el Echo es abatido mientras sostenía una bomba o incluso con las manos vacías, suelta infaliblemente una bomba armada póstuma con mecha rápida (1.2s - 1.3s) en su celda o en la baldosa contigua disponible, cumpliendo la amenaza letal tras su derrota.

### Versión v6.47.0 — Manejo Seguro de Caché Offline en Autenticación y Perfil
- **Blindaje Offline en `syncUserProfile` (`src/firebase/authService.ts`)**: Se encapsularon las lecturas remotas `getDoc(userRef)` dentro de bloques `try/catch` tolerantes a fallos. Si el cliente está desconectado o el servidor de base de datos no es accesible de inmediato, el sistema utiliza el perfil local sin arrojar `FirebaseError: Failed to get document because the client is offline`.
- **Manejo Seguro en `subscribeToAuth`**: Se reemplazó el callback de rechazo `syncUserProfile(user).catch(console.error)` por captura silenciosa controlada, evitando alertas de error en la consola del navegador durante el inicio de sesión automático.
- **Tolerancia a Modo Offline en `submitRunToLeaderboard` y `fetchTopLeaderboard` (`src/firebase/leaderboardService.ts`)**: Las consultas y escrituras a la tabla de clasificación ahora operan con respaldo local seguro ante cualquier intermitencia de red.

### Versión v6.46.0 — Desacoplamiento de Inicialización y Supresión de Ruido en Firestore
- **Desacoplamiento de Carga Inicial**: Eliminación del sondeo síncrono `testConnection()` en el ciclo de vida de arranque (`App.tsx`). Las consultas a Firestore se ejecutan exclusivamente bajo demanda cuando el usuario interactúa con la pestaña de clasificación o guarda una partida, evitando llamadas de red prematuras mientras el motor del juego carga.
- **Supresión Total de Logs Internos (`setLogLevel('silent')`)**: Silenciamiento completo de las alertas internas del SDK `@firebase/firestore` relativas al backend offline o reintentos del servicio de tokens mientras las credenciales de Cloud se encuentran en proceso de propagación.
- **Garantía de Operatividad Offline y Local**: El juego local, menú de pausa, audio procedural y partidas funcionan al 100% de manera inmediata, independientemente del estado de red o latencia de autenticación.

### Versión v6.45.0 — Sincronización y Tolerancia Robusta de Tokens Firestore
- **Aprovisionamiento y Despliegue RPC (`fax.ProvisionFirebase` y `fax.DeployRules`)**: Sincronización completa del proyecto Firebase (`citric-partition-qsmzh`) y base de datos `ai-studio-bombermanrogueli-1709919d-888a-4b89-be9a-9c5d158f7b63`, asegurando la disponibilidad de la API de tokens (`securetoken.googleapis.com`) y reglas de seguridad.
- **Sondeo Resiliente de Conexión (`src/firebase/config.ts`)**: Se sustituyó `getDocFromServer` en `testConnection()` por un sondeo con `getDoc` asíncrono y límite de espera (timeout), permitiendo que el cliente de Firestore gestione el estado de conexión sin generar excepciones no controladas de cliente offline.
- **Silenciamiento de Reintentos Internos de Red**: Configuración de `setLogLevel('error')` en el SDK de Firestore para suprimir avisos repetitivos de conexión en consola mientras se completa la propagación del token de autenticación.

### Versión v6.44.0 — Panel de Configuración de Audio en el Menú de Pausa
- **Panel de Audio Integrado en Pausa**: Nuevo panel retro arcade dentro de la pantalla de pausa (`#pause-screen`) que permite regular de forma independiente el volumen de música (BGM) y el de efectos sonoros (SFX).
- **Controles con `<input type="range">`**: Sliders analógicos retro (`min="0" max="100"`) con indicadores de porcentaje en tiempo real, track con gradiente dinámico y thumbs pixel-art brillantes con respuesta táctil y de ratón.
- **Controlador de Audio Dedicado (`src/engine/audioController.ts`)**:
  - Enrutamiento completo de Web Audio API mediante nodos `masterGain`, `musicGainNode` y `sfxGainNode`.
  - Sintetizador chiptune retro BGM con arpegios y líneas de bajo procedurales de 8-bit inspirados en Bomberman, que se reproducen durante el juego, bajan suavemente al pausar y se detienen al finalizar la partida.
  - Enrutamiento y escalado dinámico de todos los efectos de sonido (`sfx` y `feedbackPoolPlaySound`) por el volumen configurado.
  - Feedback sonoro inmediato al deslizar la barra de efectos (preview blip).
  - Persistencia automática de las preferencias en `localStorage` (`bomberman_music_volume`, `bomberman_sfx_volume`).

### Versión v6.43.0 — Manejo Seguro de ResizeObserver y Desacoplamiento de Ciclos
- **Desacoplamiento con requestAnimationFrame**: Los callbacks de `ResizeObserver` en `src/hooks/useDynamicCanvasSize.ts` y en el motor del juego ahora se programan mediante `requestAnimationFrame`, evitando mutaciones sincrónicas de layout en el mismo frame de renderizado.
- **Mutaciones Condicionales de Estilos**: Se valida que las propiedades `style.width` y `style.height` de `#gameCanvas` y `#game-container` solo se modifiquen cuando los valores calculados hayan cambiado efectivamente, suprimiendo disparos recursivos de redimensionamiento.
- **Filtrado de Notificaciones Benignas del Navegador**: El detector global de errores en `gameEngine.js` ahora ignora los eventos no fatales `ResizeObserver loop completed with undelivered notifications` y `ResizeObserver loop limit exceeded` emitidos de forma informativa por motores Chromium y WebKit, previniendo modales de error espurios durante el juego.

### Versión v6.42.0 — Centrado Dinámico y Seguimiento Fluido de Cámara + Escala Óptima del Mapa
- **Seguimiento Continuo y Centrado de Cámara**: La cámara ahora se enfoca dinámicamente en Bomberman en cada movimiento (`targetX = playerCenterX - canvas.width / 2`, `targetY = playerCenterY - canvas.height / 2`), eliminando la zona muerta excesiva (de 96px a 20px) y aumentando la suavidad reactiva (`smoothness: 0.28`). El jugador ya no se aleja hacia los bordes sin que la cámara lo acompañe.
- **Resolución Retro Óptima (Sin Mapa Reducido)**: Se fijó el buffer de renderizado interno en la resolución nativa de 600×600 para que las baldosas de 48px conserven su tamaño y escala visual retro completa. El escalado a pantalla completa y dispositivos táctiles se gestiona vía CSS (`style.width/height`) con filtrado pixel-perfect, permitiendo que el mapa se aprecie grande, claro y sin barras vacías.
- **Restauración del HUD Superpuesto (`#ui-layer`)**: Se reubicaron los indicadores de salud (❤️), bombas (💣), tiempo (⏱), nivel (🚩) y toasts de mejoras directamente dentro de `#game-container`, superpuestos sobre el canvas tal como se diseñó para la vista de partida.

### Versión v6.41.0 — Modo Pantalla Completa (Fullscreen API) para Escritorio
- **Botón de Pantalla Completa en el Menú Principal**: Nuevo botón retro arcade `[ ⛶ PANTALLA COMPLETA ]` ubicado en las acciones del menú de inicio (`#start-screen`) y en el riel de información (`menu-rail-top`).
- **Integración con Fullscreen API Multi-Navegador**: Soporte completo para `requestFullscreen` y `exitFullscreen` con compatibilidad cruzada (Chrome, Firefox, Safari y Edge).
- **Sincronización de Estado en Tiempo Real**: Detección bidireccional mediante eventos `fullscreenchange`. Al alternar la vista o presionar la tecla `Esc`, el botón actualiza su estado, etiqueta visual e icono dinámicamente (`⛶ PANTALLA COMPLETA` / `🗗 SALIR DE PANTALLA COMPLETA`).
- **Inmersión Total en Dispositivos de Escritorio**: Elimina las distracciones de la interfaz del navegador, maximizando el lienzo del juego con relación de aspecto pixel-perfect.

### Versión v6.40.0 — Aprovisionamiento y Manejo Robusto de Conexión Firebase / Firestore
- **Aprovisionamiento Automático (`fax.ProvisionFirebase`)**: Activación de la API de tokens de seguridad (`securetoken.googleapis.com`) y servicios de identidad para el proyecto Firebase (`citric-partition-qsmzh`) y base de datos `ai-studio-bombermanrogueli-1709919d-888a-4b89-be9a-9c5d158f7b63`.
- **Despliegue y Validación de Reglas (`fax.DeployRules`)**: Sincronización activa de `firestore.rules` con soporte de lectura para la clasificación pública y escritura autenticada con esquema estricto.
- **Manejador Estandarizado de Errores Firestore (`src/firebase/firestoreErrors.ts`)**: Implementación de `handleFirestoreError` con metadatos de autenticación estructurados (`FirestoreErrorInfo`) para operaciones de consulta, lista y escritura según las directrices de integración.
- **Tolerancia a Estado Offline y Propagación de Tokens**: `testConnection()` y `LeaderboardView` ahora manejan estados de conexión intermitente sin interrumpir el flujo ni generar errores no controlados.

### Versión v6.39.0 — Hook React Dinámico de Redimensionamiento para Dispositivos Táctiles (`useDynamicCanvasSize`)
- **Hook de React en Tiempo Real (`src/hooks/useDynamicCanvasSize.ts`)**: Monitorea continuamente las dimensiones de la pantalla (`window.innerWidth/innerHeight`, `visualViewport`, cambios de orientación y `ResizeObserver` en el stage).
- **Detección Automática de Dispositivos Táctiles**: Detecta capacidades táctiles (`ontouchstart`, `navigator.maxTouchPoints > 0`, media queries `pointer: coarse` y `hover: none`) para tablets, smartphones y emuladores táctiles.
- **Ajuste Dinámico de Propiedades de Canvas**: Ajusta en tiempo real tanto las propiedades DOM del elemento (`canvas.width` y `canvas.height`) como sus estilos (`style.width`, `style.height`, `aspect-ratio: 1 / 1`) y el contenedor `#game-container`, permitiendo que el lienzo aproveche el 100% del espacio disponible sin deformación ni barras de scroll.
- **Preservación de Renderizado Pixel-Art**: Al cambiar el tamaño del buffer canvas, restaura automáticamente `ctx.imageSmoothingEnabled = false` para mantener la estética nítida y retro del juego.

### Versión v6.38.0 — Corrección de Canvas en Tablets/Móviles y Configuración de GitHub Actions
- **Fix Bug de Canvas Minúsculo en Tablets**: En Google Chrome para Android e iPads, `#game-container` colapsaba a un tamaño ínfimo e injugable debido a una regla `container-type: size;` con altura no definida en el contenedor padre. Se migró a `container-type: inline-size;` y se dotó a `#game-stage` y `#game-container` de un dimensionamiento estricto basado en viewport `min()` bidireccional.
- **Escalado Responsivo para Tabletas y Móviles**: El canvas y el contenedor del juego ahora ocupan el máximo espacio visible cuadrado en orientación vertical (portrait) y horizontal (landscape), garantizando visibilidad nítida, controles táctiles accesibles y renderizado pixel-perfect.
- **Auditoría de Acciones de GitHub (GitHub Actions vs Pages Legacy)**: Se aclaró la razón por la que GitHub ejecutaba `pages-build-deployment` (constructor Jekyll por defecto) en lugar del workflow de Vite, indicando cómo activar **GitHub Actions** en los ajustes de Pages del repositorio.

### Versión v6.37.0 — Corrección de Campos de Rayo y Despliegue en GitHub Pages
- **Fix Runtime Error (`allowDiagonals`)**: Se solucionó la excepción `ReferenceError: allowDiagonals is not defined` en `drawBombEffectFieldsV6323`, restaurando el renderizado de campos eléctricos (shock) en las explosiones.
- **Rutas Relativas en Vite (`base: './'`)**: Configurado en `vite.config.ts` para que los bundles y assets carguen correctamente bajo cualquier subdirectorio de GitHub Pages (ej. `https://usuario.github.io/Bomberman_roguelike/`).
- **Flujo Automático con GitHub Actions (`.github/workflows/deploy.yml`)**: Compilación y publicación automática a GitHub Pages con cada push a la rama `main`.

## Cómo publicar en GitHub Pages (Con Vite + React)

Al usar Vite, los archivos fuente (`src/`, TypeScript, JSX) deben compilarse a HTML, JS y CSS estáticos en la carpeta `dist/`. Tenés dos opciones:

### Opción 1: Automática con GitHub Actions (Recomendada)
El repositorio ya incluye el archivo `.github/workflows/deploy.yml`. Solo necesitás:
1. En GitHub, abrí tu repositorio (`Bomberman_roguelike`).
2. Andá a **Settings** > **Pages** (en el menú lateral izquierdo).
3. En la sección **Build and deployment** > **Source**, cambiá de `Deploy from a branch` a **`GitHub Actions`**.
4. ¡Listo! Cada vez que hagas `git push` a `main`, GitHub compilará el juego y lo publicará automáticamente.

### Opción 2: Compilar manualmente y subir la carpeta dist
1. Ejecutá en tu terminal:
   ```bash
   npm run build
   ```
2. Esto generará la carpeta `dist/` optimizada y lista para producción.
3. Podés subir el contenido de `dist/` a la rama `gh-pages` de tu repositorio.

### Versión v6.36.0 — Minicompetencia y Clasificación Global (Firebase Auth & Firestore)
- **Autenticación con Google y Perfil de Jugador**: Identificación segura de usuarios con Firebase Auth (`GoogleAuthProvider` e inicio de sesión como invitado) para registrar estadísticas persistentes y avatar del jugador.
- **Clasificación Global en Tiempo Real**: Colección `/leaderboard` en Cloud Firestore con sincronización en vivo (`onSnapshot`). Podio arcade con medallas (`👑 #1`, `🥈 #2`, `🥉 #3`), detalles de profundidad, tiempo, monedas y enemigos eliminados.
- **Sincronización Automática de Partidas**: Al concluir una partida (Game Over), el récord se evalúa y sube automáticamente a la tabla mundial y al perfil del usuario. Los usuarios no autenticados disponen de un botón directo para registrar su puntaje sin perderlo.
- **Pestaña Competitiva en Menú de Inicio**: Selector de pestañas `[ 💣 JUGAR ]` y `[ 🏆 CLASIFICACIÓN ]` integrado directamente en la interfaz superpuesta `#start-screen`.
- **Seguridad Firestore Hardened**: Reglas `firestore.rules` con validación estricta de esquema y propiedad de autoría por UID.

### Versión v6.35.0 — Superposición Frontal del Menú de Inicio (Canvas Overlay Start Screen)
- **Superposición centrada sobre el canvas**: En pantallas móviles y compactas, el menú `#start-screen` ya no se ubica debajo del canvas ni requiere scroll. Aparece centrado directamente sobre el canvas como un diálogo modal arcade interactivo.
- **Prevención de toques accidentales**: Evita la confusión del jugador al intentar mover el personaje antes de iniciar la partida, manteniendo la selección de gráficos y el botón de inicio al alcance inmediato.
- **Transición suave**: Desaparece instantáneamente al presionar "INICIAR PARTIDA" para dar paso al juego sin obstrucciones.

## Features

- **Procedural Dungeon Generation**: Dynamic room layout, obstacles, destructible blocks, traps, and secrets every run.
- **Roguelike Progression & Builds**: Relics, elemental bombs (Fire, Ice, Electric, Toxic, Gravity, Fragment, Pierce), stackable abilities, and synergies.
- **Boss Fights & Enemies**: Multi-phase bosses, specialized crawling and flying enemies with tactical AI behaviors.
- **11 Unique Biomes**: Real-time or depth-based biome progression (Winter, Autumn, Spring, Summer, Underground, Clouds, Mountains, Beach, Space, Sky, Inferno) with dynamic liquid surfaces and environmental weather effects.
- **Run Persistence**: Automatic run save and resume capabilities via localStorage.
- **Quality & Dev Tools**: Switchable graphics fidelity (Low, Medium, High) and God Mode toggle for testing.
- **Responsive & Mobile Ready**: Full keyboard controls (`WASD` / arrows + `Space` for bombs, `Esc`/`P` for pause) plus invisible mobile gesture and action touch zones.

## Development

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build
```

## Controls

- **Move**: `W`, `A`, `S`, `D` or Arrow keys
- **Bomb**: `Space` or `Z` (tap to drop, hold for grab/throw when unlocked)
- **Pause**: `Esc` or `P`
- **Mobile**: Left half screen for directional movement, right half screen for bomb actions.
