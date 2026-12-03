import { motion, useReducedMotion } from 'motion/react';
import { tokens } from '../../packages/ui';

interface ChitanionEmblemProps {
  /** Subtle organic breath while Chitanion is actively listening or guiding. */
  alive?: boolean;
  /** Emits a soft warm terracotta halo while previewing a Chitcode move. */
  previewing?: boolean;
  size?: number;
}

/**
 * Living split-brain emblem for Chitanion:
 * - Left hemisphere (Chitvá): neural triangulated geometry in human ink.
 * - Right hemisphere (Ài): organic botanical flow in warm terracotta & saffron.
 *
 * Uses @chitva-ai/ui CSS variable tokens exclusively so light/dark themes stay exact.
 */
export function ChitanionEmblem({
  alive = false,
  previewing = false,
  size = 22,
}: ChitanionEmblemProps) {
  const prefersReducedMotion = useReducedMotion();
  const shouldAnimate = alive && !prefersReducedMotion;

  return (
    <span
      aria-hidden="true"
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      {previewing && (
        <span
          className="pointer-events-none absolute -inset-1 rounded-full"
          style={{
            backgroundColor: tokens.accentWash,
            boxShadow: 'var(--ring-live)',
          }}
        />
      )}

      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        className="relative overflow-visible"
      >
        {/* LEFT HEMISPHERE: Chitvá (Neural Geometry & Structure) */}
        <g
          stroke={tokens.inkPrimary}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 30 11 C 21 11, 13 18, 13 27.5 C 10 30.5, 10 36.5, 13 39.5 C 13 48, 21 53, 30 53 L 30 11 Z" />
          <line x1="21" y1="15" x2="21" y2="26" />
          <line x1="21" y1="26" x2="30" y2="22" />
          <line x1="13" y1="28" x2="21" y2="26" />
          <line x1="21" y1="26" x2="20" y2="38" />
          <line x1="21" y1="26" x2="30" y2="34" />
          <line x1="13" y1="40" x2="20" y2="38" />
          <line x1="20" y1="38" x2="30" y2="34" />
          <line x1="20" y1="38" x2="23" y2="50" />
        </g>

        <g fill={tokens.inkPrimary}>
          <circle cx="30" cy="11" r="2.3" />
          <circle cx="21" cy="26" r="2.6" />
          <circle cx="30" cy="34" r="2.3" />
          <circle cx="20" cy="38" r="2.5" />
          <circle cx="30" cy="53" r="2.3" />
        </g>

        {/* RIGHT HEMISPHERE: Ài (Organic Care & Living Flow) */}
        <motion.g
          animate={
            shouldAnimate
              ? {
                  opacity: previewing ? [0.92, 1, 0.92] : [0.84, 1, 0.84],
                  scale: previewing ? [1, 1.03, 1] : [1, 1.015, 1],
                }
              : undefined
          }
          transition={
            shouldAnimate
              ? {
                  duration: previewing ? 1.8 : 3.6,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
              : undefined
          }
          style={{ transformOrigin: '34px 32px' }}
        >
          <g
            stroke={tokens.accentPrimary}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M 34 11 C 43 11, 51 18, 51 27.5 C 54 30.5, 54 36.5, 51 39.5 C 51 48, 43 53, 34 53 L 34 11 Z" />
            <path d="M 34 22 C 39 18, 45 20, 44 26 C 43 30, 38 29, 39 25" />
            <path d="M 34 36 C 40 31, 47 34, 46 41 C 45 45, 39 44, 41 39" />
          </g>
          <path
            d="M 38 15.5 C 41 13.5, 44 15.5, 42 18.5 C 40 18.5, 38 17.5, 38 15.5 Z"
            fill={tokens.accentSecondary}
          />
          <path
            d="M 46 29 C 49 28, 51 31, 48 33 C 46 33, 45 31, 46 29 Z"
            fill={tokens.accentSecondary}
          />
          <circle cx="38" cy="47" r="2" fill={tokens.accentPrimary} />
        </motion.g>
      </svg>
    </span>
  );
}
