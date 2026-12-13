import jwt from "jsonwebtoken";

const COOKIE_NAME = "session";
const SECRET = process.env.AUTH_SECRET || "candiprambanan-dev-secret-change-me";
const MAX_AGE = 60 * 60 * 12;

export const ROLES = {
  developer: "developer",
  clientPro: "client-pro",
  client: "client"
};

export const ROLE_LABELS = {
  developer: "Developer",
  "client-pro": "Client Pro",
  client: "Client"
};

export const MENU_KEYS = [
  "couple",
  "events",
  "journey",
  "album",
  "gifts",
  "rsvp",
  "guests",
  "clients"
];

export function menusForRole(role) {
  if (role === ROLES.developer) return MENU_KEYS.slice();
  if (role === ROLES.clientPro) return MENU_KEYS.filter((key) => key !== "clients");
  return ["guests"];
}

function isSecure() {
  return process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
}

export function signSession(user) {
  return jwt.sign(
    {
      sub: user.id,
      username: user.username,
      name: user.name,
      role: user.role
    },
    SECRET,
    { expiresIn: MAX_AGE }
  );
}

export function sessionCookie(token) {
  const parts = [
    `${COOKIE_NAME}=${token}`,
    "HttpOnly",
    "Path=/",
    `Max-Age=${MAX_AGE}`,
    "SameSite=Lax"
  ];
  if (isSecure()) parts.push("Secure");
  return parts.join("; ");
}

export function clearCookie() {
  const parts = [`${COOKIE_NAME}=`, "HttpOnly", "Path=/", "Max-Age=0", "SameSite=Lax"];
  if (isSecure()) parts.push("Secure");
  return parts.join("; ");
}

function parseCookies(header) {
  const result = {};
  if (!header) return result;
  header.split(";").forEach((pair) => {
    const index = pair.indexOf("=");
    if (index === -1) return;
    const key = pair.slice(0, index).trim();
    const value = pair.slice(index + 1).trim();
    if (key) result[key] = decodeURIComponent(value);
  });
  return result;
}

export function currentUser(req) {
  const cookies = parseCookies((req.headers && req.headers.cookie) || "");
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, SECRET);
    if (!payload || !payload.role) return null;
    return {
      id: payload.sub,
      username: payload.username,
      name: payload.name,
      role: payload.role
    };
  } catch (error) {
    return null;
  }
}

export function requireUser(req, res, roles) {
  const user = currentUser(req);
  if (!user) {
    res.status(401).json({ error: "Sesi tidak ditemukan. Silakan login." });
    return null;
  }
  if (Array.isArray(roles) && roles.length && !roles.includes(user.role)) {
    res.status(403).json({ error: "Akses ditolak untuk role ini." });
    return null;
  }
  return user;
}

export function readBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch (error) {
      return {};
    }
  }
  return req.body;
}
