# Anuncio FLUX Video Upscaler V2 — "El punto naranja"

El anuncio es la demostración: la película se genera entera a 480p y se termina en 4K con el modelo que anuncia. Empieza borrosa y se vuelve nítida a medida que la rescatista se acerca.

**Regla de honestidad:** cada barrido muestra el mismo cuadro, a la izquierda la salida real de FLUX y a la derecha el 480p original. No se agrega desenfoque al original ni nitidez a la salida.

## Ficha

- **Duración:** 30 s · **Formato:** 16:9, timeline 3840×2160 · **Texto en pantalla:** inglés
- **Música:** por elegir (tres o cuatro temas rápidos de Artlist). El golpe cae en 0:03, cuando ella se lanza.
- **Sonido:** audio nativo de las tomas (viento, nieve, el rugido) bajo la música. Silencio en 0:19.
- **Historia en una frase:** una rescatista esquía delante de una avalancha para llegar a un punto naranja que cuelga de una pared de hielo.
- **Remate:** corte con los dos guantes a un palmo. Generado a 480p, terminado en 4K, con la cuenta a la vista.
- **Acento gráfico:** una línea vertical roja `#D4351A` que barre la imagen. Es el único efecto y siempre significa lo mismo: de 480p a 4K.

## Storyboard

| # | Entra | Dur | Imagen | Plano y cámara | Calidad | Gráfica encima | Sonido |
|---|---|---|---|---|---|---|---|
| 1 | 0:00 | 3 s | Pared de hielo inmensa. Arriba a la derecha, un punto naranja se balancea de una cuerda. | Gran plano general, teleobjetivo, fija. El punto da la escala. | 480p | `480p` chico, abajo a la izquierda | Viento. Un crujido lejano. |
| 2 | 0:03 | 4 s | En la cresta, la rescatista (traje rojo) se deja caer por el borde con los esquís. | Contrapicado bajo la cornisa; ella pasa sobre la cámara y sale a la derecha | 480p | Nada | **Golpe de música** en la caída |
| 3 | 0:07 | 2 s | Negro. | — | — | **FLUX VIDEO UPSCALER V2** · now in Openfield | Golpe grave |
| 4 | 0:09 | 6 s | La ladera se quiebra detrás de ella: una avalancha llena el fondo. Ella baja recto. | Plano medio frontal; la cámara retrocede delante de ella a su misma velocidad | 480p → 4K: la línea barre de izquierda a derecha entre 0:10 y 0:12 | La línea roja con `480p` y `4K` a cada lado; después **Up to 5×** | Barrido sobre la línea, rugido creciente |
| 5 | 0:15 | 4 s | Salta una grieta azul. Los cristales de nieve quedan suspendidos a su alrededor. | Lateral, ella cruza de izquierda a derecha. Cámara lenta generada. | 4K | **Up to 60 seconds** · **Audio in sync** | La música baja, respiración |
| 6 | 0:19 | 4 s | El punto naranja, de cerca: un escalador colgado, escarcha en las pestañas, la cuerda deshilachada. Levanta la vista. | Primer plano con acercamiento lento | 480p → 4K: barrido lento entre 0:20 y 0:22 | Solo la línea, sin texto | **Silencio.** Un hilo de la cuerda se corta. |
| 7 | 0:23 | 3 s | El guante rojo de ella se estira hacia el guante naranja de él. La nube de nieve se cierra detrás. Quedan a un palmo. | Plano detalle, fija | 4K | Contador de costo que sube y se clava en el corte | Subida y corte seco |
| 8 | 0:26 | 2 s | Negro. | — | — | **Shot in 480p. Finished in 4K. $X.** | Golpe suave por frase |
| 9 | 0:28 | 2 s | Placa con el logo. | — | — | Openfield — open source. Your keys, your prices. · github.com/tomaslefever/openfield | Cola de la música |

Dirección de pantalla: ella avanza siempre de izquierda a derecha; él está siempre a la derecha. El plano 1 presenta el lugar y la meta antes de la acción.

## Qué hay que generar

Modelo sugerido para las tomas: **HappyWan 480p en APIMart** ($0,0429/s), el proveedor donde ya lo probamos en vivo.

