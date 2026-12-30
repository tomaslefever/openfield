# Anuncio Openfield v0.1.25 — "La cuenta"

Anuncio del release, no de un modelo. Lo que vende: la biblioteca ahora dice cuánto costó cada generación, y la app tiene logo y look propios. Worlds y los modelos nuevos de fal no aparecen en imagen porque no están probados en vivo.

## Ficha

- **Duración:** 30 s · **Formato:** 16:9 (master) y adaptación 9:16 · **Texto en pantalla:** inglés
- **Música:** por elegir (tres o cuatro temas rápidos de Artlist). El golpe cae en 0:03, sobre la primera caída.
- **Sonido:** audio nativo de las tomas bajo la música; silencio en 0:21, antes del remate.
- **Historia en una frase:** una doble de riesgo repite una caída cada vez más grande, y sobre cada toma corre la cuenta de lo que costó.
- **Remate:** la película entera costó centavos, y Openfield te muestra la cuenta.

## Planos

| # | Entra | Dur | Imagen | Cámara | Gráfica encima |
|---|---|---|---|---|---|
| 1 | 0:00 | 3 s | Detalle: la doble se venda las muñecas con cinta. Respira. Una claqueta se cierra fuera de foco. | Fija, lente largo, poca profundidad | Nada. Sin logo. |
| 2 | 0:03 | 4 s | Toma 1: cae de espaldas desde un balcón de tercer piso sobre cajas de cartón. | Contrapicado fijo desde el suelo; ella cae hacia cámara | **TAKE 1** + contador de costo que corre mientras cae |
| 3 | 0:07 | 5 s | Toma 2: corre por un pasillo, atraviesa un ventanal y sale al vacío. Cámara lenta en los vidrios. | Travelling lateral que la acompaña de izquierda a derecha; se queda cuando ella sale | **TAKE 2** + el contador sigue sumando |
| 4 | 0:12 | 2 s | Negro. | — | **OPENFIELD 0.1.25** · Know what every take costs. (entra con un golpe) |
| 5 | 0:14 | 7 s | Toma 3: azotea de un rascacielos al amanecer. Corre, salta al vacío. Cámara lenta en el aire, brazos abiertos. | Grúa que sube detrás de ella y se asoma al borde; picado total cuando salta | **TAKE 3** + contador acelerando; a un lado, desglose: images · videos |
| 6 | 0:21 | 3 s | Picado cenital: ella cae hacia un colchón de aire diminuto, muy abajo. Corte un instante antes de tocarlo. | Cenital fija; ella se aleja de cámara | El contador se detiene de golpe. Silencio. |
| 7 | 0:24 | 3 s | La app real: la biblioteca con estas mismas tomas y la píldora de coste abierta. | Captura con leve empuje | **The whole film: $X.** (cifra real de la biblioteca) |
| 8 | 0:27 | 3 s | Placa con el logo nuevo. | — | Openfield — open source. Your keys, your prices. · github.com/tomaslefever/openfield/releases/latest |

Dirección de pantalla: ella corre de izquierda a derecha y cae de arriba abajo. Cada caída es más alta que la anterior: tercer piso, ventanal, rascacielos. Regla de escala: cajas, marco del ventanal y colchón de aire.

## Qué hay que generar

| Pieza | Cómo | Duración | Costo estimado (APIMart, HappyWan 720p) |
|---|---|---|---|
| Hoja de la doble (4 vistas, fondo gris) | Nano-Banana 2.1, 2K | — | ≈ $0.04 |
| Locaciones: fachada con balcón, pasillo con ventanal, azotea al amanecer | 3 imágenes 2K | — | ≈ $0.12 |
| Toma A: planos 1 y 2 | Video con referencias | 8 s | ≈ $0.69 |
| Toma B: plano 3, con cámara lenta pedida en el prompt | Video con referencias | 6 s | ≈ $0.51 |
| Toma C: planos 5 y 6, con cámara lenta en el aire | Video con referencias | 10 s | ≈ $0.86 |

Modelo elegido por Tomás: HappyWan (Wan 4.0) en APIMart, 720p, $0.0857/s. Total estimado: ≈ $2.06 de video y ≈ $2.22 con las imágenes, una generación por toma. Si la adaptación 9:16 no aguanta el recorte en la toma C (la caída es vertical), se genera una versión 9:16 de esa toma: ≈ $0.86 más.

