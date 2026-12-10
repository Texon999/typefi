type ConstellationListener = (index: number) => void;

const listeners = new Set<ConstellationListener>();

/** La escena avisa cuando una constelación empieza a encenderse. */
export function subscribeToConstellation(listener: ConstellationListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyConstellation(index: number): void {
  listeners.forEach((listener) => listener(index));
}
