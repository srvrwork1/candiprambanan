import { readJson, writeJson, KEYS } from "./_lib/store.js";
import { defaultGuests, makeId } from "./_lib/data.js";
import { requireUser, readBody, ROLES } from "./_lib/auth.js";

const ALLOWED = [ROLES.developer, ROLES.clientPro, ROLES.client];

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const user = requireUser(req, res, ALLOWED);
  if (!user) return;

  const stored = await readJson(KEYS.guests);
  let guests = Array.isArray(stored) ? stored : defaultGuests();
  const hadStore = Array.isArray(stored);
  const persist = async () => writeJson(KEYS.guests, guests);

  if (req.method === "GET") {
    if (!hadStore) await persist();
    return res.status(200).json(guests);
  }

  if (req.method === "POST") {
    const body = readBody(req);
    const name = String(body.name || "").trim().slice(0, 120);
    if (!name) return res.status(400).json({ error: "Nama tamu wajib diisi." });
    const guest = { id: makeId("guest"), name };
    guests.push(guest);
    await persist();
    return res.status(201).json(guest);
  }

  if (req.method === "PUT") {
    const body = readBody(req);
    const id = String(body.id || "");
    const name = String(body.name || "").trim().slice(0, 120);
    if (!id) return res.status(400).json({ error: "ID tamu wajib diisi." });
    if (!name) return res.status(400).json({ error: "Nama tamu wajib diisi." });
    const guest = guests.find((item) => item.id === id);
    if (!guest) return res.status(404).json({ error: "Tamu tidak ditemukan." });
    guest.name = name;
    await persist();
    return res.status(200).json(guest);
  }

  if (req.method === "DELETE") {
    const id = String((req.query && req.query.id) || readBody(req).id || "");
    if (!id) return res.status(400).json({ error: "ID tamu wajib diisi." });
    guests = guests.filter((item) => item.id !== id);
    await persist();
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
