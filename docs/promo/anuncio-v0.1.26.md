# Anuncio Openfield v0.1.26 — "Gris"

Anuncio del release, no de un modelo. Lo que vende: el agente aprende a dirigir la pieza antes de gastar (13 skills, 100 prompts con portada). Primero en gris, después la película.

Idea elegida por Tomás el 2026-12-28, con HappyWan. **Falta su visto bueno al guion y a las referencias antes de generar video.**

## Ficha

- **Duración:** 30 s · **Formato:** 16:9 (9:16 opcional, sin decidir) · **Texto en pantalla:** inglés
- **Música:** por elegir, tres o cuatro temas de Artlist. El golpe cae en 0:03, cuando se derrumba la primera casa.
- **Sonido:** audio nativo de las tomas bajo la música. Silencio en 0:22, cuando ella deja el techo.
- **Historia en una frase:** una mensajera corre por una ciudad de arcilla sin terminar que se vuelve real donde ella pisa, mientras un derrumbe devuelve todo a gris detrás de ella.
- **Remate:** salta hacia un edificio que todavía no existe. Corte antes de saber si aparece.

## Reglas del mundo

1. **Delante todo es arcilla gris.** Forma correcta, sin color ni textura.
2. **Donde ella pisa se vuelve real**, desde la suela hacia afuera: piedra, pintura, agua, plantas.
3. **Detrás todo vuelve a gris y se rompe** en bloques y polvo de arcilla. Es polvo seco: ni fuego ni humo negro.
4. **El paquete rojo es lo único rojo de la película.** Va siempre a su espalda y nunca pierde el color.
5. **Ella corre siempre de izquierda a derecha.** El derrumbe viene siempre desde la izquierda.

## Planos

| # | Entra | Dur | Imagen | Cámara | Gráfica encima |
|---|---|---|---|---|---|
| 1 | 0:00 | 3 s | Detalle: una bota gastada baja sobre un peldaño de arcilla. Alrededor de la suela la arcilla se vuelve piedra mojada. Quietud. | Fija, a ras de suelo, lente largo | Nada. Sin logo. |
| 2 | 0:03 | 2 s | Detrás de ella, una casa pintada se apaga a gris y se desploma. Ella mira por encima del hombro y arranca. | Media, contrapicada, cámara en mano | Nada: manda el golpe |
| 3 | 0:05 | 3 s | Corre por la calle de escaleras. Delante arcilla, bajo sus pies piedra, detrás polvo. | Retrocede delante de ella | **First, in grey.** |
| 4 | 0:08 | 2 s | Negro. | — | **OPENFIELD 0.1.26** · Your agent learns to direct. |
| 5 | 0:10 | 5 s | Sube la escalera. A su paso la ropa tendida toma color, la fuente empieza a correr y a la higuera le salen hojas. | Travelling lateral, izquierda a derecha | El agente lee la skill: `get_skill("film-production")` · **13 skills** |
| 6 | 0:15 | 3 s | Los peldaños se deshacen bajo su talón. Se agarra de una baranda que se vuelve hierro en su mano y sube al techo. | Contrapicado, en mano | Portadas de la biblioteca que pasan · **100 prompts** |
| 7 | 0:18 | 4 s | Corre por el techo. Las tejas aparecen a cada paso. Delante se acaba la ciudad: un hueco y, enfrente, solo cimientos de arcilla. | La sigue desde atrás, a la altura del hombro | **Then, the film.** |
| 8 | 0:22 | 4 s | Salta. **Cámara lenta generada así**: el paquete rojo flota en su espalda, el techo se deshace detrás. Estira la mano. Corte antes de que toque nada. | Lateral, acompaña el salto | Nada. Silencio. |
| 9 | 0:26 | 2 s | Negro. | — | Contador que se detiene: **Made for $X.** |
| 10 | 0:28 | 2 s | Placa con el logo. | — | Openfield — open source. Your keys, your prices. · github.com/tomaslefever/openfield/releases/latest |

## Qué hay que generar

