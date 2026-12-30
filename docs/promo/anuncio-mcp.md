# Anuncio: Openfield MCP — «Una frase, una película»

## Ficha

- **Duración:** 30 s. **Formato:** 16:9.
- **Historia en una frase:** alguien le escribe una sola frase a su agente y se va; el agente genera, monta y subtitula un microdrama sin que nadie toque la app.
- **Microdrama (lo que el agente «filma»):** una mushera con su trineo de perros cruza un lago congelado mientras el hielo se abre detrás de ella.
- **Remate:** el trineo salta la grieta; corte un instante antes de caer. Vuelve el terminal: `✓ film ready`.
- **Música:** tema rápido por elegir (Artlist). El golpe cae en 0:03, sobre el corte del terminal a la primera toma. Silencio breve en 0:24, antes del salto.
- **Texto en pantalla:** inglés.

## Beneficios que comunica (todos del README y del código)

1. **Tu agente maneja el estudio:** genera imagen, video, voz y música con tus referencias (`generate`, `voice_generate`, `music_generate`).
2. **Monta solo:** corta, subtitula, baja la música bajo la voz y exporta (`timeline_add_clips`, `timeline_autocaptions`, `timeline_autoducking`, `timeline_export`).
3. **Conoce tu biblioteca:** busca y reutiliza lo que ya generaste (`list_assets`, `recreate_generation`).
4. **Sabe el saldo y el precio** antes de gastar (`provider_balances`).
5. **Local:** solo acepta conexiones de tu propio equipo (`127.0.0.1:19877`).
6. **Cualquier cliente MCP:** Claude Code, OpenCode y otros. Una línea para conectarlo.

## Planos

| # | Entra | Dur | Imagen | Cámara | Gráfica encima | Sonido |
|---|---|---|---|---|---|---|
| 1 | 0:00 | 3 s | Terminal oscuro. Se escribe: `Make a 20-second film: a musher outruns breaking ice. Cut it and caption it.` Enter. | Fija | (es gráfica) | Tecleo, clic |
| 2 | 0:03 | 6 s | Plano general: el trineo y ocho perros cruzan el lago; una grieta nace detrás | Dron lateral bajo, sigue al trineo de izquierda a derecha | Chip `generate` → `3 takes · your references` | Golpe, pop |
| 3 | 0:09 | 5 s | Cámara lenta: patas sobre el hielo, astillas y nieve en el aire | Baja, a ras de hielo, fija | Chip `timeline_add_clips` → `cut on the beat` | Barrido |
| 4 | 0:14 | 2 s | Negro. Título | — | `OPENFIELD MCP` / `Your agent runs the studio.` | Golpe |
| 5 | 0:16 | 8 s | La grieta alcanza al trineo; la mushera grita, los perros aceleran; aparece agua abierta delante | Cámara de persecución detrás del trineo, luego cenital | Chips en fila: `timeline_autocaptions`, `timeline_autoducking`, `timeline_export`; subtítulo real del grito | Clic por chip, subida |
| 6 | 0:24 | 3 s | Cámara lenta: el trineo en el aire sobre el agua. Corte antes de caer | Lateral, fija | Ninguna (silencio) | Silencio, luego golpe |
| 7 | 0:27 | 3 s | Placa final | — | `✓ film ready` · `claude mcp add --transport http openfield http://127.0.0.1:19877/mcp` · logo · `Open source. Your keys, your prices.` | Pop |

Dirección de pantalla: el trineo va siempre de izquierda a derecha. Referencia de escala: los perros y la orilla con pinos.

## Qué hay que generar

| Pieza | Duración | Para los planos |
|---|---|---|
| Hoja de 4 vistas de la mushera (fondo gris) | imagen 2K | — |
| Hoja de 4 vistas del perro guía (fondo gris) | imagen 2K | — |
| Lago congelado al amanecer | imagen 2K | — |
| Toma A: cruce y nace la grieta | 8 s | 2 |
| Toma B: patas y hielo en cámara lenta | 6 s | 3 |
| Toma C: persecución, cenital y salto en cámara lenta | 10 s | 5 y 6 |

Total de video: 24 s. Imágenes: tres, cerca de US$0,12 (Nano-Banana 2.1 en APIMart, estimado por lo cobrado en «La cuenta»).

| Modelo (APIMart) | US$/s | Video (24 s) |
|---|---|---|
| Muse Video 2 Ext, 720p | 0,012 | 0,29 |
| HappyWan, 720p | 0,0857 | 2,06 |
| Seedance 2.6, 720p | 0,2527 | 6,06 |

## Prompts

**Toma A (8 s).** Image 1 is the musher, Image 2 is the lead dog, Image 3 is the frozen lake. Realistic film footage, cold dawn light. Wide shot from a low drone flying sideways: a woman musher drives a sled pulled by eight huskies across a vast frozen lake, moving left to right, pine shoreline far behind for scale. At second 4 a dark crack opens in the ice far behind the sled and starts racing after it. The camera keeps the sled in the left third and holds its height. Wind, paws, sled runners, cracking ice.

**Toma B (6 s).** Image 2 is the lead dog, Image 3 is the frozen lake. Realistic film footage shot in slow motion at 120 fps. Camera fixed at ice level: husky paws hit the ice in slow motion, left to right, shards of ice and powder snow hanging in the air, the crack splitting the surface behind them. Shallow focus on the lead dog's paws. Deep slowed cracking sound.

