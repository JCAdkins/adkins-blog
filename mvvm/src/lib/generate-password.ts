const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I or O
const LOWER = "abcdefghijkmnopqrstuvwxyz"; // no l
const DIGITS = "23456789"; // no 0 or 1
const SPECIAL = "!@#$%^&*?"; // subset of what the register schema accepts

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_DEFAULT_LENGTH = 16;
export const PASSWORD_MAX_LENGTH = 128;

/** Unbiased secure random integer in [0, max) using rejection sampling. */
function randomInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return buf[0] % max;
}

const pick = (set: string): string => set[randomInt(set.length)];

/**
 * Generates a strong random password that always satisfies the register schema:
 * >= 10 chars, with an uppercase letter, a lowercase letter and a special
 * character. Also guarantees a digit. Length is clamped to [12, 128].
 */
export function generateStrongPassword(
  length: number = PASSWORD_DEFAULT_LENGTH,
): string {
  const safeLength = Number.isFinite(length)
    ? Math.min(
        PASSWORD_MAX_LENGTH,
        Math.max(PASSWORD_MIN_LENGTH, Math.floor(length)),
      )
    : PASSWORD_DEFAULT_LENGTH;

  const all = UPPER + LOWER + DIGITS + SPECIAL;
  const chars = [pick(UPPER), pick(LOWER), pick(DIGITS), pick(SPECIAL)];
  while (chars.length < safeLength) chars.push(pick(all));

  // Fisher-Yates shuffle with secure randomness
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
