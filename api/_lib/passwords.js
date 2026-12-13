import crypto from "node:crypto";

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return { salt, passwordHash };
}

export function verifyPassword(password, salt, passwordHash) {
  if (!salt || !passwordHash) return false;
  try {
    const attempt = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(passwordHash, "hex");
    return attempt.length === expected.length && crypto.timingSafeEqual(attempt, expected);
  } catch (error) {
    return false;
  }
}