| Pieza | Cómo | Duración | Costo estimado |
|---|---|---|---|
| R1 Mensajera, hoja de 4 vistas con el paquete | Nano Banana 2.1, 2K | — | ≈ $0,045 |
| R2 Calle de escaleras, real | Nano Banana 2.1, 2K | — | ≈ $0,045 |
| R3 La misma calle en arcilla | Edición de R2 | — | ≈ $0,045 |
| R4 La misma calle derrumbándose | Edición de R2 | — | ≈ $0,045 |
| R5 Techo, hueco y cimientos sin construir | Nano Banana 2.1, 2K | — | ≈ $0,045 |
| Toma A: planos 1 a 3 | HappyWan 720p, con referencias | 8 s | ≈ $0,69 |
| Toma B: planos 5 y 6 | HappyWan 720p, con referencias | 8 s | ≈ $0,69 |
| Toma C: planos 7 y 8 | HappyWan 720p, con referencias | 8 s | ≈ $0,69 |

Video: 24 s × $0,0857/s ≈ **$2,06**, una generación por toma, precio de lista de APIMart.

## Prompts

**Toma A (8 s)** — R1, R2, R3, R4
> SCENE CONTEXT: Photorealistic live-action film, 16:9, 8 seconds, 3 shots. A courier stands in a hillside town made of unfinished grey clay. The world becomes real where she steps, and behind her it turns back to clay and collapses. She runs.
> ACTIVE REFERENCES: Image 1 is the courier with her red parcel: match her face, hair, clothes and parcel completely; ignore the sheet layout and grey background. Image 2 is the street when it is real: layout, materials and light. Image 3 is the same street before it becomes real: matte grey clay. Image 4 shows how it breaks: real walls fading to grey clay and falling in chunks and dry powder. Camera angles are new.
> LOCATION MAP: the collapse always comes from screen left. Unfinished clay is always on screen right. She always moves left to right.
> ACTION TIMING:
> 0:00-0:03, extreme close-up at ground level, static long lens: her worn brown boot comes down slowly on a grey clay step. From the edge of the sole outward, the clay turns into wet dark stone with moss in the joints, spreading about one meter, then stops. Stillness.
> 0:03-0:05, low medium shot, handheld: behind her on screen left a painted house drains to grey and drops into chunks and powder. She looks over her shoulder, then bolts to the right.
> 0:05-0:08, camera moving backwards in front of her: she sprints toward us and to the right, real stone spreading under each step, grey clay still ahead of her in the foreground, the collapse closing in behind.
> PHYSICS: clay breaks like dry unfired pottery, heavy chunks and pale dust. No fire, no black smoke. The parcel is strapped tight and bounces with her back.
> LIGHTING: soft overcast morning, the same in every shot. Real speed, no slow motion.
> AUDIO: one soft boot step, stone ticking as it forms, a deep crack, collapsing masonry, fast breathing and footsteps. No music, no dialogue.
> POSITIVE CONSTRAINTS: exactly one person in the whole clip. The red parcel is the only red object and stays on her back.

**Toma B (8 s)** — R1, R2, R3, R4
> SCENE CONTEXT: Photorealistic live-action film, 16:9, 8 seconds, 2 shots. The courier climbs the stair street while it becomes real around her and collapses behind her.
> ACTIVE REFERENCES: same four entries as take A.
> LOCATION MAP: same as take A. The fountain and the fig tree are on the far side of the stairs.
> ACTION TIMING:
> 0:00-0:05, wide side tracking shot at her speed, left to right: she runs up the stairs, taking them two at a time. As she passes, grey laundry on the lines gains color and begins to move, the dry clay fountain starts to run with water, the bare clay fig tree opens green leaves. To her right everything is still grey clay.
> 0:05-0:08, low angle from below, handheld: the steps crumble under her back foot. She slips, grabs a grey clay handrail that turns into black iron inside her fist, pulls herself up and over the edge of a roof.
> PHYSICS, LIGHTING, POSITIVE CONSTRAINTS: same as take A. Real speed, no slow motion.
> AUDIO: running footsteps, cloth snapping, water starting to flow, steps breaking, a metallic ring when she grabs the rail, effort. No music, no dialogue.

