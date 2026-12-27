import type {PanInfo, Transition, Variants} from 'motion/react';
import {useCallback, useEffect, useRef} from 'react';

/**
 * WILL Institutional Motion System (Web, Dashboard & Terminal)
 * 5 Core Principles (all primary durations 200ms–500ms, respects prefers-reduced-motion):
 * 1. Easing: cubic-bezier(0.22, 1, 0.36, 1) on every entrance (never linear)
 * 2. Stagger: 60ms sequential delay across cards & list items
 * 3. Anticipation: scale(0.96) for 80ms on press before executing action
 * 4. Follow-through: panel inner content travels an extra 8px and settles in 200ms
 * 5. Overshoot: modals & toasts scale to 1.04 and settle to 1 (stiffness: 300, damping: 20)
 */

export const WILL_EASE_IOS: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const WILL_EASE_OUT_EXPO = WILL_EASE_IOS;

export const WILL_TRANSITION_ENTER: Transition = {
  duration: 0.42,
  ease: WILL_EASE_IOS,
};

export const WILL_SPRING_OVERSHOOT: Transition = {
  duration: 0.28,
  ease: WILL_EASE_IOS,
};

export const WILL_SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 20,
  mass: 0.9,
};

export const WILL_SPRING_TAB: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 26,
  mass: 0.85,
};

export const WILL_SPRING_SHEET: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 24,
  mass: 0.9,
};

/** Principle 3 — Anticipation: scale(0.96) over 80ms on press */
export const WILL_TAP_BUTTON = {
  scale: 0.96,
  transition: {duration: 0.08, ease: WILL_EASE_IOS},
} as const;

export const WILL_TAP_CARD = {
  scale: 0.98,
  transition: {duration: 0.08, ease: WILL_EASE_IOS},
} as const;

export const WILL_TAP_ICON = {
  scale: 0.96,
  transition: {duration: 0.08, ease: WILL_EASE_IOS},
} as const;

export const WILL_TAP_TRANSITION: Transition = {
  duration: 0.22,
  ease: WILL_EASE_IOS,
};

/** Principle 2 — Stagger: 60ms between cards / list rows (supports show & visible keys) */
const STAGGER_VISIBLE_STATE = {
  opacity: 1,
  transition: {
    staggerChildren: 0.06,
    delayChildren: 0.04,
  },
};

export const WILL_STAGGER_CONTAINER: Variants = {
  hidden: {opacity: 0},
  initial: {opacity: 0},
  show: STAGGER_VISIBLE_STATE,
  visible: STAGGER_VISIBLE_STATE,
  animate: STAGGER_VISIBLE_STATE,
};

const STAGGER_ITEM_VISIBLE = {
  opacity: 1,
  y: 0,
  transition: {
    duration: 0.42,
    ease: WILL_EASE_IOS,
  },
};

export const WILL_STAGGER_ITEM: Variants = {
  hidden: {opacity: 0, y: 18},
  initial: {opacity: 0, y: 18},
  show: STAGGER_ITEM_VISIBLE,
  visible: STAGGER_ITEM_VISIBLE,
  animate: STAGGER_ITEM_VISIBLE,
};

/** Principle 4 — Follow-through: panel stops, inner content glides 8px & settles in 200ms */
export const WILL_PANEL_SHELL_VARIANTS: Variants = {
  hidden: {opacity: 0, x: 20},
  initial: {opacity: 0, x: 20},
  visible: {
    opacity: 1,
    x: 0,
    transition: {duration: 0.28, ease: WILL_EASE_IOS},
  },
  animate: {
    opacity: 1,
    x: 0,
    transition: {duration: 0.28, ease: WILL_EASE_IOS},
  },
  exit: {
    opacity: 0,
    x: 16,
    transition: {duration: 0.26, ease: WILL_EASE_IOS},
  },
};

const FOLLOWTHROUGH_VISIBLE = {
  opacity: 1,
  y: 0,
  transition: {
    duration: 0.2,
    delay: 0.28,
    ease: WILL_EASE_IOS,
  },
};

