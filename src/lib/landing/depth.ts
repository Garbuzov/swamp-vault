/**
 * Shared depth of the landing descent, in metres and as a 0..1 progress bus.
 * The gauge is the only producer; the sound mixer is a consumer, so the two
 * never re-render each other on scroll.
 */

/** Deepest point shown by the readout. */
export const MAX_DEPTH_METERS = 8;

type DepthListener = (progress: number) => void;

const listeners = new Set<DepthListener>();

/** Publish the current page progress (0 at the surface, 1 at the floor). */
export function reportDepth(progress: number): void {
  for (const listener of listeners) listener(progress);
}

/** Subscribe to progress; returns the unsubscribe function. */
export function subscribeDepth(listener: DepthListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