**Toma C (8 s)** — R1, R5, R4
> SCENE CONTEXT: Photorealistic live-action film, 16:9, 8 seconds, 2 shots. The courier runs out of city and jumps toward a building that does not exist yet. The clip ends in mid-air.
> ACTIVE REFERENCES: Image 1 is the courier with her red parcel, as in take A. Image 2 is the rooftop, the gap and the unbuilt clay foundations across it: layout, materials and light. Image 3 only shows how real walls turn to clay and break; ignore its street.
> LOCATION MAP: rooftop on screen left, gap in the center, unfinished clay foundations on screen right. She moves left to right.
> ACTION TIMING:
> 0:00-0:04, camera following behind her right shoulder, real speed: she sprints along the roof, terracotta tiles appearing under each step. Ahead the roof ends; across the gap there are only low grey clay foundations. She does not slow down.
> 0:04-0:08, side view moving with her: she leaps off the edge. From the moment her foot leaves the roof, extreme slow motion filmed at high frame rate: the red parcel lifts off her back against its strap, tiles and clay chunks hang around her, the roof she left breaks into grey powder behind her. She reaches forward with her right hand. The clip ends while she is still in the air. Nothing appears in front of her and she touches nothing.
> PHYSICS, LIGHTING, POSITIVE CONSTRAINTS: same as take A.
> AUDIO: running on tiles, then at the jump all sound drops to muffled air and one heartbeat. No music, no dialogue.

## Gráficas

En Remotion, blanco sobre imagen y rojo de marca `#D4351A` solo en el contador y el logo. Un sonido por elemento: tecleo para la llamada a la skill, clic para cada portada, golpe para el título, contador para el costo.

## Antes de publicar

- "Made for $X" sale del gasto real de las tomas que queden en el corte, a precio de lista. No incluye las 5 imágenes de referencia: decirlo.
- `13 skills` y `100 prompts` salen del paquete publicado (comprobados en la app empaquetada).
- No prometer: Seedance 2.6 Flash ni FLUX Upscaler V2 en Replicate, sin generación real todavía. Las skills tampoco se han usado en una pieza completa: esta es la primera.
- HappyWan solo está probado en vivo en APIMart (estándar).

## Estado al 2026-12-28

Referencias en el workspace "Openfield Promo", a 2K. Vista conjunta: `refs_v0126_gris.jpg`. Gasto real: ≈ $0,25 (saldo APIMart 11,07 → 10,82), seis imágenes.

| Ref | Asset | Estado |
|---|---|---|
| R1 Mensajera | `9f00f57d-b82b-47e7-acc4-91353a9d4495` | Lista |
| R2 Calle real | `a2bd7b43-4015-4fe4-8adf-ff642068851e` | Lista |
| R3 Calle en arcilla | `ba7ef69c-c33d-4d2a-923b-e05cd57e7d86` | Lista |
| R4 Derrumbe | `fe49b900-9276-4a56-bcfb-6b24e5412bfa` | Lista |
| R5 Techo | `a3ad93bf-0e68-478b-b3ec-a77a1d43c252` | Lista (tercer intento, imagen nueva). Descartadas: `38a9898f…` y `83872cc7…` |

- Toma A generada en HappyWan 720p, 8 s: asset `b4c5c161-28ac-4f1b-88e0-630d1d168d0c`, copia en `gris_tomaA.mp4`. Costo real $0,69. Cortes en 2,71 s y 5,04 s.
  - Plano 1 (bota): sirve.
  - Planos 2 y 3: imagen, personaje y derrumbe bien, pero falla la regla 1: la casa ocre, los techos y la ropa del fondo ya son reales y en color. Además la higuera toma hojas verdes al final del plano 2 y vuelve a gris al empezar el 3. Causa probable: R4 muestra el tercio derecho real.
  - Las tomas B y C usan R4 también: corregir esto antes de generarlas.
- Gasto total de la pieza: ≈ $0,99 (siete imágenes y una toma).
