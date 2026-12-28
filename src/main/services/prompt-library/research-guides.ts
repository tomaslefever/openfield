/**
 * Templates distilled from creators' production guides (Higgsfield blog and workshop, December
 * 2026) and rewritten for Openfield: locations, clay and swatches, casting, video IDs, phone-shot
 * selfies and one-take animated shorts. Wording is ours; the method behind each one is in the
 * skills film-production, ugc-reel-creator, motion-design and animated-shorts.
 *
 * Prompts name references as "Image 1", in the order they are passed to generate.
 */
import { type BuiltinPrompt, type PromptVariable } from './types'

const S = {
  pipeline: { title: 'Higgsfield · Workshop "AI Filmmaking: The $2M Pipeline" (dic 2026)', url: 'https://higgsfield.ai' },
  filmWorkflow: { title: '@sketchyphenomena · AI Film Workflow (dic 2026)', url: 'https://higgsfield.ai/@sketchyphenomena/blogs/ai-film-workflow' },
  motion: { title: '@sanjii · Motion design with Claude Opus 5.6 (dic 2026)', url: 'https://higgsfield.ai/@sanjii/blogs/how-to-make-motion-design-with-claude-opus-5-6-skill-12-promptss' },
  fivePrompts: { title: '@sanjii · 5 Things to Know and 5 Prompts to Try (dic 2026)', url: 'https://higgsfield.ai/@sanjii/blogs/claude-opus-5-6-5-things-to-know-and-5-prompts-to-try' },
  ugc: { title: '@cicino1919 · Tu propio creador de UGC con IA (dic 2026)', url: 'https://higgsfield.ai/@cicino1919/blogs/c-mo-crear-tu-propio-creador-de-ugc-con-ia' },
  fashion: { title: '@dash_directed · High Fashion (dic 2026)', url: 'https://higgsfield.ai/@dash_directed/blogs/high-fashion-prada-balenciaga-gucci-lv-moncler' },
  wanAnimation: { title: '@higgsfield.studio · HappyWan For Animation (dic 2026)', url: 'https://higgsfield.ai/@higgsfield.studio/blogs/happywan-for-animation' },
  wanDraft: { title: '@mintaka · Happy Wan draft mode (dic 2026)', url: 'https://higgsfield.ai/@mintaka/blogs/happy-wan-draft-mode' },
  wanTutorial: { title: '@vishastudio · Happy WAN with skills and tutorial (dic 2026)', url: 'https://higgsfield.ai/@vishastudio/blogs/happy-wan-with-skills-and-tutorial' },
  scale: { title: '@funnyuniverse · The Scale Blueprint (dic 2026)', url: 'https://higgsfield.ai/@funnyuniverse/blogs/how-to-make-ai-worlds-feel-truly-massive-the-scale-blueprint' },
  directing: { title: '@sha_higgs · The Art of Directing AI Images (dic 2026)', url: 'https://higgsfield.ai/@sha_higgs/blogs/beyond-prompt-engineering-the-art-of-directing-ai-images' },
  vector: { title: '@religiousotter1197 · Estilo Vox MOTION (dic 2026)', url: 'https://higgsfield.ai/@religiousotter1197/blogs/estilo-vox-motion' },
  vectorEn: { title: '@sanjii · 100% Vox-style Motion Graphic (dic 2026)', url: 'https://higgsfield.ai/@sanjii/blogs/100-vox-style-motion-graphic' },
  shorts: { title: '@mrmiro · AI Shorts with Claude Opus 5.6 and Muse Video 2 (dic 2026)', url: 'https://higgsfield.ai/@mrmiro/blogs/how-to-make-ai-shorts-with-claude-opus-5-6-and-muse-video-2-3-free-skills-that-save-your-credits' },
}

const IMG = ['nano-banana', 'seedream', 'gpt-image', 'flux', 'qwen-image']
/** Video models that take images as references, not only as a start frame */
const REF_VID = ['seedance', 'muse', 'kling', 'wan', 'veo']
const LONG_VID = ['muse', 'seedance', 'wan']

const CAPTURE: PromptVariable = { name: 'capture', description: 'Cámara, lente, apertura e ISO', example: 'full-frame cinema camera, 32mm lens, f/2.8, ISO 800' }
const LIGHT: PromptVariable = { name: 'light', description: 'UNA fuente de luz motivada y su dirección', example: 'one hard shaft of late-afternoon sun entering through the blinds on the left' }