El plano 7 no se genera: es una captura de la biblioteca real del workspace "Openfield Promo" con estas tomas.

## Prompts

**Toma A (8 s)**
> Image 1 is the stuntwoman, Image 2 the building with the balcony. Extreme close-up of her hands wrapping white tape around her wrists, static camera, long lens, shallow focus; a film slate claps out of focus behind. She exhales. At second 3, cut to a static low-angle shot from the ground: she falls backwards off a third-floor balcony toward the camera and lands in a pile of cardboard boxes that burst outward. Real speed, no slow motion. Overcast daylight, a film crew visible at the edges.

**Toma B (6 s)**
> Image 1 is the stuntwoman, Image 2 the corridor with the floor-to-ceiling window. Lateral tracking shot following her as she sprints left to right down the corridor and crashes through the window into open air. From the moment she hits the glass, extreme slow motion: shards hang around her, her arms cover her face. The camera stops at the window frame as she leaves it. Glass crash, then muffled air.

**Toma C (10 s)**
> Image 1 is the stuntwoman, Image 2 the skyscraper rooftop at dawn. A crane shot rises behind her as she runs left to right across the rooftop and leaps off the edge. As she leaves the edge, extreme slow motion: arms spread, the city far below, the camera tilts over the edge to a full top-down view. At second 7, real speed again, static top-down shot: she falls away from the camera toward a tiny orange airbag on the street far below. Ends a moment before she reaches it. Wind, no music.

## Gráficas

En Remotion, blanco sobre imagen y rojo de marca `#D4351A`: rótulo TAKE n, contador de costo que corre con cada toma, desglose images · videos, título del release que entra con el golpe, remate con la cifra y placa con el logo nuevo. Un sonido por elemento.

## Antes de publicar

- La cifra del remate sale de la biblioteca de Openfield para las tomas que queden en el corte. Decir si es coste reportado por el proveedor o estimado con el precio de lista.
- Worlds, los modelos nuevos de fal y `provider_balances` no están probados en vivo: no se prometen en el video.
- HappyWan solo está probado en vivo en APIMart (estándar); KIE, fal, MachGen y Prime no.

## Estado al 2026-12-25

- **Música:** "Reve D'amour" (Daniel Brown, Artlist, 168 BPM). Entra desde su segundo 8,57 para que el golpe caiga en 0:03. En 0:21 salta a su segundo 117,1 (tramo quieto) y el segundo golpe cae en 0:24, sobre la placa de la cuenta.
- **Remate real:** $2.06 = 24 s × $0.0857/s, precio de lista de HappyWan 720p en APIMart. No incluye las 4 imágenes de referencia. La app instalada no devolvió el costo reportado por el proveedor.
- **Plano 7:** no es una captura de la app; es una placa hecha en Remotion con la cifra. La captura real de la biblioteca queda pendiente hasta tener la 0.1.25 instalada con estas tomas.
- **Resolve:** proyecto "Openfield Promo", timeline "La cuenta v1 16x9" en `Outputs/La cuenta`. Niveles sin mezclar (la API no fija el volumen de clip).
- **9:16:** gráficas renderizadas e importadas (`*_9x16.mov`); la timeline vertical no está armada.

## Texto de la publicación

**Español**
> Openfield 0.1.25: ahora sabes cuánto cuesta cada toma.
> Este anuncio son 3 tomas, 24 segundos de video generado con HappyWan. Costo a precio de lista: US$2,06. La biblioteca te lo suma sola, por modelo y por filtro.
> También: logo y diseño nuevos, y el botón de generar te muestra el precio antes de hacer clic.
> Open source. Tus claves, tus precios.
> github.com/tomaslefever/openfield/releases/latest

**English**
> Openfield 0.1.25: know what every take costs.
> This ad is 3 takes, 24 seconds of video generated with HappyWan. List price: $2.06. Your library now adds it up for you, by model and by filter.
> Also new: a logo, a design system, and a Generate button that shows the price before you click.
> Open source. Your keys, your prices.
> github.com/tomaslefever/openfield/releases/latest

**X**
> Openfield 0.1.25 is out. This whole ad cost $2.06 to generate, and the app now tells you that itself. Open source, your keys, your prices → github.com/tomaslefever/openfield/releases/latest
