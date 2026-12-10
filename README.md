# Typefi

Typefi es una aplicación de mecanografía en español. Practica con frases de literatura, filosofía y la Biblia mientras un cielo pixel art reacciona a cada tecla, palabra y frase completada.

La interfaz está construida con Next.js y TypeScript. El fondo interactivo usa Three.js con React Three Fiber. No requiere base de datos, claves de API ni variables de entorno.

## Requisitos

- Node.js 20.9.0 o superior.
- pnpm 11.25.0, fijado en `package.json`.
- Un navegador moderno con WebGL habilitado para ver la escena animada. La interfaz de escritura sigue disponible si WebGL no está disponible.

## Empezar en local

Desde la carpeta del proyecto:

```bash
pnpm install
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000). El servidor de desarrollo se recarga al guardar cambios.

Si el puerto 3000 ya está ocupado, detén el otro proceso o cambia el puerto en el script `dev` de `package.json`.

## Comandos disponibles

| Comando | Uso |
| --- | --- |
| `pnpm dev` | Inicia Next.js en modo desarrollo en el puerto 3000. |
| `pnpm typecheck` | Comprueba los tipos de TypeScript sin emitir archivos. |
| `pnpm build` | Genera la compilación de producción de Next.js. |
| `pnpm start` | Sirve localmente la compilación; ejecútalo después de `pnpm build`. |

Para revisar la compilación de producción en tu equipo:

```bash
pnpm typecheck
pnpm build
pnpm start
```

## Cómo jugar

1. Haz clic en el área de la frase y escríbela. También puedes empezar a escribir para enfocar el campo.
2. Elige **Todas las frases**, **Literatura**, **Filosofía** o **Biblia** en el selector superior.
3. Respeta mayúsculas y acentos. Las letras correctas y los errores se muestran mientras escribes; corrige las marcadas para terminar la frase.
4. Al completar la frase aparece una reflexión y un resumen de velocidad, caracteres por minuto, precisión y tiempo.
5. Elige **Repetir** o espera la cuenta regresiva para pasar a una frase aleatoria. Las frases no se repiten hasta recorrer las disponibles del filtro actual; después se vuelve a mezclar y se evita repetir la última siempre que haya más de una.

Pulsa **Esc** para reiniciar la frase actual. No se permite pegar texto en el campo de práctica.

## Qué incluye

- Catálogo de frases en español con autor, referencia y reflexión.
- Métricas en tiempo real: palabras por minuto (WPM), caracteres por minuto (CPM), precisión y duración.
- Filtro por categoría y avance entre frases.
- Cursor animado, estados visuales de acierto y error, y modal de resultados.
- Cielo pixel art con estrellas, constelaciones, destellos y estrellas fugaces que reaccionan a la escritura.
- Efecto final al completar una frase; su intensidad depende de la precisión.
- Respeto por `prefers-reduced-motion` y fondo alternativo cuando la escena 3D falla.

## Estructura del proyecto

```text
src/
├── app/                 # Página, layout, metadatos y estilos globales
├── components/
│   ├── typing/          # Área de escritura, cursor, métricas y categorías
│   ├── reflection/      # Resultado y reflexión al completar una frase
│   └── three/           # Canvas, escena y motor visual del cielo
├── data/                # Catálogo tipado de frases
├── hooks/               # Lógica de mecanografía y velocidad suavizada
├── lib/                 # Métricas, normalización y señales de escena
└── types/               # Tipos compartidos
public/                  # Favicon y recursos estáticos
```

### Escena Three.js

- `src/components/three/SkyCanvas.tsx` configura React Three Fiber, la cámara ortográfica y el postprocesado.
- `src/components/three/sky/Sky.tsx` conecta la escena con el tamaño de pantalla, la categoría y los eventos de escritura.
- `src/components/three/sky/SkyDirector.ts` mantiene y actualiza el estado de estrellas, constelaciones, partículas, aros y fugaces.
- `src/components/three/sky/shaders.ts` contiene los shaders GLSL.
- `src/components/three/sky/constellations.ts` define Osa Mayor, Casiopea, Cruz del Sur y Orión.
- `src/components/three/sky/palettes.ts` define los colores por categoría.

## Añadir o editar frases

Edita `src/data/phrases.ts`. Cada frase debe cumplir el tipo `Phrase`, definido en `src/types/index.ts`:

```ts
{
  id: "identificador-unico",
  category: "Literatura", // también puede ser "Filosofía" o "Biblia"
  author: "Nombre y descripción",
  source: "Obra o referencia",
  text: "La frase que se escribe.",
  reflection: "Una reflexión breve para mostrar al terminar.",
}
```

Usa un `id` único y una de las categorías declaradas en `PHRASE_CATEGORIES`. El filtro y la paleta de la escena usan esos valores.

## Despliegue en Vercel

1. Sube la carpeta del proyecto a un repositorio Git en GitHub, GitLab o Bitbucket.
2. En Vercel, importa ese repositorio y selecciona la carpeta del proyecto como raíz.
3. Vercel detectará Next.js y usará el lockfile `pnpm-lock.yaml` para instalar dependencias.
4. Confirma que el proyecto use Node.js 20.9.0 o superior. No hacen falta variables de entorno ni un `vercel.json` personalizado.
5. Despliega. Los siguientes cambios enviados al repositorio crearán despliegues de producción o previews según la rama.

Los comandos locales `pnpm typecheck` y `pnpm build` sirven para revisar el proyecto antes de desplegarlo. La aplicación usa el runtime normal de Next.js; no está configurada como exportación estática.

## Desarrollo y accesibilidad

En desarrollo, `window.__sky` expone el director de la escena desde la consola del navegador para inspección. Esta herramienta no se añade al entorno de producción.

El movimiento reducido del sistema desactiva la animación continua del cielo. Si WebGL o el renderizado fallan, se muestra un fondo estático para conservar la legibilidad y el uso de la aplicación.

## Licencia

El código original de Typefi se ofrece bajo la licencia MIT. Los versículos añadidos están identificados como Reina-Valera 1909, traducción que [Open.Bible marca como de dominio público](https://open.bible/bibles/reina-valera-1909). Las citas de Mario Benedetti y *Vinland Saga* son fragmentos breves atribuidos a sus autores; no se relicencian con el código. La [Fundación Mario Benedetti indica que administra los derechos de autor de su obra](https://fundacionmariobenedetti.uy/su-obra/). Revisa por separado los derechos de cualquier cita o traducción que añadas.