export const GUIDE_PROMPTS: BuiltinPrompt[] = [
  // ─── Locaciones ──────────────────────────────────────────────
  {
    id: 'of:guide-location-three-quarter',
    name: 'Locación vacía en tres cuartos con ancla',
    kind: 'image',
    category: 'storyboard',
    description: 'Imagen maestra de una locación, sin personas: ángulo de tres cuartos con profundidad, una fuente de luz motivada y un objeto grande que sirve de ancla para ubicar a los personajes.',
    tags: ['locación', 'location', 'escenario', 'set', 'tres cuartos', 'ancla', 'cine', 'referencia', 'ambiente', 'vacío'],
    models: IMG,
    types: ['consistency', 'photorealism', 'storyboard'],
    template:
      'Photograph of an empty film location: {{place}}. Three-quarter view from a corner at eye level, so two walls, the floor and the depth of the room are all visible. ' +
      'The landmark of the space is {{anchor}}, large and fully in frame. Light: {{light}}, with natural falloff and shadows that still hold texture; every bright area has a visible source. ' +
      'Real, used surfaces: {{wear}}. {{capture}}. Fine organic grain, muted natural color. The place is empty of people, with no text and no decorative neon.',
    variables: [
      { name: 'place', description: 'El lugar, época y tipo', example: 'a small roadside diner in the early 1990s, closed for the night' },
      { name: 'anchor', description: 'Objeto grande que ordena el espacio', example: 'a long red counter with chrome stools' },
      LIGHT,
      { name: 'wear', description: 'Desgaste donde realmente se acumularía', example: 'scuffed linoleum by the door, faded vinyl seats, fingerprints on the glass' },
      CAPTURE,
    ],
    guidance: [
      'Aprueba solo si puedes señalar la fuente de luz, hay un ancla clara y se ven esquinas, piso y profundidad.',
      'Genera a la máxima resolución: el modelo de video solo usa el detalle que recibe.',
      'Guarda una línea fija (ángulo, luz, ancla) y repítela igual en todos los prompts de la escena.',
      'Sigue con "of:guide-location-reverse" para tener plano y contraplano.',
    ],
    aspectRatios: ['16:9', '21:9', '9:16'],
    sources: [S.pipeline],
  },
  {
    id: 'of:guide-location-reverse',
    name: 'Contraplano de una locación (180°)',
    kind: 'image',
    category: 'storyboard',
    description: 'El ángulo opuesto de una locación ya aprobada, con la misma luz vista desde el otro lado. Permite montar plano y contraplano sin que el lugar cambie.',
    tags: ['contraplano', 'reverse', 'reverse shot', 'locación', '180', 'continuidad', 'diálogo', 'cine'],
    models: IMG,
    types: ['consistency', 'storyboard', 'editing'],
    template:
      'Image 1 is an approved film location. Show the same room from the opposite side: the camera now stands at {{new_position}} and looks back toward {{looks_at}}. ' +
      'Same architecture, furniture, materials, objects and time of day as Image 1. The light is the same source, {{light}}, now seen from the other side, so shadows fall {{shadow_direction}}. ' +
      'The wall that was behind the camera in Image 1 is now visible: {{new_wall}}. Same lens character, grain and color as Image 1. Empty of people.',
    variables: [
      { name: 'new_position', description: 'Dónde está ahora la cámara', example: 'the far end of the counter, at eye level' },
      { name: 'looks_at', description: 'Hacia dónde mira', example: 'the entrance door' },
      LIGHT,
      { name: 'shadow_direction', description: 'Dirección de las sombras desde aquí', example: 'toward the camera' },
      { name: 'new_wall', description: 'Qué hay en la pared que no se veía', example: 'the glass door, a coat rack and a payphone' },
    ],
    guidance: [
      'Referencia: la locación aprobada como Image 1.',
      'Describe la pared nueva: si no, el modelo la inventa distinta en cada intento.',
      'Compara ambos ángulos: mismos objetos, misma temperatura de color y sombras coherentes.',
    ],
    aspectRatios: ['16:9', '21:9', '9:16'],
    sources: [S.pipeline],
  },
  {
    id: 'of:guide-clay-layout',
    name: 'Maqueta de arcilla gris (solo geometría)',
    kind: 'image',
    category: 'storyboard',
    description: 'Paso 1 de un set inventado: forma, distribución y encuadre en arcilla gris, sin color ni textura. Después se le aplican los materiales con muestras.',
    tags: ['clay', 'arcilla', 'maqueta', 'layout', 'geometría', 'set', 'blockout', 'greybox', 'locación'],
    models: IMG,
    types: ['consistency', 'storyboard'],
    template:
      'Untextured grey clay model of {{set}}. Layout: {{layout}}. Camera: {{framing}}. ' +
      'Every surface is the same matte mid-grey clay, with clean readable shapes and correct real-world scale. Soft even light that only describes volume. ' +
      'Geometry and framing only: one grey color, smooth surfaces, no materials, no text, no people.',
    variables: [
      { name: 'set', description: 'El lugar inventado', example: 'an abandoned desert radio station built into a crashed cargo plane' },
      { name: 'layout', description: 'Qué hay y dónde, por zonas', example: 'open fuselage in the center, control desk on the left third, antenna mast behind it, stairs of crates on the right' },
      { name: 'framing', description: 'Encuadre y ángulo', example: 'three-quarter view, eye level, wide shot' },
    ],
    guidance: [
      'Usa un modelo fuerte en seguir instrucciones de composición.',
      'Corrige aquí la distribución: es la etapa más barata.',
      'Sigue con "of:guide-material-swatch" y luego "of:guide-clay-recombine".',
    ],
    aspectRatios: ['16:9', '21:9', '9:16'],
    sources: [S.pipeline],
  },
  {
    id: 'of:guide-material-swatch',
    name: 'Muestra de material (swatch)',
    kind: 'image',
    category: 'style',
    description: 'Paso 2: una foto cercana de un solo material real, con la luz de la escena. Una imagen por material (arena, metal oxidado, pintura saltada, piedra).',
    tags: ['swatch', 'muestra', 'material', 'textura', 'superficie', 'macro', 'set', 'realismo'],
    models: IMG,
    types: ['style-reference', 'photorealism'],
    template:
      'Close photograph of a real surface filling the whole frame: {{material}}. Visible detail: {{detail}}. ' +
      'Lit by {{light}}, raking across the surface so its relief is visible. {{capture}}. ' +
      'Natural irregular pattern, true color, organic grain. Only the material: no objects, no border, no text.',
    variables: [
      { name: 'material', description: 'Un solo material', example: 'aircraft aluminium with sun-bleached orange paint' },
      { name: 'detail', description: 'Imperfecciones reales', example: 'paint flaking at the rivets, rust streaks running down, fine sand in the seams' },
      { ...LIGHT, example: 'low desert sun from the right' },
      { ...CAPTURE, example: 'full-frame camera, 100mm macro lens, f/5.6, ISO 200' },
    ],
    guidance: ['Funciona mejor con un modelo de look fotográfico.', 'Una muestra por material y todas con la misma luz.', 'Si el patrón se repite como baldosa, regenera.'],
    aspectRatios: ['1:1'],
    sources: [S.pipeline],
  },
  {
    id: 'of:guide-clay-recombine',
    name: 'Arcilla + muestras = set terminado',
    kind: 'image',
    category: 'storyboard',
    description: 'Paso 3: une la maqueta gris con las muestras de material y dice qué manda cada imagen. Da un set con distribución exacta y superficies creíbles.',
    tags: ['clay', 'arcilla', 'swatch', 'recombinar', 'set', 'locación', 'multi referencia', 'materiales'],
    models: IMG,
    types: ['consistency', 'editing', 'photorealism'],
    template:
      'Turn the clay model of Image 1 into a finished photograph of a real place. ' +
      'Image 1 defines geometry, layout and framing only: keep every shape and position, and replace all of its grey clay. ' +
      'Surfaces come only from the other images: {{material_map}}. ' +
      'Light: {{light}}, with natural falloff and contact shadows. {{capture}}. Wear appears where it would really build up. Empty of people, no text.',
    variables: [
      { name: 'material_map', description: 'Qué superficie sale de cada imagen, en orden de carga', example: 'Image 2 is the skin of the fuselage, Image 3 is the ground, Image 4 is the control desk' },
      { ...LIGHT, example: 'low desert sun from the right, one warm work lamp on the desk' },
      CAPTURE,
    ],
    guidance: [
      'Orden de referencias: la arcilla primero y después las muestras, en el orden de material_map.',
      'Si queda gris en alguna zona, nombra esa superficie y su imagen. Repite desde los originales, no edites la edición.',
    ],
    aspectRatios: ['16:9', '21:9', '9:16'],
    sources: [S.pipeline],
  },
  {
    id: 'of:guide-location-test-clip',
    name: 'Clip de prueba de locación vacía',
    kind: 'video',
    category: 'storyboard',
    description: 'Borrador corto que recorre una locación sin personajes para comprobar que muebles, luz y sombras se mantienen antes de rodar la escena.',
    tags: ['prueba', 'test', 'locación', 'vacío', 'continuidad', 'borrador', 'draft', 'set'],
    models: REF_VID,
    types: ['consistency', 'camera-motion'],
    template:
      'The empty location of Image 1, and its opposite view in Image 2. One continuous shot: the camera starts at {{start}} and moves slowly to {{end}}, at eye level. ' +
      'Architecture, furniture and objects stay exactly where the images show them, parked and still. The light is constant: {{light}}. ' +
      'Only small natural motion: {{ambient_motion}}. Sound: {{ambience}}. The place stays empty of people, with no music and no text.',
    variables: [
      { name: 'start', description: 'Punto de partida de la cámara', example: 'the entrance, looking at the counter' },
      { name: 'end', description: 'Punto de llegada', example: 'the far end of the counter, looking back at the door' },
      LIGHT,
      { name: 'ambient_motion', description: 'Movimiento mínimo del lugar', example: 'dust in the light, a slow ceiling fan' },
      { name: 'ambience', description: 'Sonido ambiente', example: 'fridge hum and distant road traffic' },
    ],
    guidance: ['Hazlo en borrador o en la resolución más baja.', 'Mira solo tres cosas: muebles quietos, color constante, sombras coherentes.', 'Después repite la prueba con el personaje en un primer plano y un plano abierto.'],
    aspectRatios: ['16:9', '9:16'],
    durationSeconds: 5,
    sources: [S.pipeline],
  },

  {
    id: 'of:guide-massive-world',
    name: 'Mundo monumental con escala creíble',
    kind: 'image',
    category: 'storyboard',
    description: 'Un lugar gigantesco que no parece maqueta: persona como medida, tres niveles de tamaño, tres capas de profundidad y cámara a la altura de los ojos.',
    tags: ['escala', 'scale', 'monumental', 'gigante', 'mundo', 'fantasía', 'ciudad', 'épico', 'worldbuilding', 'profundidad'],
    models: IMG,
    types: ['photorealism', 'consistency', 'storyboard'],
    template:
      'Film still inside {{place}}. The camera stands at {{camera}}, within the place, not above it. ' +
      '{{person}} is next to {{anchor}}, and {{relation}}.\n' +
      'Three sizes are visible: human-sized {{human_level}}; {{large_level}} that a person could walk up to; and {{monumental_level}} forming the skyline.\n' +
      'Three depth layers: close to the lens, {{foreground}} with sharp texture; in the middle, {{route}}; far away, the largest structures, paler through natural haze.\n' +
      'Doors, stairs and balconies are the right size for the people who live there, with lit windows and signs of use. Light: {{light}}. ' +
      'Deep focus, natural falloff, real weathered materials whose texture gets finer with distance. A real inhabited place at full size. No text.',
    variables: [
      { name: 'place', description: 'El lugar', example: 'a harbor city carved into the inner wall of an extinct volcano' },
      { name: 'camera', description: 'Altura y posición dentro del lugar', example: 'eye level at the end of a wooden pier' },
      { name: 'person', description: 'Quién da la medida', example: 'A dock worker carrying a coil of rope' },
      { name: 'anchor', description: 'Objeto de tamaño conocido', example: 'a small rowing boat' },
      { name: 'relation', description: 'Relación de tamaño explícita', example: 'she is shorter than one stone block of the nearest foundation' },
      { name: 'human_level', description: 'Nivel humano', example: 'doors, ladders and fish crates' },
      { name: 'large_level', description: 'Nivel grande', example: 'stone cranes and four-storey warehouses' },
      { name: 'monumental_level', description: 'Nivel monumental', example: 'towers and bridges climbing the crater wall' },
      { name: 'foreground', description: 'Primer término con textura', example: 'a wet mooring post wrapped in rope' },
      { name: 'route', description: 'Camino del personaje', example: 'the pier leading to a wide staircase' },
      { name: 'light', description: 'Luz motivada', example: 'morning sun entering through the crater mouth high on the right' },
    ],
    guidance: [
      'Escribe relaciones de tamaño, no adjetivos como "épico" o "colosal".',
      'Anota el mapa (qué hay delante, a la derecha y detrás) y repítelo en cada ángulo.',
      'No metas todo el mundo en un cuadro: haz varios planos desde dentro.',
    ],
    aspectRatios: ['16:9', '21:9', '9:16'],
    sources: [S.scale],
  },
  {
    id: 'of:guide-massive-world-move',
    name: 'Recorrido dentro de un mundo monumental',
    kind: 'video',
    category: 'storyboard',
    description: 'La cámara acompaña a un personaje por un lugar enorme; el paralaje entre lo cercano y lo lejano hace sentir el tamaño.',
    tags: ['escala', 'paralaje', 'parallax', 'monumental', 'mundo', 'travelling', 'tracking', 'fantasía', 'épico'],
    models: REF_VID,
    types: ['camera-motion', 'consistency'],
    template:
      'One continuous shot inside the place of Image 1, with the character of Image 2. It opens on the framing of Image 1.\n' +
      'The camera is at {{height}} and moves {{move}}, at walking pace, beside the character, who {{action}}.\n' +
      'Parallax: {{foreground}} passes quickly close to the lens, {{middle}} moves at a medium pace, and {{far}} barely shifts, paler through natural haze.\n' +
      'Map, fixed for the whole shot: {{map}}. Each landmark stays where it is, one of each.\n' +
      'The character keeps the same size relative to {{reference_object}}. Small signs of life at human size: {{life}}. ' +
      'Light: {{light}}. Sound: {{sound}}, with the long echo of a very large space. No music, no text.',
    variables: [
      { name: 'height', description: 'Altura de cámara', example: 'chest height' },
      { name: 'move', description: 'Dirección', example: 'from left to right along the pier' },
      { name: 'action', description: 'Qué hace el personaje', example: 'walks toward the staircase and looks up once' },
      { name: 'foreground', description: 'Capa cercana', example: 'a row of wet mooring posts' },
      { name: 'middle', description: 'Capa media', example: 'the moored boats and cranes' },
      { name: 'far', description: 'Capa lejana', example: 'the towers on the crater wall' },
      { name: 'map', description: 'Puntos fijos', example: 'staircase ahead, water on the right, warehouses on the left' },
      { name: 'reference_object', description: 'Medida', example: 'the doors and steps' },
      { name: 'life', description: 'Vida a escala humana', example: 'two porters on the stairs, laundry on a balcony, gulls' },
      { name: 'light', description: 'Luz', example: 'morning sun from high on the right' },
      { name: 'sound', description: 'Sonido', example: 'steps on wood, water, distant hammering' },
    ],
    guidance: [
      'Cámara lenta y desde dentro: un vuelo rápido por encima achica el lugar.',
      'Si parece maqueta, corrige la cámara y el ancla humana antes de agregar edificios.',
    ],
    aspectRatios: ['16:9', '21:9', '9:16'],
    durationSeconds: 8,
    sources: [S.scale],
  },

  // ─── Personajes ──────────────────────────────────────────────
  {
    id: 'of:guide-casting-closeup',
    name: 'Casting: retrato en fondo gris',
    kind: 'image',
    category: 'character',
    description: 'Primeros planos para elegir la cara de un personaje, como en un casting. Describe solo lo que exige el guion y deja variar el resto entre los candidatos.',
    tags: ['casting', 'cara', 'retrato', 'personaje', 'actor', 'actriz', 'close-up', 'candidatos', 'audición'],
    models: IMG,
    types: ['character-sheet', 'photorealism'],
    template:
      'Casting photograph of {{role}}, an adult of about {{age}}. Head-and-shoulders close-up, looking just past the camera, plain neutral grey background. {{must_have}}. ' +
      'A real, specific face: natural asymmetry, visible pores, small blemishes, a readable iris color and one catchlight in each eye. ' +
      'Soft light from one side with gentle shape on the face, neutral color. {{capture}}. Plain simple clothing, no makeup look, no retouching.',
    variables: [
      { name: 'role', description: 'El papel en pocas palabras', example: 'a night-shift truck driver who has not slept' },
      { name: 'age', description: 'Edad (adulto)', example: '45' },
      { name: 'must_have', description: 'Solo lo que el guion exige', example: 'Broken nose, healed long ago', optional: true },
      { ...CAPTURE, example: 'full-frame camera, 85mm lens, f/2.8, ISO 400' },
    ],
    guidance: [
      'Acuerda antes con el usuario cuántos candidatos y el costo total.',
      'Una descripción larga da siempre la misma cara: escribe poco.',
      'Elige la cara primero y prueba el vestuario aparte. Después arma la hoja de personaje con el elegido como referencia.',
    ],
    aspectRatios: ['3:4', '4:5', '1:1'],
    sources: [S.pipeline],
  },
  {
    id: 'of:guide-sheet-single-face',
    name: 'Hoja de personaje de 3 paneles con una sola cara',
    kind: 'image',
    category: 'character',
    description: 'Variante de rescate para cuando la cara cambia en planos abiertos: un retrato grande y dos cuerpos cortados en el cuello, así el modelo tiene una única cara que seguir. No reemplaza la hoja de 4 vistas.',
    tags: ['character sheet', 'hoja de personaje', '3 paneles', 'cara', 'deriva', 'consistencia', 'plano abierto', 'rescate'],
    models: IMG,
    types: ['character-sheet', 'consistency'],
    template:
      'Reference sheet of the person in Image 1, three panels side by side on a plain grey background. ' +
      'Panel 1, about a third of the sheet: a large three-quarter portrait, sharp, with the same face, hair and skin as Image 1. ' +
      'Panel 2: the outfit from the front, full body, framed from the base of the neck down to the shoes. Panel 3: the same outfit from the back, framed the same way. ' +
      'The face appears only once, in panel 1. Outfit: {{outfit}}. Same scale in panels 2 and 3, soft even studio light, photorealistic fabric and skin, no text or labels.',
    variables: [{ name: 'outfit', description: 'Vestuario completo, con calzado', example: 'faded denim jacket, grey hoodie, black work trousers, worn brown boots' }],
    guidance: [
      'Úsala solo si la cara deriva con la hoja normal; la hoja de 4 vistas sigue siendo la principal.',
      'Referencia: el retrato original aprobado, no otra hoja.',
      'Hoja nueva por cada estado (ropa mojada, herida), siempre desde la cara original.',
    ],
    aspectRatios: ['16:9'],
    sources: [S.pipeline],
  },
  {
    id: 'of:guide-video-id',
    name: 'Video ID de personaje (voz y gestos)',
    kind: 'video',
    category: 'character',
    description: 'Clip de unos 10 s del personaje en fondo gris, moviéndose y hablando con su voz definitiva. Aprobado, se usa como referencia de video para que voz y comportamiento no cambien entre clips.',
    tags: ['video id', 'voz', 'personaje', 'identidad', 'referencia de video', 'consistencia', 'gestos', 'cine'],
    models: REF_VID,
    types: ['consistency', 'character-sheet', 'dialogue'],
    template:
      'Identity clip of the person in Image 1, on a plain neutral grey background with soft even light. Same face, hair and outfit as Image 1.\n' +
      '0-5s: close-up. {{pronoun}} looks near the camera and says, {{delivery}}: "{{line1}}"\n' +
      '5-10s: cut to full body, standing. {{small_action}}, then says: "{{line2}}"\n' +
      'Voice: {{voice}}. Relaxed, natural movement, blinking and breathing. Clean dry voice recording, no music, no captions.',
    variables: [
      { name: 'pronoun', description: 'Cómo nombrar al personaje', example: 'She' },
      { name: 'delivery', description: 'Cómo lo dice', example: 'tired but amused' },
      { name: 'line1', description: 'Primera frase', example: 'I told you the bridge was closed. Nobody listens to me.' },
      { name: 'small_action', description: 'Un gesto propio', example: 'She rubs the back of her neck and shifts her weight' },
      { name: 'line2', description: 'Segunda frase', example: 'Fine. We walk.' },
      { name: 'voice', description: 'Voz: edad, tono, acento, ritmo (repetir igual en toda la pieza)', example: 'low, slightly hoarse woman in her forties, Chilean accent, unhurried' },
    ],
    guidance: [
      'Referencia: la hoja del personaje como Image 1; si ya existe la voz, pásala como referencia de audio.',
      'Aprueba primero la voz. Después adjunta el clip en modelos que acepten referencias de video.',
      'Si es una persona real, primero su consentimiento.',
    ],
    aspectRatios: ['16:9', '9:16'],
    durationSeconds: 10,
    sources: [S.pipeline],
  },
  {
    id: 'of:guide-prop-id',
    name: 'Prop ID: cómo funciona un objeto',
    kind: 'video',
    category: 'product',
    description: 'Clip corto que muestra cómo se abre, enciende o transforma un objeto. Se usa como referencia de video en todos los planos donde aparece, para que funcione siempre igual.',
    tags: ['prop', 'objeto', 'mecanismo', 'utilería', 'referencia de video', 'consistencia', 'producto', 'transformación'],
    models: REF_VID,
    types: ['consistency', 'product'],
    template:
      'Demonstration clip of the object in Image 1 on a plain neutral grey background, soft even light, locked-off camera, three-quarter view, whole object in frame. ' +
      'Its shape, parts, color and size stay exactly as in Image 1. It works once, slowly and clearly: {{mechanism}}. End state: {{end_state}}, held still for one second. ' +
      'Rigid parts stay rigid and move only at their joints. Sound: {{sound}}. No hands, no text, no music.',
    variables: [
      { name: 'mechanism', description: 'Pasos en orden', example: 'the lid unlocks with a quarter turn, lifts on its hinge, and the inner ring rises two centimetres and lights up amber' },
      { name: 'end_state', description: 'Cómo queda al final', example: 'lid open at 90 degrees, ring lit' },
      { name: 'sound', description: 'Sonidos del objeto', example: 'a metal click, a soft motor, a low hum' },
    ],
    guidance: ['Un solo mecanismo por clip.', 'Aprobado, adjúntalo como referencia de video junto a la imagen del objeto, en modelos que lo acepten.'],
    aspectRatios: ['16:9', '1:1'],
    durationSeconds: 5,
    sources: [S.pipeline],
  },

  // ─── UGC selfie ──────────────────────────────────────────────
  {
    id: 'of:guide-ugc-selfie-portrait',
    name: 'Retrato selfie de creador UGC',
    kind: 'image',
    category: 'ugc',
    description: 'Selfie de cámara frontal de una persona inventada, con marcas que permiten reconocerla después. Es la referencia de identidad para los videos de un creador que se graba solo.',
    tags: ['ugc', 'selfie', 'creador', 'influencer', 'retrato', 'teléfono', 'cámara frontal', 'realista', 'piel'],
    models: IMG,
    types: ['ugc', 'photorealism', 'character-sheet'],
    template:
      'Ordinary phone front-camera selfie, vertical, taken at arm\'s length from slightly above eye level. Framed from the top of the head to mid-chest, part of the extended arm at the edge of the frame, the phone itself out of view.\n' +
      'An adult of about {{age}} with mature bone structure: {{face}}. Identifying marks: {{marks}}. {{hair}}.\n' +
      'Real skin: visible pores, uneven tone, faint shadows under the eyes, slight asymmetry, matte finish, muted catchlights. {{expression}}.\n' +
      'Wearing {{clothes}}, in {{room}}, plain soft window light.\n' +
      'Phone look: everything in focus from face to back wall, flat exposure, slight noise and compression. No filter, no studio light, no text.',
    variables: [
      { name: 'age', description: 'Edad (adulto)', example: '29' },
      { name: 'face', description: 'Tono de piel, forma de cara, nariz, labios, ojos, cejas', example: 'warm olive skin, oval face, straight nose with a slightly wide tip, medium lips, hazel eyes, thick natural brows' },
      { name: 'marks', description: 'Dos o tres marcas para reconocerla', example: 'a small mole under the left eye, light freckles on the nose, a faint blemish on the chin' },
      { name: 'hair', description: 'Pelo', example: 'Dark brown wavy hair tied loosely, a few strands out' },
      { name: 'expression', description: 'Expresión', example: 'Neutral, about to speak' },
      { name: 'clothes', description: 'Ropa sencilla', example: 'a plain grey t-shirt' },
      { name: 'room', description: 'Lugar cotidiano', example: 'a bedroom with a white door and a clothes rack behind' },
    ],
    guidance: [
      'La persona es inventada y adulta. Para una persona real, primero su consentimiento.',
      'Si el creador vuelve en más piezas, haz su hoja de personaje desde este retrato.',
      'Revisa las marcas en cada video: así sabes si sigue siendo la misma cara.',
    ],
    aspectRatios: ['9:16', '3:4'],
    sources: [S.ugc],
  },
  {
    id: 'of:guide-ugc-selfie-video',
    name: 'Selfie UGC: trozo de un video más largo',
    kind: 'video',
    category: 'ugc',
    description: 'Una persona habla a su propio teléfono en una toma continua que parece sacada de la mitad de un video: empieza y termina a media frase, con dudas y pequeños movimientos.',
    tags: ['ugc', 'selfie', 'creador', 'historia', 'hablar a cámara', 'teléfono', 'natural', 'reel', 'tiktok'],
    models: ['seedance', 'kling', 'veo', 'muse', 'wan'],
    types: ['ugc', 'dialogue', 'social'],
    template:
      'A clip from the middle of a longer, unedited phone front-camera video, vertical, one continuous take. It starts mid-sentence and ends mid-thought.\n' +
      'The person from Image 1: same face, same bare skin with visible pores, same hair and marks. {{position}}; the phone itself is never visible. {{light}}. Behind them, all in focus: {{objects}}.\n' +
      '{{attitude}}. They look mostly at their own image on the screen, sometimes away while finding a word. They say, unevenly: "{{line}}" {{gestures}}.\n' +
      'Small real movements all the time: the picture drifts with the hand, weight shifts, blinks, a swallow. Nothing is posed and nothing is held.\n' +
      'Sound is only the phone microphone: {{sound}}. No music, no added effects.\n' +
      'Ordinary phone footage: deep focus, flat exposure, slight noise and compression, skin not smoothed, no filter, no captions.',
    variables: [
      { name: 'position', description: 'Dónde está y cómo sostiene el teléfono', example: 'Sitting on the edge of an unmade bed, phone held at arm\'s length in the left hand' },
      { name: 'light', description: 'Luz simple', example: 'Plain grey daylight from a window' },
      { name: 'objects', description: 'Tres a cinco objetos de un lugar vivido', example: 'a chair with clothes on it, a half-open wardrobe, a mug, a charger cable' },
      { name: 'attitude', description: 'A quién le habla y por qué', example: 'Telling a close friend something that still makes them laugh' },
      { name: 'line', description: 'Lo que dice, con una muletilla, una pausa y un reinicio', example: 'and I was like, no, wait... so I open the box, right? And it is, it is just another box.' },
      { name: 'gestures', description: 'Gesto ligado a una palabra', example: 'On "another box" they shake their head and half laugh' },
      { name: 'sound', description: 'Ruidos del lugar', example: 'close voice, breaths, sheets moving, a distant car' },
    ],
    guidance: [
      'Escribe la frase como se habla en el país de la pieza, con sus muletillas. Una frase publicitaria limpia rompe el efecto.',
      'Cuenta unas 2,5 palabras por segundo.',
      'Los tres últimos bloques (movimientos, sonido, look de teléfono) llevan el realismo: no los toques al cambiar de persona o lugar.',
      'No escribas testimonios de una experiencia que nadie tuvo. Publica con la etiqueta de IA de la plataforma.',
    ],
    aspectRatios: ['9:16'],
    durationSeconds: 10,
    sources: [S.ugc],
  },
  {
    id: 'of:guide-ugc-routine-jumpcuts',
    name: 'Rutina UGC con producto y jump cuts',
    kind: 'video',
    category: 'ugc',
    description: 'El creador deja el teléfono apoyado y muestra el producto en pasos: lo acerca, lo abre, lo aplica y enseña el resultado. Sin frase de venta.',
    tags: ['ugc', 'rutina', 'routine', 'jump cut', 'producto', 'belleza', 'skincare', 'demo', 'reel'],
    models: ['seedance', 'kling', 'veo', 'muse', 'wan'],
    types: ['ugc', 'product', 'social'],
    template:
      'Unedited-looking phone front-camera video, vertical, phone propped and still on {{support}}, with a few plain jump cuts between steps.\n' +
      'The person from Image 1: same face, same bare skin with visible pores, same hair and marks. The product is {{product}} from Image 2: same shape, color and lettering in every shot. {{place_light}}.\n' +
      'Step 1: brings the product close to the lens until it fills a third of the frame.\n' +
      'Jump cut. Step 2: {{open}}.\n' +
      'Jump cut. Step 3: {{apply}}.\n' +
      'Jump cut. Step 4: leans in close to the lens to look at the result: {{result}}.\n' +
      'Ends with {{closing_gesture}}.\n' +
      'No speech. Sound is only the phone microphone: {{sound}}. Deep focus, flat exposure, slight noise and compression, skin not smoothed, no filter, no captions, no music.',
    variables: [
      { name: 'support', description: 'Dónde se apoya el teléfono', example: 'the bathroom shelf' },
      { name: 'product', description: 'Producto', example: 'the white pump tube with green lettering' },
      { name: 'place_light', description: 'Lugar y luz', example: 'Small bathroom with white tiles, plain ceiling light' },
      { name: 'open', description: 'Abrir o servir', example: 'removes the cap and presses a small amount onto two fingers' },
      { name: 'apply', description: 'Aplicar o usar', example: 'spreads it over one cheek with short, slightly clumsy strokes' },
      { name: 'result', description: 'Efecto visible y honesto', example: 'the cheek looks a little damp' },
      { name: 'closing_gesture', description: 'Gesto final pequeño', example: 'a small shrug and a hand reaching to stop the recording' },
      { name: 'sound', description: 'Sonidos del objeto', example: 'cap click, pump, skin, room echo' },
    ],
    guidance: [
      'Referencias: creador primero (Image 1), producto después (Image 2).',
      'Revisa el rótulo del producto en cada plano.',
      'Muestra solo efectos que la marca pueda respaldar.',
    ],
    aspectRatios: ['9:16'],
    durationSeconds: 15,
    sources: [S.ugc],
  },

  // ─── Motion design ───────────────────────────────────────────
  {
    id: 'of:guide-motion-storyboard-frame',
    name: 'Cuadro de storyboard para motion design',
    kind: 'image',
    category: 'storyboard',
    description: 'Un cuadro de una pieza de motion design, en el estilo de 2 a 4 referencias. Sirve para aprobar la composición antes de animarla por código.',
    tags: ['motion design', 'motion graphics', 'storyboard', 'lanzamiento', 'saas', 'app', 'estilo', 'cuadro', 'animación'],
    models: IMG,
    types: ['storyboard', 'style-reference', 'brand'],
    template:
      'Storyboard frame {{number}} of a motion design video for {{product}}. ' +
      'Style taken from the attached references, style only: palette {{palette}}; typography {{type}}; shapes {{shapes}}; texture {{texture}}; rhythm {{rhythm}}. Leave out any logo, character or layout found in them. ' +
      'Scene: {{scene}}. One clear focal point: {{focus}}. {{link_element}} is visible, because it carries the eye into the next frame. ' +
      'On-screen text, exactly: "{{text}}". Clean composition with generous margins, all elements inside the frame.',
    variables: [
      { name: 'number', description: 'Número del cuadro', example: '3 of 6' },
      { name: 'product', description: 'Producto o marca', example: 'a calendar app for small clinics' },
      { name: 'palette', description: 'Paleta común de las referencias', example: 'off-white, ink black and one signal orange' },
      { name: 'type', description: 'Tipografía', example: 'large condensed grotesque, tight spacing' },
      { name: 'shapes', description: 'Formas', example: 'circles and long rounded bars' },
      { name: 'texture', description: 'Textura', example: 'flat with light paper grain' },
      { name: 'rhythm', description: 'Ritmo', example: 'sparse, one big element at a time' },
      { name: 'scene', description: 'Qué se ve', example: 'scattered appointment cards line up into one clean week' },
      { name: 'focus', description: 'Lo principal', example: 'the last card about to snap into place' },
      { name: 'link_element', description: 'Forma, color o dirección que une con el cuadro siguiente', example: 'An orange circle on the right edge' },
      { name: 'text', description: 'Texto corto exacto', example: 'One week. No gaps.' },
    ],
    guidance: [
      'Antes, resume en cinco líneas qué comparten las referencias: paleta, tipografía, formas, textura y ritmo. Repite esas cinco en los seis cuadros.',
      'Junto a cada cuadro escribe qué se mueve y cómo lleva al siguiente.',
      'La animación final se hace en código, con texto real: ver la skill motion-design.',
    ],
    aspectRatios: ['16:9', '9:16'],
    sources: [S.fivePrompts, S.motion],
  },
  {
    id: 'of:guide-room-after',
    name: 'Mismo lugar, otro ánimo (imagen "después")',
    kind: 'image',
    category: 'editing',
    description: 'Edita la imagen "antes" de un espacio y la convierte en su "después": mismo ángulo y arquitectura, con orden y luz nuevos. Las dos imágenes son el primer y último cuadro de una transición.',
    tags: ['antes y después', 'before after', 'habitación', 'transición', 'edición', 'luz', 'orden', 'noche', 'mañana'],
    models: IMG,
    types: ['editing', 'consistency', 'ads'],
    template:
      'Edit Image 1. Keep the camera position, lens, framing, architecture and the position of {{fixed}} exactly as they are. ' +
      'Change only the state of the room: {{changes}}. New light: {{light}}, with shadows and reflections updated to match. ' +
      'The product, {{product}}, sits at {{product_place}}. Photographic, natural materials, no text, no people.',
    variables: [
      { name: 'fixed', description: 'Lo que no se mueve', example: 'the desk, the window, the shelf and the lamp' },
      { name: 'changes', description: 'Qué se ordena o desaparece', example: 'the loose papers and cups are gone, the desk is clear, the plant is upright' },
      { name: 'light', description: 'Luz nueva', example: 'soft early-morning sun through the window, lamp off' },
      { name: 'product', description: 'Producto que provoca el cambio', example: 'a laptop showing a calm blue screen' },
      { name: 'product_place', description: 'Dónde está', example: 'the center of the desk' },
    ],
    guidance: ['Superpón ambas imágenes: si las esquinas del cuarto no coinciden, repite desde el original.', 'Sigue con "of:guide-room-transition".'],
    aspectRatios: ['16:9', '9:16'],
    sources: [S.motion],
  },
  {
    id: 'of:guide-room-transition',
    name: 'Transición de un lugar que se transforma',
    kind: 'video',
    category: 'advertising',
    description: 'Une el "antes" y el "después" del mismo espacio con cámara fija: los objetos se mueven solos a su lugar y la luz cambia de noche a mañana.',
    tags: ['transición', 'antes y después', 'first frame', 'last frame', 'transformación', 'lanzamiento', 'orden', 'luz'],
    models: ['seedance', 'kling', 'veo', 'wan', 'runway'],
    types: ['image-to-video', 'ads', 'camera-motion'],
    template:
      'The same room goes from the first frame to the last frame in one continuous shot. {{camera}}; walls, window and large furniture stay fixed. ' +
      'It begins when {{trigger}}. Then {{moving_things}} travel along clear curved paths and settle in their places one after another, with real weight and small contact sounds. ' +
      'Meanwhile the light changes smoothly: {{light_change}}. Everything is settled one second before the end, and the last second holds still. ' +
      'Sound: {{sound}}. No people, no text.',
    variables: [
      { name: 'camera', description: 'Cámara fija o un movimiento muy leve', example: 'The camera is locked off' },
      { name: 'trigger', description: 'Qué inicia el cambio', example: 'the laptop screen lights up' },
      { name: 'moving_things', description: 'Qué se mueve y hacia dónde', example: 'the loose papers lift, fold into a neat stack on the shelf, and the cups slide out of frame to the left' },
      { name: 'light_change', description: 'Cambio de luz', example: 'the warm lamp dims while morning sun enters from the window' },
      { name: 'sound', description: 'Sonido', example: 'paper flutter, soft taps, birds at the end' },
    ],
    guidance: [
      'start_frame_asset_id = antes, end_frame_asset_id = después. Necesita un modelo con primer y último cuadro.',
      'Es de los pocos casos en que conviene fijar los cuadros en vez de pasarlos como referencia.',
    ],
    aspectRatios: ['16:9', '9:16'],
    durationSeconds: 6,
    sources: [S.motion],
  },

  {
    id: 'of:guide-vector-element',
    name: 'Elemento vectorial plano para animar',
    kind: 'image',
    category: 'style',
    description: 'Un fondo, edificio, personaje u objeto en estilo editorial plano. Se crea una sola vez y se usa como referencia en todas las escenas para que no cambie.',
    tags: ['vectorial', 'vector', 'flat', 'plano', 'editorial', 'explicativo', 'motion graphics', 'elemento', 'vox', 'recorte'],
    models: IMG,
    types: ['consistency', 'style-reference'],
    template:
      'Flat vector editorial illustration of a single element: {{element}}. ' +
      'Style: {{style}}. Limited palette, only these colors: {{palette}}. ' +
      'Clean geometric shapes, crisp edges, the same shape language in every part, {{shadow}}. ' +
      '{{view}}, complete and centered with margin around it, on a plain {{background}} background. No text, no logos, no other elements.',
    variables: [
      { name: 'element', description: 'Un solo elemento', example: 'a coastal power station with two chimneys and a long pier' },
      { name: 'style', description: 'Frase fija de estilo, igual en todos los prompts', example: 'cut-out shapes without outlines, light halftone grain' },
      { name: 'palette', description: 'Tres a cinco colores exactos', example: '#F4C430 yellow, #1F2A44 navy, #F5F0E6 cream, #D9482B red' },
      { name: 'shadow', description: 'Tipo de sombra', example: 'one flat offset shadow to the lower right' },
      { name: 'view', description: 'Vista', example: 'Side view' },
      { name: 'background', description: 'Fondo liso', example: 'cream' },
    ],
    guidance: ['Haz primero la lista de todo lo que aparece en más de un plano.', 'Aprueba cada elemento y ponle nombre antes de generar escenas.', 'Describe los rasgos; no nombres canales ni medios.'],
    aspectRatios: ['16:9', '1:1', '9:16'],
    sources: [S.vectorEn, S.vector],
  },
  {
    id: 'of:guide-vector-scene',
    name: 'Escena animada en estilo editorial plano',
    kind: 'video',
    category: 'style',
    description: 'Anima elementos vectoriales ya aprobados: qué entra, desde dónde y en qué orden, con un movimiento de cámara que parece dibujado. Sin texto, que se agrega después.',
    tags: ['vectorial', 'vector', 'flat', 'editorial', 'explicativo', 'explainer', 'motion graphics', 'vox', 'animación', 'capas'],
    models: ['seedance', 'kling', 'wan', 'muse', 'veo'],
    types: ['consistency', 'multi-shot', 'camera-motion'],
    template:
      'Flat 2D vector animation, {{style}}, only these colors: {{palette}}. It stays flat and graphic in every frame, with no 3D and no photographic texture.\n' +
      'Elements, each exactly as in its image: {{elements}}.\n' +
      'Opening layout: {{layout}}.\n' +
      'Animation in order: {{animation}}. Elements enter one after another with quick ease-in, a slight overshoot and a soft stop, and keep their shape and color.\n' +
      'Camera: {{camera}}, as if sliding across layers of paper.\n' +
      'Last second: everything holds still with {{empty_area}} left clear for a label.\n' +
      'Sound: {{sound}}. No voice, no music, no letters or numbers.',
    variables: [
      { name: 'style', description: 'La misma frase de estilo de los elementos', example: 'cut-out shapes without outlines, light halftone grain' },
      { name: 'palette', description: 'La misma paleta', example: '#F4C430 yellow, #1F2A44 navy, #F5F0E6 cream, #D9482B red' },
      { name: 'elements', description: 'Qué es cada imagen', example: 'Image 1 is the coast background, Image 2 is the power station, Image 3 is the cargo ship' },
      { name: 'layout', description: 'Composición inicial', example: 'only the coast, sea in the lower half' },
      { name: 'animation', description: 'Entradas en orden', example: 'the ship slides in from the right and stops at the pier; the station rises from the ground piece by piece; the two chimneys release flat round clouds' },
      { name: 'camera', description: 'Un movimiento', example: 'slow lateral slide to the left' },
      { name: 'empty_area', description: 'Espacio para el rótulo', example: 'the upper right corner' },
      { name: 'sound', description: 'Efectos', example: 'paper slides, soft pops, a low ship horn' },
    ],
    guidance: ['Textos y cifras se agregan en el timeline o por código: el modelo los deforma.', 'Si la escena es sobre todo datos o mapas, hazla en código con la skill explainer-video.'],
    aspectRatios: ['9:16', '16:9'],
    durationSeconds: 6,
    sources: [S.vectorEn, S.vector],
  },

  // ─── Imágenes dirigidas ──────────────────────────────────────
  {
    id: 'of:guide-sketch-to-photo',
    name: 'De un dibujo a mano a una foto',
    kind: 'image',
    category: 'editing',
    description: 'Usa un boceto como mapa de composición y lo convierte en una imagen fotográfica, respetando posiciones, tamaños y punto de fuga.',
    tags: ['boceto', 'dibujo', 'sketch', 'doodle', 'garabato', 'composición', 'layout', 'foto', 'cine'],
    models: IMG,
    types: ['editing', 'photorealism'],
    template:
      'Image 1 is a hand sketch used only for composition and layout: keep the position, relative size, left-right order and vanishing point of everything in it, and replace its drawing style completely.\n' +
      'What each part becomes: {{mapping}}.\n' +
      'Scene: {{scene}}. Instant: {{moment}}.\n' +
      'Camera: {{camera}}. Light: {{light}}. Colors: {{palette}}.\n' +
      'A real photograph: true materials that react to the light, reflections that match the place, depth in layers, fine grain. No trace of pencil lines, no text.',
    variables: [
      { name: 'mapping', description: 'Cada trazo y qué es', example: 'the two boxes in front are delivery bikes, the left one red and the right one white; the tall rectangles are old apartment blocks; the zigzag is a flight of pigeons' },
      { name: 'scene', description: 'Situación', example: 'a narrow market street at opening time after the rain' },
      { name: 'moment', description: 'Momento exacto', example: 'both riders have just braked and the pigeons take off' },
      { name: 'camera', description: 'Altura y lente', example: 'knee height, 28mm lens, slightly off the central axis' },
      { name: 'light', description: 'Luz', example: 'soft overcast sky with one band of sun on the facades to the right' },
      { name: 'palette', description: 'Tres a cinco colores', example: 'wet slate, brick, faded green awnings, one clear red' },
    ],
    guidance: ['Nombra cada elemento del dibujo: lo que no se nombra se interpreta.', 'Si agregas un personaje o producto, va como Image 2 con su propia función.'],
    aspectRatios: ['16:9', '21:9', '4:5', '9:16'],
    sources: [S.directing],
  },
  {
    id: 'of:guide-editorial-ordinary-place',
    name: 'Editorial de moda en un lugar corriente',
    kind: 'image',
    category: 'fashion',
    description: 'La prenda contrasta con un lugar cotidiano que participa en la foto: punto de vista inesperado, silueta asimétrica y paleta sacada del lugar.',
    tags: ['editorial', 'moda', 'fashion', 'revista', 'contraste', 'lugar cotidiano', 'retrato', 'campaña', 'dirección de arte'],
    models: IMG,
    types: ['fashion', 'photorealism'],
    template:
      'Fashion editorial photograph: {{subject}} wearing {{garment}} in {{place}}, which works as it does any other day.\n' +
      'Viewpoint: {{viewpoint}}, so that {{foreground}} partly frames the scene. Proportions stay natural.\n' +
      'Pose: {{pose}}; the weight rests on one side and the silhouette is asymmetrical. The eyes follow {{gaze}}, not the camera. Expression: {{expression}}.\n' +
      'The garment behaves like real tailoring, with weight and creases where the body bends. The link between clothes and place: {{link}}.\n' +
      'Light: {{light}}, separating the garment while its fabric stays readable. Colors: {{palette}}.\n' +
      'Natural skin texture, true reflections, each object once. Restrained, unexpected and physically believable.',
    variables: [
      { name: 'subject', description: 'Quién (adulto)', example: 'a tall man in his fifties with cropped grey hair' },
      { name: 'garment', description: 'Prenda con corte y material', example: 'a floor-length cobalt wool coat with a sharp collar' },
      { name: 'place', description: 'Lugar corriente', example: 'a neighborhood key-cutting shop' },
      { name: 'viewpoint', description: 'Punto de vista inesperado', example: 'from behind the counter at the height of the key machine' },
      { name: 'foreground', description: 'Qué enmarca', example: 'a curtain of hanging blank keys' },
      { name: 'pose', description: 'Apoyo y manos', example: 'one elbow on the counter, the other hand deep in the coat pocket' },
      { name: 'gaze', description: 'Qué mira', example: 'the spinning cutting wheel' },
      { name: 'expression', description: 'Expresión', example: 'patient, slightly amused' },
      { name: 'link', description: 'Relación entre ropa y lugar', example: 'the metal of the keys repeats in the coat buttons' },
      { name: 'light', description: 'Luz', example: 'one fluorescent tube above and grey daylight from the door' },
      { name: 'palette', description: 'Paleta', example: 'cobalt, brushed steel, brass, chalk white' },
    ],
    guidance: ['Elige un lugar que diga algo de la prenda por contraste o por materia.', 'Si la prenda es real, pásala como referencia y descríbela igual.'],
    aspectRatios: ['4:5', '3:4', '9:16'],
    sources: [S.directing],
  },
  {
    id: 'of:guide-impossible-space',
    name: 'Espacio imposible con materiales reales',
    kind: 'image',
    category: 'style',
    description: 'Un lugar donde falla una sola ley física, con luz y materiales creíbles y una figura pequeña que da la medida.',
    tags: ['surreal', 'imposible', 'arquitectura', 'onírico', 'sueño', 'concept art', 'cine', 'soledad', 'escala'],
    models: IMG,
    types: ['photorealism'],
    template:
      'Photograph of {{place}} where one law has failed: {{broken_law}}. Everything else obeys physics: weight, dust, reflections and shadows are real.\n' +
      '{{figure}} is small in {{figure_position}}, {{figure_action}}, and gives the scale.\n' +
      'Viewpoint: {{viewpoint}}. {{foreground}} fills part of the foreground, and the lines of the place lead to {{destination}}.\n' +
      'Overlapping planes and natural haze give depth. Light: {{light}}. Colors: {{palette}}.\n' +
      'Weathered real materials: {{materials}}. The feeling is {{feeling}}. No text.',
    variables: [
      { name: 'place', description: 'Lugar reconocible', example: 'an empty public library' },
      { name: 'broken_law', description: 'Una sola ley rota', example: 'the reading room folds upward like a wave, and its tables and lamps stay on the floor as it becomes a wall' },
      { name: 'figure', description: 'Figura', example: 'A night guard with a flashlight' },
      { name: 'figure_position', description: 'Dónde está', example: 'the lower right third' },
      { name: 'figure_action', description: 'Qué hace', example: 'standing still at the point where the floor begins to rise' },
      { name: 'viewpoint', description: 'Ángulo', example: 'high diagonal from the gallery' },
      { name: 'foreground', description: 'Primer término', example: 'A dark iron railing' },
      { name: 'destination', description: 'A dónde llevan las líneas', example: 'a lit doorway that hangs upside down far above' },
      { name: 'light', description: 'Luz', example: 'green reading lamps and a little moonlight from the skylight' },
      { name: 'palette', description: 'Paleta', example: 'bottle green, walnut, bone white, a trace of amber' },
      { name: 'materials', description: 'Materiales', example: 'worn parquet, brass, cracked leather, old paper' },
      { name: 'feeling', description: 'Emoción', example: 'awe mixed with being watched' },
    ],
    guidance: ['Rompe una sola ley; si se rompen varias, deja de sorprender.', 'La emoción de la figura debe explicar el espacio.'],
    aspectRatios: ['21:9', '16:9', '4:5'],
    sources: [S.directing],
  },

  // ─── Moda y looks ────────────────────────────────────────────
  {
    id: 'of:guide-outfit-sheet',
    name: 'Hoja de vestuario (3 vistas) desde fotos de prendas',
    kind: 'image',
    category: 'fashion',
    description: 'Un conjunto completo de frente, tres cuartos y espalda en fondo gris, sacado de fotos de las prendas. Se usa como referencia solo de ropa, con las cabezas tapadas.',
    tags: ['vestuario', 'outfit', 'ropa', 'moda', 'fitting', 'hoja', 'lookbook', 'prendas', 'consistencia'],
    models: IMG,
    types: ['fashion', 'consistency', 'photorealism'],
    template:
      'Costume fitting sheet, one real studio photograph. {{model_person}} appears three times side by side, standing still on the same seamless neutral grey background. ' +
      'Left: straight front view, arms slightly away from the body. Center: front three-quarter view. Right: straight back view. ' +
      'Same height in all three, heads on one line and feet on one line, whole body with shoes in frame, clean space between them.\n' +
      'Clothes: {{garment_map}}. Take only the clothes, shoes and bags from those images, not their people, poses, backgrounds or light. ' +
      'The complete outfit: {{outfit}}. Copy cut, volume, material and color without simplifying; the back view continues the same garments naturally.\n' +
      'One very large softbox from above-front, soft fill, soft shadows; weave, seams and stitching fully visible. 100mm lens at chest height. Unbranded garments, no lettering, no labels.',
    variables: [
      { name: 'model_person', description: 'Maniquí humano neutro (adulto) con la complexión buscada', example: 'The same slim adult woman of average height, short dark hair,' },
      { name: 'garment_map', description: 'Qué define cada foto', example: 'Image 1 defines the coat and trousers; Image 2 defines only the texture of the leather' },
      { name: 'outfit', description: 'Prendas de arriba a abajo, con corte, material y color', example: 'an oversized rust wool coat with dropped shoulders, a cream ribbed turtleneck, wide charcoal trousers, black leather boots with a thick sole' },
    ],
    guidance: [
      'Cuando la apruebes, tapa las cabezas con gris en cualquier editor: así el video no toma otra cara.',
      'Usa prendas propias o que tengas permiso para mostrar; sin logos ni monogramas de otras marcas.',
      'Los accesorios de la cara (gafas) decláralos aquí y otra vez en el prompt del video.',
    ],
    aspectRatios: ['16:9', '3:2'],
    sources: [S.fashion],
  },
  {
    id: 'of:guide-world-plate',
    name: 'Mundo vacío para poner a una persona',
    kind: 'image',
    category: 'fashion',
    description: 'Escenario espectacular sin nadie, con el suelo despejado donde irá la persona. Descrito por zonas: suelo, izquierda, fondo y derecha.',
    tags: ['escenario', 'mundo', 'fondo', 'plate', 'moda', 'locación', 'vacío', 'editorial', 'fantasía'],
    models: IMG,
    types: ['fashion', 'photorealism', 'consistency'],
    template:
      '{{world}}. Seen from standing chest height straight into the space, empty of people.\n' +
      'Floor and foreground: {{floor}}, open and clear across the lower half of the frame. Left: {{left}}. Far background: {{back}}. Right: {{right}}.\n' +
      'Light: {{light}}. Palette: {{palette}}.\n' +
      'An unretouched frame of a feature film shot on a real built set on 35mm film: natural contrast, fine visible grain, worn real surfaces, far things softened only by real air. ' +
      '24mm lens, camera at 1.3 m with a slight downward tilt, level horizon one third down from the top, T4, floor and middle distance sharp. No text, no logos.',
    variables: [
      { name: 'world', description: 'El lugar, época y clima', example: 'The dry bed of a drained indoor swimming pool in a 1960s spa, on a winter afternoon' },
      { name: 'floor', description: 'Suelo', example: 'pale blue tiles with fine cracks and a thin layer of dust' },
      { name: 'left', description: 'Izquierda', example: 'a row of tall fogged windows' },
      { name: 'back', description: 'Fondo', example: 'a three-level concrete diving tower' },
      { name: 'right', description: 'Derecha', example: 'a tiled wall with a chrome ladder and stacked loungers' },
      { name: 'light', description: 'Luz motivada', example: 'cold window light from the left, one warm lamp on the tower' },
      { name: 'palette', description: 'Paleta', example: 'pale blue, chalk white, chrome, one warm amber' },
    ],
    guidance: ['Mantén cámara, lente y horizonte iguales en toda la serie de looks.', 'Las cuatro zonas se repiten en el prompt del video con las mismas palabras.'],
    aspectRatios: ['16:9', '9:16'],
    sources: [S.fashion],
  },
  {
    id: 'of:guide-room-to-world',
    name: 'Tu habitación convertida en otro mundo',
    kind: 'image',
    category: 'editing',
    description: 'Edita la foto de un cuarto real y lo reemplaza por otro lugar, sin mover la cámara ni la perspectiva del suelo. Sirve para que una persona filmada ahí encaje en el nuevo escenario.',
    tags: ['habitación', 'edición', 'cambiar fondo', 'mundo', 'perspectiva', 'moda', 'transformación', 'set'],
    models: IMG,
    types: ['editing', 'fashion', 'consistency'],
    template:
      'Edit Image 1. Keep the camera exactly: same position, height, wide lens, tilt, horizon line and floor perspective, with no reframing.\n' +
      'Remove {{remove}} completely, with every shadow and reflection. Nothing of the old room remains. The scene is now {{world}}.\n' +
      'GROUND: the {{old_floor}} becomes {{new_floor}}, in exactly the same plane and perspective, open and clear in the middle of the frame.\n' +
      'LEFT, where {{old_left}} was: {{new_left}}.\nBEHIND, where {{old_back}} was: {{new_back}}.\nRIGHT, where {{old_right}} was: {{new_right}}.\n' +
      'LIGHT: {{light}}.\n' +
      'One unprocessed frame of a feature film shot on a real built set on 35mm film: natural contrast, fine grain, worn real surfaces. No people, no text, no logos.',
    variables: [
      { name: 'remove', description: 'Persona, muebles y objetos que desaparecen', example: 'the person, the desk, the shelves, the curtain and both lamps' },
      { name: 'world', description: 'Lugar nuevo', example: 'the engine room of an old ocean liner' },
      { name: 'old_floor', description: 'Suelo actual', example: 'grey carpet' },
      { name: 'new_floor', description: 'Suelo nuevo', example: 'riveted steel plates with traces of oil' },
      { name: 'old_left', description: 'Qué hay ahora a la izquierda', example: 'the bookshelf' },
      { name: 'new_left', description: 'Qué habrá', example: 'a wall of brass gauges and red valves' },
      { name: 'old_back', description: 'Qué hay al fondo', example: 'the curtain' },
      { name: 'new_back', description: 'Qué habrá', example: 'two huge pistons under a steel walkway' },
      { name: 'old_right', description: 'Qué hay a la derecha', example: 'the white wall' },
      { name: 'new_right', description: 'Qué habrá', example: 'a boiler with a glowing round window' },
      { name: 'light', description: 'Luz nueva', example: 'warm bulbs in wire cages above, orange glow from the boiler on the right' },
    ],
    guidance: ['Superpón el resultado con la foto original: el suelo y el horizonte deben coincidir.', 'Cada edición parte de la foto original, no de otra edición.'],
    aspectRatios: ['16:9', '9:16'],
    sources: [S.fashion],
  },
  {
    id: 'of:guide-look-clip',
    name: 'Look de moda: una toma cámara en mano (4 s)',
    kind: 'video',
    category: 'fashion',
    description: 'Una persona, un escenario y un conjunto, cada uno desde su propia referencia, en una toma de 4 s con dos gestos cronometrados y cámara en mano.',
    tags: ['moda', 'fashion', 'look', 'lookbook', 'cámara en mano', 'handheld', 'editorial', 'pose', 'selfie', 'reel'],
    models: REF_VID,
    types: ['fashion', 'consistency', 'camera-motion', 'social'],
    template:
      'SCENE: one handheld take of {{seconds}} seconds at real speed, live-action photography, real skin with pores. {{summary}}.\n' +
      'REFERENCES: Image 1 is the person: face, hair and skin tone exactly. Image 2 is the place: {{place_map}}. Image 3 is the outfit only, {{outfit_range}}; that board has no face on purpose, the face is the one of Image 1.\n' +
      'LIGHT: {{light}}.\n' +
      'FIRST FRAME: {{first_frame}}.\n' +
      'CAMERA: about 74 degrees of view, in the operator\'s hands at chest height; the frame breathes slightly with them. {{camera}}.\n' +
      'ACTION:\n0.0-1.3s: {{beat1}}.\n1.3-2.6s: {{beat2}}.\n2.6-{{seconds}}s: {{beat3}}.\n' +
      'The clothes follow a moment after the body and settle with their real weight.\n' +
      'SOUND: {{sound}}. No music, no speech.\n' +
      'Exactly one person, with the face of Image 1 and the complete outfit of Image 3 in every frame; the place keeps its left and right as in Image 2.',
    variables: [
      { name: 'seconds', description: 'Duración', example: '4' },
      { name: 'summary', description: 'La acción en una frase', example: 'The person lifts a bowed head, steps toward the lens and folds the arms' },
      { name: 'place_map', description: 'Suelo, izquierda, fondo y derecha', example: 'pale blue tiled floor, fogged windows on the left, the diving tower behind, a chrome ladder on the right' },
      { name: 'outfit_range', description: 'De qué a qué', example: 'from the coat to the boots' },
      { name: 'light', description: 'Luz y cómo cae en la cara', example: 'cold window light from the left, the side toward the lens in soft shade, the face readable' },
      { name: 'first_frame', description: 'Distancia, cuánto cuerpo se ve y pose inicial', example: 'six steps from the lens, whole figure from head to boots, a little left of center, head bowed, arms at the sides' },
      { name: 'camera', description: 'Un solo desplazamiento', example: 'At 1.3 s, as the person steps forward, the operator shifts back a little and the frame sways and comes level' },
      { name: 'beat1', description: 'Gesto 1', example: 'the chin lifts and the eyes come up from the floor to the lens' },
      { name: 'beat2', description: 'Gesto 2', example: 'one step toward the lens, shoulders square, the coat swinging' },
      { name: 'beat3', description: 'Pose final', example: 'the arms fold on the chest and the weight goes onto the back leg' },
      { name: 'sound', description: 'Sonidos de ropa, pasos y lugar', example: 'boots on tile, heavy wool, a large quiet room' },
    ],
    guidance: [
      'Orden de referencias: persona, lugar, vestuario.',
      'Foto de la persona: de frente, luz suave, cara y pelo completos, sin gafas ni gorro. Si no es el usuario, primero su consentimiento.',
      'Prueba un look con una generación antes de hacer la serie.',
      'En Seedance pasa este prompt por la skill seedance-2-5-prompt-writer.',
    ],
    aspectRatios: ['16:9', '9:16'],
    durationSeconds: 4,
    sources: [S.fashion],
  },

  // ─── HappyWan ────────────────────────────────────────────────
  {
    id: 'of:guide-happywan-scene',
    name: 'Escena completa de hasta 45 s (HappyWan)',
    kind: 'video',
    category: 'storyboard',
    description: 'Una escena con principio y final en una sola generación: referencias con su función, mapa del lugar, planos cronometrados, física, luz y sonido.',
    tags: ['happywan', 'happy wan', 'wan 4', '45 segundos', 'escena', 'corto', 'multi plano', 'animación', 'acción', 'secuencia'],
    models: ['wan'],
    types: ['multi-shot', 'storyboard', 'consistency', 'audio'],
    template:
      'SCENE CONTEXT\n{{format}}, {{seconds}} seconds, {{shot_count}} shots joined by hard cuts. {{story}}\n\n' +
      'ACTIVE REFERENCES\n{{references}}\n\n' +
      'LOCATION MAP\n{{location_map}}\n\n' +
      'FIRST FRAME\n{{first_frame}}\n\n' +
      'CAMERA\n{{camera}} One camera move per shot.\n\n' +
      'ACTION TIMING\n{{shots}}\n\n' +
      'PHYSICS\n{{physics}}\n\nLIGHTING\n{{lighting}}\n\nAUDIO\n{{audio}}\n\nSTYLE\n{{style}}\n\n' +
      'POSITIVE CONSTRAINTS\n{{constraints}}',
    variables: [
      { name: 'format', description: 'Tipo de pieza y proporción', example: 'Stylized 3D animated adventure, 16:9' },
      { name: 'seconds', description: 'Duración (máx. 45; 44 si será borrador)', example: '24' },
      { name: 'shot_count', description: 'Número de planos', example: '5' },
      { name: 'story', description: 'La historia entera con su final', example: 'A lighthouse keeper\'s lamp dies during a storm. She climbs up with a jar of fireflies, opens it inside the lens, and a lost fishing boat finds the harbor.' },
      {
        name: 'references',
        description: 'Una entrada por imagen, en orden de carga: qué es, qué se toma y qué se ignora',
        example:
          'Image 1, the lamp room: round glass room, brass lens in the center; used for layout, materials and light, the angles are new.\n' +
          'Image 2, the keeper: a woman of sixty, white braid, yellow oilskin coat; matches the reference completely, the sheet layout and plain background are ignored.\n' +
          'Image 3, the jar: a glass jar with a cork, full of fireflies.\n' +
          'Image 4, the boat: a small red fishing boat with one lamp.',
      },
      { name: 'location_map', description: 'Izquierda, derecha y fondo, fijos', example: 'Lamp room: stairs hatch on the left, brass lens in the center, the sea behind the glass on the right. The harbor lies at the lower right, the open sea ahead.' },
      { name: 'first_frame', description: 'Cámara, posiciones y manos', example: 'Low beside the lens: the lamp flickers and dies. The hatch on the left is still closed.' },
      { name: 'camera', description: 'Estilo de operador', example: 'Handheld, breathing frame, focus pulls to whatever matters.' },
      {
        name: 'shots',
        description: 'Planos con segundos y función',
        example:
          '0:00-0:04 HOOK. The lamp dies. Lightning shows the red boat far out at sea, turning toward the rocks.\n' +
          '0:04-0:09 SETUP. The hatch bursts open; the keeper climbs in, the glowing jar held against her chest.\n' +
          '0:09-0:14 TURN. Close on her hands: she pulls the cork inside the brass lens and the fireflies pour out.\n' +
          '0:14-0:18 PAUSE. Close on her face, lit gold from below. She holds her breath.\n' +
          '0:18-0:24 PAYOFF. Wide from outside: a warm beam sweeps the sea and stops on the red boat, which turns toward the harbor.',
      },
      { name: 'physics', description: 'Peso, agua, tela', example: 'The coat is heavy with water; rain runs down the glass; the fireflies drift and gather slowly.' },
      { name: 'lighting', description: 'Fuentes y cuándo cambia la principal', example: 'Blue storm light and lightning until 0:09; from then on the fireflies are the main light, warm gold.' },
      { name: 'audio', description: 'Efectos en orden; voces si hay', example: 'Thunder, a dying electric hum, the hatch, rain on glass, the cork, a soft rising chime, a far boat horn. Effects only.' },
      { name: 'style', description: 'Medio, materiales y paleta', example: 'Sculpted forms with hand-painted textures; deep blue, brass, yellow oilskin, gold.' },
      { name: 'constraints', description: 'Cantidades, lados y objetos que permanecen', example: 'Exactly one person. One red boat. The jar is in her hands from 0:04 to 0:09 and stands open beside the lens from 0:14 to the end. The hatch stays on the left.' },
    ],
    guidance: [
      'Lee antes la skill happywan-prompt-writer.',
      'De 8 a 12 planos de 3 a 5 s para 45 s; menos si hay diálogo.',
      'Con referencias no se puede fijar el primer cuadro: agrégalo como imagen y escribe "The shot opens exactly on the picture of Image 1."',
      'Borrador a 480p y final con el borrador como referencia de video: suma el costo de esos segundos antes de ofrecerlo.',
    ],
    aspectRatios: ['16:9', '9:16', '3:4'],
    durationSeconds: 45,
    sources: [S.wanAnimation, S.wanDraft, S.wanTutorial],
  },

  // ─── Shorts animados ─────────────────────────────────────────
  {
    id: 'of:guide-short-finished-frame',
    name: 'Cuadro terminado de un Short animado',
    kind: 'image',
    category: 'storyboard',
    description: 'La imagen final de una escena de un Short: personaje animado (dibujo, bloques o 3D) dentro de un mundo de materiales reales. Se aprueba antes de pagar video.',
    tags: ['short', 'cartoon', 'animado', 'bloques', 'blocky', 'personaje', 'materiales', 'keyframe', 'greybox', 'vertical'],
    models: IMG,
    types: ['storyboard', 'consistency', 'social'],
    template:
      'Finished frame of a vertical animated short. The character from Image 1, unchanged: {{character_rule}}. ' +
      '{{action}}, in {{place}}. Camera: {{framing}}; the idea of the picture reads at a glance on a small phone. ' +
      'The world is photographed reality: {{materials}}. Light: {{light}}, with real contact shadows under the character. ' +
      'Every surface has fine physical detail and nothing looks like smooth plastic or an untextured 3D model{{exception}}. No text, no logos.',
    variables: [
      { name: 'character_rule', description: 'Cómo es y qué no cambia nunca', example: 'a flat hand-drawn figure with a thick dark ink outline, big round white head, two dot eyes, stick arms, green raincoat' },
      { name: 'action', description: 'Una acción clara', example: 'He pushes with both hands against a boulder that does not move' },
      { name: 'place', description: 'Lugar', example: 'a windy mountain pass at noon' },
      { name: 'framing', description: 'Encuadre', example: 'low angle, medium-wide shot, the boulder fills the right half' },
      { name: 'materials', description: 'Materiales con su detalle', example: 'granite with lichen and scratches, wet gravel, dust in the air' },
      { name: 'light', description: 'Luz', example: 'hard sun from the upper left' },
      { name: 'exception', description: 'Si el personaje no es realista (dibujo plano, plástico), dilo aquí', example: ', except the character, which stays a flat ink drawing', optional: true },
    ],
    guidance: [
      'De la maqueta gris toma solo historia, cámara y posiciones; no la adjuntes como referencia de look.',
      'Mira el cuadro de cerca: si aún parece maqueta o plástico, rehazlo antes de mostrarlo.',
      'Si el plano recorre mucho, haz dos cuadros: cómo abre y cómo termina.',
    ],
    aspectRatios: ['9:16'],
    sources: [S.shorts],
  },
  {
    id: 'of:guide-scene-clip',
    name: 'Clip de una escena, segundo a segundo',
    kind: 'video',
    category: 'storyboard',
    description: 'Una sola escena de 4 a 5 s desde su cuadro terminado, con la acción, la cara y la cámara descritas por segundo. Buena como primera prueba antes de pagar la pieza completa.',
    tags: ['clip', 'escena', 'prueba', 'test', 'short', 'segundo a segundo', 'animado', 'keyframe'],
    models: REF_VID,
    types: ['image-to-video', 'consistency'],
    template:
      'One shot, no cuts. It opens on Image 1: same place, light, framing and finish. The character is the one in Image 2, unchanged in every frame.\n' +
      '0-1s: {{beat1}}.\n1-3s: {{beat2}}.\n3-{{end}}s: {{beat3}}.\n' +
      'Face: {{face}}. Camera: {{camera}}. ' +
      'Real weight and gravity: heavy things accelerate, land and stay. Objects keep their shape and number, and everything on screen was already there or enters from the edge of the frame. ' +
      'Sound: {{sound}}. No music, no text.',
    variables: [
      { name: 'beat1', description: 'Arranque', example: 'he plants his feet and leans on the boulder' },
      { name: 'beat2', description: 'Acción principal', example: 'he pushes harder, his boots slide backwards on the gravel, the boulder stays still' },
      { name: 'end', description: 'Duración total', example: '5' },
      { name: 'beat3', description: 'Remate', example: 'he stops, and the boulder rolls away by itself in the other direction' },
      { name: 'face', description: 'Qué hace la cara', example: 'effort, then a flat look straight at us' },
      { name: 'camera', description: 'Un solo movimiento', example: 'slow push-in from medium-wide to medium' },
      { name: 'sound', description: 'Sonidos reales', example: 'gravel, boots, a deep stone rumble' },
    ],
    guidance: ['Primera prueba: la escena de look más difícil, una sola generación.', 'Si sale con aspecto de maqueta, revisa el cuadro antes que el prompt.'],
    aspectRatios: ['9:16', '16:9'],
    durationSeconds: 5,
    sources: [S.shorts],
  },
  {
    id: 'of:guide-one-take-shots',
    name: 'Short de 30 s en una generación: planos cronometrados',
    kind: 'video',
    category: 'storyboard',
    description: 'Un Short completo en una sola toma generada, con cortes a segundos exactos y una imagen de apertura por plano. Fija personaje, objeto clave y límites para que nada se repita ni pase de una escena a otra.',
    tags: ['short', '30 segundos', 'multi plano', 'cortes', 'timecodes', 'cartoon', 'muse', 'storyboard', 'secuencia', 'vertical'],
    models: LONG_VID,
    types: ['multi-shot', 'storyboard', 'consistency', 'audio', 'social'],
    template:
      'One complete {{seconds}}-second vertical short film: {{shot_count}} shots, hard cuts exactly at the times below, in this order. Each event happens once. Each shot opens on its own reference image, with the same place, light and finish, and nothing from one place appears in another.\n\n' +
      'LOOK: {{look}}.\nCHARACTER ({{character_image}}): {{character}}. Always exactly this design.\nKEY OBJECT ({{object_image}}): {{object}}. Its parts and proportions never change.\nCAMERA: always moving a little. Real weight and gravity.\n\n' +
      '{{shots}}\n\n' +
      'SOUND: only the real sounds of each action: {{sound}}. No voice, no music.\nNo text on screen, no logos, no other people, no fades.',
    variables: [
      { name: 'seconds', description: 'Duración total', example: '30' },
      { name: 'shot_count', description: 'Número de planos', example: '4' },
      { name: 'look', description: 'Mundo y materiales', example: 'a photographic real world of stone, wood and metal; only the character is drawn' },
      { name: 'character_image', description: 'Imagen del personaje', example: 'Image 5' },
      { name: 'character', description: 'Diseño fijo', example: 'a flat ink-outlined figure with a big round white head, dot eyes, stick arms and a green raincoat' },
      { name: 'object_image', description: 'Imagen del objeto clave', example: 'Image 6' },
      { name: 'object', description: 'Objeto con cantidades exactas', example: 'a grey boulder with one white painted stripe' },
      {
        name: 'shots',
        description: 'Un bloque por plano: segundos, imagen de apertura, lugar, acción con su segundo, cámara',
        example:
          '0.0-6.0 s, SHOT 1, opens on Image 1. Mountain pass, noon. He pushes the boulder; it does not move. At 4.0 s he kicks it and hops away holding his foot.\n' +
          '6.0-14.0 s, CUT, SHOT 2, opens on Image 2. Same pass, sunset. He pulls it with a rope; at 11.0 s the rope snaps and he falls out of frame.\n' +
          '14.0-22.0 s, CUT, SHOT 3, opens on Image 3. Night, small tent. He sleeps. At 19.0 s the boulder rolls past behind him, once, from left to right.\n' +
          '22.0-30.0 s, CUT, SHOT 4, opens on Image 4. Morning. The boulder is gone. He stares at the empty place, then slowly looks at us. The film ends on that look.',
      },
      { name: 'sound', description: 'Efectos', example: 'boots on gravel, rope creak and snap, deep stone rumble, night wind on canvas' },
    ],
    guidance: [
      'Orden de referencias: imágenes de apertura de cada plano, luego personaje y objeto. Los números del prompt siguen ese orden.',
      'Necesita un modelo de 30 s con muchas referencias (Muse Video 2 acepta hasta 20 imágenes, 720p). Revisa get_service_models.',
      'Aprueba antes la maqueta gris con los mismos tiempos y muestra el costo total de la toma.',
      'Escribe cantidades y lados ("two falls only, always to the right"): evita repeticiones.',
      'Si falla un solo plano, rehaz ese tramo con "of:guide-scene-clip" en vez de toda la toma.',
    ],
    aspectRatios: ['9:16'],
    durationSeconds: 30,
    sources: [S.shorts],
  },
  {
    id: 'of:guide-one-take-voice',
    name: 'Short de 30 s sobre una locución terminada',
    kind: 'video',
    category: 'storyboard',
    description: 'Un Short completo donde la locución ya grabada (Audio 1) manda los tiempos: narración en off y algunos diálogos en boca de los personajes. Puede empezar y terminar en el mismo cuadro para hacer loop.',
    tags: ['short', 'locución', 'voz en off', 'voice over', 'narración', 'historia', 'blocky', 'loop', 'muse', 'vertical', 'diálogo'],
    models: LONG_VID,
    types: ['multi-shot', 'dialogue', 'audio', 'storyboard', 'social'],
    template:
      'A complete {{seconds}}-second vertical animated short, one story in {{shot_count}} shots with hard cuts exactly at the times below. {{loop}}\n\n' +
      'VOICE: Audio 1 is the finished voice-over of the whole film. Use it exactly as it is from second 0 to the end: same words, same voices, same timing, clear and in front. Nobody says anything else.\n\n' +
      'WORLD: {{world}}.\nCHARACTERS: {{characters}}. Keep every design exactly as in its image in all shots.\n\n' +
      '{{shots}}\n\n' +
      'MOVEMENT: the camera moves in every shot. What falls is fast and heavy, lands and stays; solid things never pass through each other.\n' +
      'SOUND under the voice: {{music}}; matching effects: {{effects}}. The voice always stays clearly louder.\n' +
      'No subtitles, no logos, no fades, no black frames.',
    variables: [
      { name: 'seconds', description: 'Duración de la locución', example: '30' },
      { name: 'shot_count', description: 'Número de planos', example: '3' },
      { name: 'loop', description: 'Cierre en loop, si aplica', example: 'The first and the last frame are both exactly Image 1.', optional: true },
      { name: 'world', description: 'Mundo y su regla', example: 'a seaside town where every forgotten promise grows into a plant; real photographic materials, morning sun' },
      { name: 'characters', description: 'Personajes con su imagen', example: 'the boy (Image 4): rigid blocky toy figure, square hands, painted face, red cap; the postwoman (Image 5): same toy style, blue uniform, white bag' },
      {
        name: 'shots',
        description: 'Un bloque por plano; marca quién habla y qué línea del Audio 1',
        example:
          'SHOT 1, 0.0-10.0 s (starts as Image 1): the boy waters a tiny sprout on his windowsill, bored. At 6.0 s it doubles in size and pushes the window open.\n' +
          'SHOT 2, 10.0-20.0 s (Image 2): the street is a jungle. The postwoman climbs out of the leaves and her mouth speaks the line of Audio 1: "Who promised to call their mother?"\n' +
          'SHOT 3, 20.0-30.0 s (starts as Image 3, ends as Image 1): the boy picks up the phone; all the plants shrink back at once, down to the tiny sprout on his windowsill.',
      },
      { name: 'music', description: 'Música', example: 'a small playful orchestra that stops when the phone is picked up' },
      { name: 'effects', description: 'Efectos', example: 'leaves rustling, window creak, phone click' },
    ],
    guidance: [
      'La locución se graba primero; usa audio_transcribe para poner cada corte en su palabra.',
      'Pasa la locución como referencia de audio y las imágenes en el orden en que el prompt las numera.',
      'Indica solo las líneas que se ven en una boca; el resto es voz en off.',
      'Transcribe el resultado y compáralo con el guion.',
      'Si vas a mezclar música en el timeline, pide "no music" aquí.',
    ],
    aspectRatios: ['9:16'],
    durationSeconds: 30,
    sources: [S.shorts],
  },
  {
    id: 'of:guide-continuous-explainer',
    name: 'Explicativo en plano continuo con personaje miniatura',
    kind: 'video',
    category: 'social',
    description: 'Explica cómo funciona algo metiendo al personaje dentro del fenómeno, en un solo plano sin cortes. Los hechos ocurren una vez, en orden y a su segundo.',
    tags: ['explicativo', 'explainer', 'ciencia', 'plano secuencia', 'continuo', 'miniatura', 'cómo funciona', 'por qué', 'muse', 'vertical'],
    models: LONG_VID,
    types: ['camera-motion', 'consistency', 'social', 'audio'],
    template:
      'A {{seconds}}-second film for a science channel, one continuous shot with no cuts: {{question}}. {{image_roles}}.\n\n' +
      'LOOK: exactly as in the images, real materials with fine detail in every frame: {{materials}}.\n' +
      'WHO: {{character}}, only ever one of them on screen.\n' +
      'WHERE: {{places}}\n\n' +
      'Every event happens exactly once, in this order and at these times:\n{{events}}\n\n' +
      'The camera never stops: every new view comes from a fast smooth camera move with natural motion blur. Bodies and objects keep their shape. ' +
      'Sound: {{sound}}. No speech, no music, no text, no logos, no fades.',
    variables: [
      { name: 'seconds', description: 'Duración', example: '30' },
      { name: 'question', description: 'La pregunta que responde', example: 'why popcorn pops' },
      { name: 'image_roles', description: 'Qué es cada imagen', example: 'Image 1 is the pan in the kitchen, Image 2 is the inside of the kernel, Image 3 is the character' },
      { name: 'materials', description: 'Materiales con detalle', example: 'golden kernel skin with fine scratches, wet white starch, blackened steel, tiny oil drops' },
      { name: 'character', description: 'Personaje y tamaño', example: 'the cook of Image 3, one centimetre tall, in a white apron' },
      { name: 'places', description: 'Qué lugar se ve en qué segundos, y cuál no vuelve', example: 'the kitchen is only seen from 0 to 6 s. From 6 s to 24 s the film stays inside the kernel of Image 2 and the kitchen does not come back until the end.' },
      {
        name: 'events',
        description: 'Lista de hechos con sus segundos',
        example:
          '0-3 s, Image 1: the miniature cook walks between giant kernels in a hot pan.\n3-6 s: she leans on one, its skin turns to glass, and she falls through it.\n6-13 s, Image 2: inside, water drops hang in the starch; they start to shake and swell into steam.\n13-20 s: the walls bulge outwards and the starch around her turns soft and shiny.\n20-24 s: a crack of light opens across the wall.\n24-30 s: the kernel bursts, the starch foams outwards and freezes white; she sits on top of the finished popcorn in the pan and looks at us.',
      },
      { name: 'sound', description: 'Efectos', example: 'sizzling oil, muffled rumble inside, a sharp pop' },
    ],
    guidance: [
      'Primero la respuesta en una fuente real; muestra el enlace y lista lo que se simplificó.',
      'Di qué lugar no vuelve a aparecer: es lo que evita que el modelo mezcle escenarios.',
      'Rótulos, cifras y subtítulos se agregan en la edición.',
      'La locución puede mezclarse después en el timeline, midiendo los hechos contra ella.',
    ],
    aspectRatios: ['9:16', '16:9'],
    durationSeconds: 30,
    sources: [S.shorts, S.fivePrompts],
  },
  {
    id: 'of:guide-scale-dive',
    name: 'Zoom continuo de lo enorme a lo diminuto',
    kind: 'video',
    category: 'social',
    description: 'Un único movimiento de cámara que baja de escala, de un bosque a una célula, con cada nivel apareciendo dentro del anterior.',
    tags: ['zoom', 'escala', 'infinito', 'ciencia', 'explicativo', 'explainer', 'micro', 'macro', 'plano continuo'],
    models: ['muse', 'seedance', 'kling', 'wan', 'veo'],
    types: ['camera-motion', 'social'],
    template:
      'One unbroken camera move, no cuts, from {{start}} to {{end}}. The camera always travels forward along the same line and never pulls back. ' +
      'Each level appears inside the previous one, in this order: {{levels}}. ' +
      'Between levels the next surface is already visible in the center before the camera reaches it, so nothing pops or dissolves. ' +
      'Scale feels real at every step: depth of field gets shallower and movement slower as things get smaller. {{look}}. ' +
      'The last second holds on {{end}}. Sound: {{sound}}. No text, no labels, no people.',
    variables: [
      { name: 'start', description: 'Punto de partida', example: 'an aerial view of a redwood forest' },
      { name: 'end', description: 'Punto final', example: 'a single green chloroplast inside a leaf cell' },
      { name: 'levels', description: 'Niveles, de mayor a menor (4 a 6)', example: 'forest, one tree, one branch, one needle, the pores on its surface, the cells inside' },
      { name: 'look', description: 'Look', example: 'Photographic realism, natural morning light that turns into soft transmitted green light inside the leaf' },
      { name: 'sound', description: 'Sonido', example: 'wind and birds that fade into a low soft hum' },
    ],
    guidance: [
      'Agrega la escala o los rótulos en la edición: el modelo no los mantiene exactos.',
      'Si la ciencia tiene que ser exacta, hazlo por código con la skill explainer-video.',
      'Revisa un cuadro cada 2 s y lista las simplificaciones.',
    ],
    aspectRatios: ['9:16', '16:9'],
    durationSeconds: 15,
    sources: [S.fivePrompts],
  },
]
