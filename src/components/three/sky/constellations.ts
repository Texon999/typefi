export interface ConstellationStar {
  /** Posición local (x a la derecha, y hacia abajo), en unidades de constelación. */
  p: [number, number];
  /** Magnitud aparente: cuanto menor, más brillante. */
  mag: number;
}

export interface ConstellationDef {
  name: string;
  /** Centro en fracción de pantalla (x a la derecha, y hacia abajo). */
  anchor: [number, number];
  /** Posición del nombre en fracción de pantalla, lejos del dibujo. */
  label: [number, number];
  /** Giro en radianes. */
  rotation: number;
  /** Tamaño relativo respecto al módulo base. */
  scale: number;
  stars: ConstellationStar[];
  /** Aristas en orden de trazado: el dibujo avanza a lo largo de esta lista. */
  edges: Array<[number, number]>;
}

/**
 * Las constelaciones siguen sus proporciones reales (en espejo, como se ven
 * desde el hemisferio sur) para que resulten reconocibles de un vistazo.
 */
export const CONSTELLATIONS: ConstellationDef[] = [
  {
    name: "Osa Mayor",
    anchor: [0.16, 0.17],
    label: [0.16, 0.29],
    rotation: -0.2,
    scale: 1,
    stars: [
      { p: [0, 0.05], mag: 1.8 },
      { p: [0.03, 0.62], mag: 2.4 },
      { p: [0.62, 0.68], mag: 2.4 },
      { p: [0.64, 0.08], mag: 3.3 },
      { p: [1.1, 0.0], mag: 1.8 },
      { p: [1.52, -0.13], mag: 2.2 },
      { p: [1.98, -0.34], mag: 1.9 },
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
  },
  {
    name: "Casiopea",
    anchor: [0.84, 0.16],
    label: [0.84, 0.275],
    rotation: 0.14,
    scale: 0.86,
    stars: [
      { p: [0, 0], mag: 2.2 },
      { p: [0.44, -0.52], mag: 2.3 },
      { p: [0.92, -0.02], mag: 2.2 },
      { p: [1.4, -0.56], mag: 2.7 },
      { p: [1.86, -0.06], mag: 3.4 },
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    name: "Cruz del Sur",
    anchor: [0.85, 0.82],
    label: [0.85, 0.695],
    rotation: -0.12,
    scale: 0.95,
    stars: [
      { p: [0.5, 0.02], mag: 1.3 },
      { p: [0.5, 1.12], mag: 1.6 },
      { p: [0.02, 0.46], mag: 2.8 },
      { p: [0.98, 0.54], mag: 3.6 },
    ],
    edges: [[0, 1], [2, 3]],
  },
  {
    name: "Orión",
    anchor: [0.15, 0.8],
    label: [0.285, 0.815],
    rotation: 0.06,
    scale: 0.82,
    stars: [
      { p: [-0.52, -0.72], mag: 0.5 },
      { p: [0.46, -0.8], mag: 1.6 },
      { p: [-0.24, 0.02], mag: 1.7 },
      { p: [0.0, 0.07], mag: 1.7 },
      { p: [0.24, 0.12], mag: 1.7 },
      { p: [-0.44, 1.06], mag: 0.2 },
      { p: [0.44, 1.16], mag: 2.1 },
      { p: [0.02, -1.32], mag: 2.5 },
    ],
    edges: [[7, 0], [7, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]],
  },
];

/** Tamaño en píxeles de una estrella según su magnitud. */
export function magnitudeToSize(mag: number): number {
  return Math.max(3, Math.min(10, 9.6 - mag * 1.7));
}
