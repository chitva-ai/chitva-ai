/**
 * Platform-aware keyboard helpers shared across the app (pure, unit-tested).
 */

interface ChordLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat?: boolean;
}

export function isApplePlatform(platform: string): boolean {
  return /mac|iphone|ipad|ipod/i.test(platform);
}

/** The browser's platform string ("" outside a browser). */
export function currentPlatform(): string {
  if (typeof navigator === 'undefined') return '';
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return nav.userAgentData?.platform ?? nav.platform ?? '';
}

/** "⌘" on Apple platforms, "Ctrl" elsewhere. */
export function commandKeyLabel(platform: string): string {
  return isApplePlatform(platform) ? '⌘' : 'Ctrl';
}

/** "⌘D" / "Ctrl+D" style label for a primary-modifier chord. */
export function chordLabel(platform: string, key: string): string {
  return isApplePlatform(platform) ? `⌘${key}` : `Ctrl+${key}`;
}

/**
 * ⌘D on macOS, Ctrl+D elsewhere: toggle live voice (same chord as mute in
 * Google Meet). On macOS Ctrl+D is "delete forward" in text fields, so only
 * ⌘ counts there. Key repeat is ignored so holding the chord doesn't flap.
 */
export function isVoiceToggle(e: ChordLike, platform: string): boolean {
  if (e.repeat || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'd') return false;
  return isApplePlatform(platform) ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
}
