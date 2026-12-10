# TODO — Typefi

## Proyecto Next.js organizado según la arquitectura solicitada — completado

- [x] Implementar el proyecto con Next.js y TypeScript, usando `src/app/`, `src/components/typing/`, `src/components/reflection/`, `src/components/three/`, `src/hooks/`, `src/data/`, `src/types/` y `src/lib/`.
- [x] Crear `app/layout.tsx` con la fuente VT323 del HTML original; `app/page.tsx` integra la vista y `app/globals.css` contiene estilos, variables de color y animaciones del cursor.
- [x] Crear `TypingArea`, `Caret`, `MetricsHeader` y `CategoryFilter` como componentes de mecanografía; `ReflectionModal` y `StatsCard` como componentes de reflexión; `SceneCanvas` y `SkyCanvas` como componentes de gráficos Three.js.
- [x] Crear `useTypingEngine` para teclado, WPM, CPM, precisión, temporizador y caracteres; `use3DSpeed` para suavizar mediante interpolación el WPM enviado a Three.js.
- [x] Crear `data/phrases.ts` con datos tipados de frases, referencias y reflexiones, y `types/index.ts` y `lib/utils.ts` con sus tipos y helpers.

## Mecanografía, métricas y categorías — completado

- [x] El área permite escribir la frase mostrada y presenta cursor animado y estados visibles para aciertos y errores.
- [x] Las métricas de velocidad WPM, CPM, precisión y tiempo se actualizan mientras se escribe.
- [x] La interfaz permite filtrar las frases por categoría.
- [x] Se conserva el catálogo y contenido del HTML original, con su fuente/referencia y reflexión asociada.

## Resultado de cada frase — completado

- [x] Al terminar la frase, se muestra un modal animado con resultados y reflexión.
- [x] El usuario puede repetir la frase o avanzar a otra.
- [x] Se conserva el comportamiento de medalla y el avance automático temporizado del HTML original.

## Fondo interactivo — completado

- [x] Se muestra un fondo Three.js con cielo pixel art, estrellas y constelaciones.
- [x] Partículas y destellos responden a la escritura y a la velocidad WPM suavizada.

## Escena del cielo rehecha — completado

- [x] `SkyDirector` concentra el estado de la escena (estrellas en cuatro capas, constelaciones, fugaces, partículas, aros y núcleo) y lo actualiza en un único bucle.
- [x] Cuatro constelaciones reales (Osa Mayor, Casiopea, Cruz del Sur y Orión) con nodos de tamaño por magnitud, líneas que se dibujan trazo a trazo y resplandor al encenderse.
- [x] Etiquetas DOM con el nombre de cada constelación sincronizadas con su encendido.
- [x] Paletas por categoría aplicadas por uniforme, con transición suave al cambiar de frase.
- [x] Estrellas fugaces ambientales y fugaces provocadas por palabras completas, con estela y chispas.
- [x] Final en tres fases al completar la frase: carga de polvo convergente, estallido con flash, aros, escombros, estelas radiales y lluvia de fugaces, y remanente; la potencia depende de la precisión.
- [x] Destellos de tecla y halo en el cursor, posición capturada en el instante de escribir, pulso de estrella al cerrar palabra y chispa roja en los errores.
- [x] Máscara que atenúa las estrellas detrás del texto y postprocesado con bloom selectivo y viñeta.
- [x] Acabado pixel art: resolución de trabajo 0,6, tramado Bayer 4x4 y cuantización de color en fondo, grade, aros, fugaces, núcleo y partículas.
- [x] El estallido final ocurre en el centro de la pantalla, sobre la estrella más cercana al centro.
- [x] La frase solo se completa si todas las letras son correctas; aviso para corregir los errores pendientes.
- [x] La escena mantiene la estética oscura original y no interfiere con la legibilidad del texto.
- [x] Se respeta la preferencia de movimiento reducido y se muestra un fondo estático alternativo cuando la escena se desactiva o produce un error de renderizado.

## Fidelidad visual al HTML original — completado

- [x] La interfaz recupera la fuente VT323, la paleta, el ancho y la composición original, la etiqueta del autor, las métricas compactas, la fuente y el pie.
- [x] El modal recupera la apariencia original y presenta las cuatro métricas; el cursor parpadea y la onda y el retraso al completar la frase conservan el comportamiento original.
- [x] Las constelaciones aparecen en sus cuadrantes relativos y escalan con la menor dimensión de la pantalla; el campo estelar usa cuatro capas de densidad y tamaños de píxel sobre una resolución de trabajo reducida.
- [x] El fondo sigue visible como escena estática cuando está activo `prefers-reduced-motion`; la escena Three.js conserva sus componentes y sus partículas interactivas.

## Preparación para Vercel

- [x] Se retiró la salida estática y el dominio temporal del entorno anterior.
- [x] Se documentó el flujo de despliegue y el proyecto declara su versión mínima de Node.js.
- [x] Ejecutar `pnpm typecheck` y `pnpm build` antes del primer despliegue.