| Pieza | Cómo | Duración | Costo estimado |
|---|---|---|---|
| Hojas de 4 vistas: rescatista y escalador | Nano-Banana 2.1, 2K | — | ≈ $0,08 |
| Locaciones: pared de hielo con cresta, ladera con grieta | 2 imágenes 2K | — | ≈ $0,08 |
| Toma A: planos 1 y 2 | Video con referencias | 8 s | ≈ $0,34 |
| Toma B: plano 4 | Video con referencias | 6 s | ≈ $0,26 |
| Toma C: plano 5, cámara lenta | Video con referencias | 5 s | ≈ $0,21 |
| Toma D: planos 6 y 7 | Video con referencias | 8 s | ≈ $0,34 |
| Escalado de B, C y D | FLUX Creative 4K en Replicate, $0,3955/s | 19 s | ≈ $7,51 |

**Total: ≈ $8,83**, con una generación por toma. La toma A no se escala: la historia la necesita en 480p.

| Opciones para las tomas (27 s a 480p) | Costo |
|---|---|
| HappyWan, APIMart (sugerido) | ≈ $1,16 |
| MiniMax H3, MachGen | ≈ $0,95 |
| Seedance 2.5, APIMart | ≈ $2,59 |

| Opciones para el escalado (19 s, Creative) | Costo |
|---|---|
| 4K en Replicate (sugerido) | ≈ $7,51 |
| 4K en fal | ≈ $9,01 |
| 1080p en Replicate (el anuncio ya no podría decir 4K) | ≈ $1,88 |

De 480p a 4K hace falta Creative: Precise llega solo a ×3.

## Prompts

**Toma A (8 s)**
> Image 1 is the rescuer in the red ski suit, Image 2 the climber in the orange jacket, Image 3 the ice wall and its ridge. Extreme wide shot, long telephoto lens, static camera: a colossal ice wall fills the frame, and high on the right the climber hangs from a rope, tiny, swaying slightly. At second 3, cut to a low angle from under the snow cornice: the rescuer drops off the ridge on skis, passes over the camera and exits frame right. Real speed, no slow motion. Cold overcast morning light. Wind, a distant crack of ice, no music.

**Toma B (6 s)**
> Image 1 is the rescuer in the red ski suit, Image 2 the snow slope. One continuous take. Medium frontal shot: she skis straight down toward the camera, and the camera retreats ahead of her at the same speed, keeping her the same size in frame. Behind her the whole slope fractures and an avalanche rises until it fills the background. She does not look back. Real speed, no slow motion. Powder in the air, roar building, no music.

**Toma C (5 s)**
> Image 1 is the rescuer in the red ski suit, Image 2 the slope with the blue crevasse. Extreme slow motion for the whole shot. Side view, static camera: she leaps across the crevasse from left to right, skis level, arms forward, snow crystals hanging around her in the light. She is still in the air when the shot ends. Muffled wind, one slow breath, no music.

**Toma D (8 s)**
> Image 1 is the climber in the orange jacket, Image 2 the red glove of the rescuer, Image 3 the ice wall. Close-up of the climber hanging from a frayed rope, frost on his eyelashes and beard, very slow push-in; he raises his eyes to someone above, off screen left. At second 5, cut to a static close detail: the red glove reaches down from the left toward his orange glove. A cloud of snow closes in behind them. The hands stop a palm apart and never touch. Near silence, a rope fibre snaps, no music.

La imagen 2 de la toma D sale recortada de la hoja de la rescatista.

## Escalado

- Primero una sola prueba: la toma C (5 s, ≈ $1,98). Es la primera llamada real al modelo en Replicate. Si se ve bien, siguen B y D.
- Opción «4K Creative». Una toma de 480p sube ×4,5.
- Revisar la cara del escalador en la toma D: Creative rehace detalle y puede cambiar rasgos.
- Cada salida se alinea cuadro a cuadro con su original en Resolve (V1 el 480p, V2 el 4K) y el barrido es una máscara editable sobre V2.

## Gráficas (Remotion, con transparencia)

Línea de barrido con sus dos etiquetas, título, tres datos (`Up to 5×`, `Up to 60 seconds`, `Audio in sync`), contador de costo, remate y placa. Un sonido por elemento.

## Antes de publicar

