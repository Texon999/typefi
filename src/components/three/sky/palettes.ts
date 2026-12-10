import type { PhraseCategory } from "@/types";

export interface SkyPalette {
  /** Color de las líneas de constelación. */
  line: string;
  /** Color de los nodos (estrellas de la constelación). */
  node: string;
  /** Nube de nebulosa principal. */
  nebulaA: string;
  /** Nube de nebulosa secundaria. */
  nebulaB: string;
  /** Brillo cálido para destellos y explosiones. */
  accent: string;
  /** Tono del resplandor de los estallidos. */
  burst: string;
}

export const SKY_PALETTES: Record<PhraseCategory, SkyPalette> = {
  Literatura: {
    line: "#a9c0ff",
    node: "#e6eeff",
    nebulaA: "#1d3f8f",
    nebulaB: "#45246e",
    accent: "#ffe2a6",
    burst: "#dbe6ff",
  },
  Filosofía: {
    line: "#e8bf7c",
    node: "#fff0cf",
    nebulaA: "#6a3d1c",
    nebulaB: "#23305e",
    accent: "#ffd98f",
    burst: "#ffe6b8",
  },
  Biblia: {
    line: "#f3dca6",
    node: "#fff8e2",
    nebulaA: "#5c4322",
    nebulaB: "#1f3357",
    accent: "#fff1c8",
    burst: "#fff3d4",
  },
};