**Toma C (10 s).** Image 1 is the musher, Image 2 is the lead dog, Image 3 is the frozen lake. Realistic film footage. Chase camera close behind the sled, left to right: the crack catches up beside the runners, the musher shouts "Hike! Hike!", the dogs surge. At second 5 cut to a top-down shot: open black water ahead, the sled heading straight for the gap. At second 7, slow motion, side view, camera fixed: the dogs and sled leap over the water, fully in the air. The shot ends before they land.

## Cómo se arma de verdad

- Las tomas se generan por MCP y el primer corte se arma con las herramientas `timeline_*` de Openfield, para que lo que dice el anuncio sea cierto. Las gráficas (terminal, chips, título, placa) se hacen en Remotion y el montaje final queda editable en DaVinci.
- Los chips muestran nombres de herramientas reales, en el orden en que se usaron.

## Antes de publicar

- La app instalada es anterior: le faltan herramientas (por ejemplo `provider_balances`). El corte por MCP necesita la versión en desarrollo o la 0.1.26.
- No decir cuántas herramientas tiene el MCP sin contarlas en el código.
- «Local only» sale del README: rechaza hosts que no son loopback y orígenes web.
- Muse Video 2 Ext y Seedance 2.6 en APIMart: confirmar si están probados en vivo. HappyWan en APIMart sí.
- La cifra de costo, si se muestra, sale de las tomas que queden en el corte, a precio de lista, sin las imágenes.

## Storyboard v1 con gráficas (2026-12-28)

Cambio de enfoque pedido por Tomás: la historia pasa a segundo plano; el MCP y sus funciones son lo principal. Hoja: `storyboard_mcp_v1.jpg`. Gráficas en `openfield-promo/src/Mcp.tsx` (composición `Mcp`, 1920×1080, 30 fps), con el tema oscuro del design system y el sistema de movimiento de `src/motion.ts`.

| # | Entra | Dur | Escena | Herramientas en pantalla | Titular |
|---|---|---|---|---|---|
| 1 | 0:00 | 3 s | Terminal: se escribe la frase | — | (la frase) |
| 2 | 0:03 | 4 s | Título sobre toma del lago | — | Your agent runs the studio. |
| 3 | 0:07 | 5 s | Llamada con parámetros, referencias y tres tomas que se completan | `generate`, `wait_for_tasks` | It generates with your references. |
| 4 | 0:12 | 4 s | Biblioteca; se elige un asset | `list_assets`, `recreate_generation` | It knows your library. |
| 5 | 0:16 | 6 s | Timeline: caen los clips, aparece el subtítulo, baja la música, exporta | `timeline_add_clips`, `timeline_autocaptions`, `timeline_autoducking`, `timeline_export` | It cuts, captions and mixes. |
| 6 | 0:22 | 3 s | Estimado que sube a $2.06 | `provider_balances` | It checks the price first. |
| 7 | 0:25 | 2 s | Dirección local y clientes | — | It never leaves your machine. |
| 8 | 0:27 | 3 s | Placa final: `✓ film ready`, logo, comando | — | Open source. Your keys, your prices. |

Pendiente en esta versión: la biblioteca usa stills de la megaciudad como relleno; el titular de la escena 7 hay que afinarlo (el servidor MCP es local, pero las generaciones van a los proveedores); el video real solo hace falta en las escenas 2 y 5.

## Storyboard v3 (2026-12-28): «del pedido a la pieza»

Reemplaza a v1 y v2. Hoja: `storyboard_mcp_v3.jpg`. Código: `openfield-promo/src/Mcp.tsx` (v2 guardada en `Mcp_v2.tsx.bak`). 30 s, 1280×720, 30 fps. Todo el movimiento usa easeInOutQuint.

| Entrada | Qué se ve |
|---|---|
| 0,0 s | Composer sobre negro; se escribe «Make a 30-second chase through a megacity.» |
| 2,8 s | Agente: «Script v1 is ready. Move on to the storyboard?» y botón «Yes, storyboard»; el cursor lo presiona en 5,3 s |
| 6,3 s | El composer se vuelve el primer cuadro: el texto se desvanece con aberración cromática, el borde se separa en RGB y cambia de forma, loader de gradiente líquido al centro y aparece la still |
| 9,2 s | Nueve cuadros más a la derecha, uno tras otro, cada uno con su loader |
| 13,1 s | Agente: «Approve the storyboard?» y botón «Yes, generate»; se presiona en 15,1 s |
| 16,0 s | Golpe de música: el primer cuadro crece a pantalla completa. Placa OPENFIELD MCP · YOUR AGENT RUNS THE STUDIO |
| 19,0 s | `get_skill` · 14 SKILLS BUILT IN · «It knows the craft.» |
| 21,2 s | `generate` · THE LATEST FRONTIER MODELS · «Every new model.» |
| 23,5 s | `provider_balances` · YOUR KEYS, YOUR PRICES · «Pick your provider.» |
| 25,7 s | `list_assets` · RUNS ON 127.0.0.1 · «Assets stay on your disk.» |
| 27,9 s | Placa final blanca con el comando de instalación |

Pendiente: las imágenes son stills de la megaciudad como relleno; el cuadro es 16:9 (constante `ASPECT`); sin música ni SFX; sin animación renderizada.