- **Sin probar en vivo:** FLUX Upscaler V2 en Replicate y en fal. Solo se verificó la entrada que envía la app.
- **La cifra del remate** suma las tomas y los escalados que queden en el corte, a precio de lista. No incluye las imágenes de referencia.
- **Cuadros por segundo:** BFL dice que su tarifa es a 24 fps y sube en proporción. Si las tomas salen a 30 fps, el escalado podría costar un 25 % más.
- **No decir "le gana a Topaz":** el resultado (Elo 1.193) es de una prueba ciega de la propia BFL. Si se menciona en el texto, va atribuido.
- **Fuentes de los datos en pantalla:** documentación de BFL (×5 en Creative, 60 s, audio en sincronía) y catálogo de Openfield (precios).
- Revisar saldo de APIMart y Replicate antes de generar.

## Texto de la publicación

**Español**
> Este anuncio se generó a 480p. Lo que ves es 4K.
> FLUX Video Upscaler V2 ya está en Openfield, con fal y con Replicate: hasta ×5, clips de hasta 60 segundos y el audio en su lugar.
> Desde US$0,07 por segundo en 1080p. Costo del video de este anuncio: US$X.
> Open source. Tus claves, tus precios.
> github.com/tomaslefever/openfield/releases/latest

**English**
> This ad was generated in 480p. You're watching it in 4K.
> FLUX Video Upscaler V2 is now in Openfield, on fal and Replicate: up to 5×, clips up to 60 seconds, audio in sync.
> From $0.07 per second at 1080p. Video cost of this ad: $X.
> Open source. Your keys, your prices.
> github.com/tomaslefever/openfield/releases/latest

**X**
> Shot in 480p. Finished in 4K. $X. FLUX Video Upscaler V2 is now in Openfield. Open source, your keys, your prices → github.com/tomaslefever/openfield/releases/latest

## Estado al 2026-12-26

- **Referencias generadas** (Nano Banana 2.1 2K, APIMart, $0,19 según el saldo), por aprobar: [refs_flux_punto_naranja.jpg](refs_flux_punto_naranja.jpg). Assets en el workspace "Openfield Promo": rescatista `e34aeed9-1600-4a9c-b66d-d8ab53153d96`, escalador `8ab1c05a-94c4-424e-afdf-10e6a3b3efb2`, pared `f71bb688-2b81-4581-b4a1-48ee90c81839`, ladera con grieta `36c882a8-a520-4282-aea9-3cf1d1f94b30`.
- **FLUX Upscaler en APIMart:** no está (su página de modelo da 404 y no aparece en su lista de precios). El escalado va por Replicate.
- **Primera prueba:** toma C (5 s, 480p) y su escalado a 4K Creative. Falta elegir el modelo.

## Secuencia del salto (2026-12-27, por aprobar)

Reemplaza la toma C de un solo plano: aislada no se entendía. Tampoco sirve un cuadro que muestre todo a la vez, porque obliga a un ángulo imposible. Cada plano cuenta una cosa y el corte une el lugar. Ella va siempre hacia la derecha; él mira hacia la izquierda.

| # | Plano | Cámara | Velocidad | En el corte |
|---|---|---|---|---|
| 1 | Primer plano de ella: respira y decide | 85 mm, a la altura de los ojos, fija | Real | 2 s |
| 2 | Inserto: el escalador cuelga de la cuerda, agotado | 50 mm, a su altura, leve balanceo | Real | 2 s |
| 3 | Baja a toda velocidad | Drone follow, 5 m detrás y 3 m arriba | Real | 4 s |
| 4 | Salta la grieta de borde a borde | Desde una repisa dentro de la grieta, mirando arriba | Cámara lenta generada | 4 s |
| 5 | Inserto: él oye algo y levanta la vista | Primerísimo plano, acercamiento muy lento | Real | 2 s |
| 6 | Aterriza y sigue | A ras de nieve, tres cuartos | Real | 2 s |

Total en el corte: unos 16 s. Lámina: [secuencia_flux_punto_naranja.jpg](secuencia_flux_punto_naranja.jpg).

El plano 2 puede ir partido en dos insertos si el montaje pide ver antes al escalador.

Fotogramas (assets, workspace "Openfield Promo"): 1 `43fabf70-0cea-43ea-9bb2-9234a5cf1281` · 2 `0c1c95b8-af2c-4b74-ba34-ad7247e65b6d` · 3 `1445d313-0aab-45b0-aa01-7652c4646aa5` · 4 `96c18587-c5fc-4e90-bf05-dc12077e322d` · 5 `6d72188c-7d36-49a5-8537-6d7b7eaac78f` · 6 `fa00b5cc-630a-4ffa-b37b-39f5e52cf2a2`.
