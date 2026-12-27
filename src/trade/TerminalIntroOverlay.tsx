import React, {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';

/**
 * Official GOGX geometric vector paths (from GOGXBrokerLogo, viewBox 0 0 120 100).
 * Centered directly on (52, 50) inside the central solid W stroke so scaling 1 -> 45
 * zooms straight through the transparent logo window into the live GOGX Terminal chart.
 */
const WILLVESTIA_LOGO_PATHS = [
  'M 6.0 55.0 L 17.8 55.0 L 27.5 76.2 L 21.6 89.0 Z',
  'M 25.4 95.0 L 52.3 36.5 L 64.1 36.5 L 54.4 57.5 L 58.8 67.0 L 77.4 26.5 L 89.2 26.5 L 59.3 91.5 L 49.1 69.2 L 37.2 95.0 Z',
  'M 64.2 95.0 L 97.3 23.1 L 89.9 19.7 L 112.0 4.0 L 114.4 31.0 L 107.0 27.6 L 76.0 95.0 Z',
] as const;

/**
 * Tracks whether the intro has already finished once during the current page/tab load.
 * Flipped ONLY upon completion (1050ms) so React StrictMode double-mounts never skip it.
 */
let hasCompletedIntroThisLoad = false;

/**
 * Re-arms the intro overlay (called on successful login / logout) so it ALWAYS plays
 * immediately when entering GOGX Terminal after login, in addition to initial page load.
 */
export function resetTerminalIntroReplay(): void {
  hasCompletedIntroThisLoad = false;
}

interface TerminalIntroOverlayProps {
  /** Optional counter that forces a fresh replay whenever incremented */
  replayKey?: number;
}

/**
 * Infallible 60fps GPU-accelerated "Mask Zoom-Through" entrance overlay for GOGX Terminal.
 * - Mounted directly inside WillTradeTerminal (runs on both Mobile & Desktop).
 * - Triggers automatically on every fresh page/tab load (even with an active session)
 *   AND immediately after every successful login.
 * - Uses an inverted SVG <mask id="will-logo-mask"> cutting the official GOGX logo
 *   out of obsidian #07080A as a real transparent window into the live chart underneath.
 * - 0% -> 18%: Electric cobalt-blue (#0044FF) logo border glow at scale(1).
 * - 18% -> 100%: GPU scale(1) -> scale(45) zoom-through (1s cubic-bezier(0.76, 0, 0.24, 1))
 *   with smooth fade-out in the final 20%.
 * - Unmounts completely (`return null`) at 1050ms (260ms under prefers-reduced-motion).
 */
export const TerminalIntroOverlay: React.FC<TerminalIntroOverlayProps> = ({
  replayKey = 0,
}) => {
  const [reducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [visible, setVisible] = useState<boolean>(
    () => !hasCompletedIntroThisLoad,
  );
  const [reducedFading, setReducedFading] = useState<boolean>(false);

  useEffect(() => {
    if (replayKey > 0) {
      hasCompletedIntroThisLoad = false;
      setReducedFading(false);
      setVisible(true);
    }
  }, [replayKey]);

  useEffect(() => {
    if (!visible) return;

    if (reducedMotion) {
      const raf = window.requestAnimationFrame(() => {
        setReducedFading(true);
      });
      const timer = window.setTimeout(() => {
        hasCompletedIntroThisLoad = true;
        setVisible(false);
      }, 260);
      return () => {
        window.cancelAnimationFrame(raf);
        window.clearTimeout(timer);
      };
    }

    const timer = window.setTimeout(() => {
      hasCompletedIntroThisLoad = true;
      setVisible(false);
    }, 950);

    return () => {
      window.clearTimeout(timer);
    };
  }, [visible, reducedMotion, replayKey]);

  if (!visible) return null;

  const overlayNode = (
    <div
      data-testid="wvt4-terminal-intro-overlay"
      aria-hidden="true"
      className="wvt4-intro-overlay"
      style={
        reducedMotion
          ? {
              opacity: reducedFading ? 0 : 1,
              backgroundColor: '#07080A',
            }
          : undefined
      }
    >
      <div
        key={replayKey}
        className="wvt4-intro-stage"
        onAnimationEnd={(e) => {
          if (e.target !== e.currentTarget) return;
          hasCompletedIntroThisLoad = true;
          setVisible(false);
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="-248 -250 600 600"
          preserveAspectRatio="xMidYMid slice"
          className="block w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <mask id="will-logo-mask" maskUnits="userSpaceOnUse">
              {/* White keeps the obsidian #07080A backdrop opaque */}
              <rect x="-248" y="-250" width="600" height="600" fill="white" />
              {/* Black cuts the official GOGX logo out as a transparent window */}
              {WILLVESTIA_LOGO_PATHS.map((d, idx) => (
                <path key={idx} d={d} fill="black" />
              ))}
            </mask>
            <filter
              id="will-cobalt-glow"
              x="-25%"
              y="-25%"
              width="150%"
              height="150%"
            >
              <feDropShadow
                dx="0"
                dy="0"
                stdDeviation="2.6"
                floodColor="#0044FF"
                floodOpacity="0.95"
              />
            </filter>
          </defs>

          {/* Obsidian #07080A backdrop with transparent GOGX logo window */}
          <rect
            x="-248"
            y="-250"
            width="600"
            height="600"
            fill="#07080A"
            mask="url(#will-logo-mask)"
          />

          {/* 0% -> 18% Electric Cobalt-Blue (#0044FF) logo border flash */}
          <g
            className="wvt4-intro-cobalt-ring"
            filter="url(#will-cobalt-glow)"
          >
            {WILLVESTIA_LOGO_PATHS.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="rgba(0, 68, 255, 0.16)"
                stroke="#0044FF"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            ))}
          </g>
        </svg>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(overlayNode, document.body);
  }

  return overlayNode;
};