export const WILL_FOLLOWTHROUGH_CONTENT: Variants = {
  hidden: {opacity: 1, y: 8},
  initial: {opacity: 1, y: 8},
  visible: FOLLOWTHROUGH_VISIBLE,
  animate: FOLLOWTHROUGH_VISIBLE,
  exit: {
    opacity: 0,
    y: 4,
    transition: {duration: 0.2, ease: WILL_EASE_IOS},
  },
};

/** Principle 5 — Overshoot: scale to 1.04 then settle to 1 with spring(300, 20) */
const MODAL_OVERSHOOT_VISIBLE = {
  opacity: 1,
  scale: 1,
  y: 0,
  transition: {
    scale: WILL_SPRING_OVERSHOOT,
    opacity: {duration: 0.22, ease: WILL_EASE_IOS},
    y: {duration: 0.28, ease: WILL_EASE_IOS},
  },
};

export const WILL_MODAL_OVERSHOOT_VARIANTS: Variants = {
  hidden: {opacity: 0, scale: 0.99, y: 8},
  initial: {opacity: 0, scale: 0.99, y: 8},
  visible: MODAL_OVERSHOOT_VISIBLE,
  animate: MODAL_OVERSHOOT_VISIBLE,
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 12,
    transition: {duration: 0.25, ease: WILL_EASE_IOS},
  },
};

const TOAST_OVERSHOOT_VISIBLE = {
  opacity: 1,
  scale: 1,
  y: 0,
  transition: {
    scale: WILL_SPRING_OVERSHOOT,
    opacity: {duration: 0.22, ease: WILL_EASE_IOS},
    y: {duration: 0.28, ease: WILL_EASE_IOS},
  },
};

export const WILL_TOAST_OVERSHOOT_VARIANTS: Variants = {
  hidden: {opacity: 0, scale: 0.99, y: 8},
  initial: {opacity: 0, scale: 0.99, y: 8},
  visible: TOAST_OVERSHOOT_VISIBLE,
  animate: TOAST_OVERSHOOT_VISIBLE,
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 10,
    transition: {duration: 0.25, ease: WILL_EASE_IOS},
  },
};

/**
 * 4D depth screen variants (320ms–440ms silky GPU transitions, cubic-bezier(0.22, 1, 0.36, 1))
 */
export const WILL_SCREEN_4D_VARIANTS = {
  initial: {opacity: 0, x: 14},
  animate: {
    opacity: 1, x: 0,
    transition: {duration: 0.42, ease: WILL_EASE_IOS},
  },
  exit: {
    opacity: 0,
    transition: {duration: 0.2, ease: WILL_EASE_IOS},
  },
};

/**
 * Horizontal segmented-tab content transition
 */
export const WILL_SEGMENT_SLIDE_VARIANTS = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 22 : -22,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: {duration: 0.28, ease: WILL_EASE_IOS},
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -18 : 18,
    transition: {duration: 0.25, ease: WILL_EASE_IOS},
  }),
};

/**
 * Vivid OLED financial semantic palette (high contrast in Dark & Daylight White modes)
 */
export const WILL_COLORS = {
  gain: '#10B981',
  loss: '#F43F5E',
  accent: '#2563EB',
  electric: '#38BDF8',
  oledBlack: '#000000',
  oledDeep: '#05070A',
} as const;

/**
 * Shared dismiss threshold for finger-draggable bottom sheets.
 */
export function shouldDismissSheetDrag(info: PanInfo): boolean {
  return info.offset.y > 104 || info.velocity.y > 480;
}


/**
 * Anticipation for navigation and view toggles ONLY. Never wrap an order,
 * cancel/flatten, transfer, auth or other financially consequential action.
 * Latest click wins; no replayed synthetic events, no deferred popup actions.
 */
export function useWillUiAnticipation() {
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressed = useRef<HTMLElement | null>(null);
  const reset = useCallback(() => {
    if (pending.current !== null) clearTimeout(pending.current);
    pending.current = null;
    pressed.current?.removeAttribute('data-will-pressed');
    pressed.current = null;
  }, []);
  useEffect(() => reset, [reset]);
  return useCallback((element: HTMLElement, action: () => void) => {
    reset();
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      action();
      return;
    }
    pressed.current = element;
    element.setAttribute('data-will-pressed', 'true');
    pending.current = setTimeout(() => {
      reset();
      action();
    }, 80);
  }, [reset]);
}
