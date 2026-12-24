import { flushSync } from "react-dom";

interface DocumentWithViewTransition {
  startViewTransition?: (updateCallback: () => void) => {
    finished: Promise<void>;
    ready: Promise<void>;
  };
}

/**
 * Runs a state update inside the native View Transitions API so shared-element
 * cards smoothly morph into their expanded detail view instead of flashing.
 * Falls back cleanly when unsupported or when `prefers-reduced-motion: reduce` is set.
 */
export function runSharedTransition(update: () => void): void {
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const doc =
    typeof document !== "undefined"
      ? (document as unknown as DocumentWithViewTransition)
      : null;

  if (!reduced && doc?.startViewTransition) {
    try {
      const transition = doc.startViewTransition(() => {
        flushSync(update);
      });
      transition.ready?.catch(() => {
        // Ignore aborted transition when user triggers another state change rapidly
      });
      transition.finished?.catch(() => {
        // Ignore aborted transition cleanup rejection
      });
    } catch {
      update();
    }
    return;
  }
  update();
}
