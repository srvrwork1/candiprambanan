import { readClients } from "../_lib/clients.js";
import { verifyPassword } from "../_lib/passwords.js";
import { signSession, sessionCookie, ROLE_LABELS, readBody } from "../_lib/auth.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = readBody(req);
  const username = String(body.username || "").trim();
  const password = String(body.password || "");

  if (!username || !password) {
    return res.status(400).json({ error: "Username dan password wajib diisi." });
  }

  const clients = await readClients();
  const account = clients.find(
    (client) => client && String(client.username || "").toLowerCase() === username.toLowerCase()
  );

  if (
    !account ||
    account.active === false ||
    !verifyPassword(password, account.salt, account.passwordHash)
  ) {
    return res.status(401).json({ error: "Username atau password salah." });
  }

  const user = {
    id: account.id,
    username: account.username,
    name: account.name || account.username,
    role: account.role
  };

  res.setHeader("Set-Cookie", sessionCookie(signSession(user)));
  return res.status(200).json({ user, roleLabel: ROLE_LABELS[user.role] || user.role });
}
