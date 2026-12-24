# Anuncio Muse Video 2 — versión batalla épica

Reemplaza el enfoque de catálogo de [anuncio-muse-video-2.md](anuncio-muse-video-2.md). Una sola historia con vértigo; las capacidades del modelo aparecen encima como "así se hizo".

## Ficha

- **Duración:** 30 s · **Formato:** 9:16, 720×1280 · **Texto en pantalla:** inglés
- **Música:** "Fuel" (Hertzium, Artlist) desde su segundo 30. El golpe cae en 0:03, sobre el inicio de la carga.
- **Sonido:** el audio nativo de las tomas (cuerno, gritos, acero) se mezcla bajo la música; la música se corta a silencio en 0:24.
- **Historia en una frase:** una lancera sola carga contra un ejército, lo atraviesa, y cuando cree haber ganado aparece algo mucho más grande.
- **Remate:** todo eso costó centavos.

## Planos

| # | Entra | Dur | Imagen | Cámara | Gráfica encima |
|---|---|---|---|---|---|
| 1 | 0:00 | 3 s | Primerísimo plano del ojo de la lancera bajo el casco. Una flecha pasa rozando. Ella no parpadea. Suena un cuerno. | Fija, lente largo | Nada. Sin logo. |
| 2 | 0:03 | 5 s | Ella arranca a correr. Detrás, su ejército; al frente, la línea enemiga viene de frente. | Travelling bajo a ras de suelo, de espaldas a ella, rápido | El prompt se escribe palabra por palabra en la parte baja |
| 3 | 0:08 | 2 s | Corte seco en el instante del choque. Pantalla negra. | — | **MUSE VIDEO 2** · now in Openfield (entra con el golpe) |
| 4 | 0:10 | 8 s | La pelea, en una sola toma: ella esquiva, gira, derriba a dos, pasa bajo un caballo que se encabrita, sigue avanzando. | Cámara en mano que la sigue de cerca y la rodea por la derecha | Segundo 1–3: tres tarjetas de referencia (personaje, armadura, estandarte) vuelan y se "pegan" a ella. Luego contador **ONE TAKE 00:00→00:15** |
| 5 | 0:18 | 6 s | Silencio de golpe en la batalla. El suelo tiembla, los soldados miran hacia la colina. Una bestia de guerra colosal asoma sobre la cresta, entre humo. | Tilt lento hacia arriba desde los soldados (referencia de escala) hasta la bestia | Contador de costo subiendo en vivo: $0.07 … $0.21 … $0.37 |
| 6 | 0:24 | 3 s | Ella sola frente a la bestia. Levanta la lanza. Quieto. Corte antes del impacto. | Fija, plano general, ella pequeña abajo | **Made for $0.37.** (la cifra final sale del gasto real) |
| 7 | 0:27 | 3 s | Placa blanca | — | Openfield — open source. Your keys, your prices. · github.com/tomaslefever/openfield |

Dirección de pantalla: ella avanza siempre de izquierda a derecha; la bestia aparece arriba a la derecha.

## Qué hay que generar

| Pieza | Cómo | Duración | Costo en APIMart |
|---|---|---|---|
| Hoja de personaje de la lancera (4 vistas, fondo gris) | Imagen | — | ≈ $0.04 |
| Estandarte y armadura enemiga, campo de batalla, bestia | 3 imágenes | — | ≈ $0.12 |
| Toma A: planos 1 y 2 (ojo, flecha, carga) | Muse Video 2 con referencias | 8 s | ≈ $0.10 |
| Toma B: plano 4, la pelea en una toma | Muse Video 2 con referencias | 15 s | ≈ $0.18 |
| Toma C: planos 5 y 6 (bestia y cara a cara) | Muse Video 2 con referencias | 9 s | ≈ $0.11 |

Total estimado: ≈ $0.55 con una generación por toma. La cifra del remate ("Made for $…") cuenta solo el video que queda en el corte.

## Prompts

**Toma A (8 s)**
> Image 1 is the lancer, Image 2 the battlefield. Extreme close-up of her eye under a dented bronze helmet, static camera, long lens. An arrow whips past her face left to right; she does not blink. A war horn sounds. At second 3, cut to a low tracking shot at ground level behind her as she sprints forward left to right across a muddy plain, her army running behind her, an enemy shield wall charging toward camera. Dust, overcast light, handheld energy. Ends one step before the two lines collide. No slow motion.

**Toma B (15 s)**
> Image 1 is the lancer, Image 2 the enemy soldiers and their red banner, Image 3 the battlefield. One continuous handheld take, no cuts. The camera follows her from one metre behind and slowly arcs to her right side. She ducks a sword, spins, trips one soldier with the spear shaft, drives past a second, slides under a rearing horse and keeps moving forward left to right. Mud, sparks, shouting, steel on steel. Camera ends on her profile, breathing hard, still advancing.

**Toma C (9 s)**
> Image 1 is the lancer, Image 2 the colossal war beast, Image 3 the battlefield. The fighting stops; the ground trembles and soldiers turn to look at a hill on the right. Slow tilt up from their helmets to the ridge, where a colossal armoured war beast rises through smoke, towering over the army. At second 6, cut to a static wide shot: the lancer alone, small at the bottom of frame, facing the beast. She raises her spear and holds. Wind, a low rumble, no music.

## Gráficas

Hechas por código, no como rótulos fijos: prompt que se tipea, tarjetas de referencia con movimiento, contadores de tiempo y de costo, título que entra con el golpe. Tipografía única, blanco sobre imagen, un solo color de acento.

## Antes de publicar

- Solo APIMart está probado en vivo con Muse Video 2.
- La cifra del remate se calcula con el precio de lista de APIMart ($0.012/s), no con la facturación.
- Confirmar el link del repo.
