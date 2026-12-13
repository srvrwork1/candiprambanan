import { readClients, writeClients } from "./_lib/clients.js";
import { hashPassword } from "./_lib/passwords.js";
import { makeId, sanitizeClient } from "./_lib/data.js";
import { requireUser, readBody, ROLES } from "./_lib/auth.js";

const CLIENT_ROLES = [ROLES.client, ROLES.clientPro];

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const user = requireUser(req, res, [ROLES.developer]);
  if (!user) return;

  let clients = await readClients();

  if (req.method === "GET") {
    return res.status(200).json(clients.map(sanitizeClient));
  }

  if (req.method === "POST") {
    const body = readBody(req);
    const username = String(body.username || "").trim().slice(0, 60);
    const password = String(body.password || "");
    const name = String(body.name || "").trim().slice(0, 80) || username;
    const role = CLIENT_ROLES.includes(body.role) ? body.role : ROLES.client;
    const active = body.active !== false;

    if (!username) return res.status(400).json({ error: "Username/email wajib diisi." });
    if (password.length < 4) {
      return res.status(400).json({ error: "Password minimal 4 karakter." });
    }
    if (
      clients.some(
        (client) => String(client.username || "").toLowerCase() === username.toLowerCase()
      )
    ) {
      return res.status(409).json({ error: "Username/email sudah digunakan." });
    }

    const { salt, passwordHash } = hashPassword(password);
    const client = {
      id: makeId("client"),
      username,
      name,
      role,
      active,
      salt,
      passwordHash,
      createdAt: Date.now()
    };
    clients.push(client);
    await writeClients(clients);
    return res.status(201).json(sanitizeClient(client));
  }

  if (req.method === "PUT") {
    const body = readBody(req);
    const id = String(body.id || "");
    if (!id) return res.status(400).json({ error: "ID client wajib diisi." });

    const client = clients.find((item) => item.id === id);
    if (!client) return res.status(404).json({ error: "Client tidak ditemukan." });
    if (client.role === ROLES.developer) {
      return res.status(403).json({ error: "Akun developer tidak dapat diubah dari sini." });
    }

    if (body.username !== undefined) {
      const username = String(body.username || "").trim().slice(0, 60);
      if (!username) return res.status(400).json({ error: "Username/email wajib diisi." });
      const duplicate = clients.some(
        (item) =>
          item.id !== id &&
          String(item.username || "").toLowerCase() === username.toLowerCase()
      );
      if (duplicate) return res.status(409).json({ error: "Username/email sudah digunakan." });
      client.username = username;
    }

    if (body.name !== undefined) {
      client.name = String(body.name || "").trim().slice(0, 80) || client.username;
    }

    if (body.role !== undefined && CLIENT_ROLES.includes(body.role)) {
      client.role = body.role;
    }

    if (body.active !== undefined) {
      client.active = Boolean(body.active);
    }

    if (body.password) {
      const password = String(body.password);
      if (password.length < 4) {
        return res.status(400).json({ error: "Password minimal 4 karakter." });
      }
      const { salt, passwordHash } = hashPassword(password);
      client.salt = salt;
      client.passwordHash = passwordHash;
    }

    await writeClients(clients);
    return res.status(200).json(sanitizeClient(client));
  }

  if (req.method === "DELETE") {
    const id = String((req.query && req.query.id) || readBody(req).id || "");
    if (!id) return res.status(400).json({ error: "ID client wajib diisi." });
    if (id === user.id) {
      return res.status(400).json({ error: "Tidak dapat menghapus akun yang sedang login." });
    }

    const target = clients.find((item) => item.id === id);
    if (!target) return res.status(404).json({ error: "Client tidak ditemukan." });
    if (target.role === ROLES.developer) {
      return res.status(403).json({ error: "Akun developer tidak dapat dihapus." });
    }

    clients = clients.filter((item) => item.id !== id);
    await writeClients(clients);
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
