import { readJson, writeJson, KEYS } from "./_lib/store.js";
import { defaultRsvp, makeId } from "./_lib/data.js";
import { currentUser, readBody, ROLES } from "./_lib/auth.js";

const MAX_ITEMS = 500;
const ATTENDANCE = ["Hadir", "Tidak Hadir", "Ragu"];

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const stored = await readJson(KEYS.rsvp);
  let rsvp = Array.isArray(stored) ? stored : defaultRsvp();
  const persist = async () => writeJson(KEYS.rsvp, rsvp);

  if (req.method === "GET") {
    if (!Array.isArray(stored)) await persist();
    return res.status(200).json(rsvp);
  }

  if (req.method === "POST") {
    const body = readBody(req);
    const name = String(body.name || "").trim().slice(0, 60);
    const message = String(body.message || "").trim().slice(0, 360);
    const attendance = ATTENDANCE.includes(body.attendance) ? body.attendance : "Hadir";
    const guests = attendance === "Hadir" ? Math.min(10, Math.max(1, Number(body.guests) || 1)) : 0;

    if (!name || !message) {
      return res.status(400).json({ error: "Nama dan doa restu wajib diisi." });
    }

    const entry = {
      id: makeId("rsvp"),
      name,
      attendance,
      guests,
      message,
      createdAt: Date.now()
    };

    rsvp.unshift(entry);
    rsvp = rsvp.slice(0, MAX_ITEMS);
    await persist();
    return res.status(201).json(entry);
  }

  if (req.method === "DELETE") {
    const user = currentUser(req);
    if (!user || ![ROLES.developer, ROLES.clientPro].includes(user.role)) {
      return res.status(403).json({ error: "Akses ditolak untuk role ini." });
    }

    const all = String((req.query && req.query.all) || "") === "1";
    if (all) {
      rsvp = [];
      await persist();
      return res.status(200).json({ ok: true, deleted: "all" });
    }

    const id = String((req.query && req.query.id) || readBody(req).id || "");
    if (!id) return res.status(400).json({ error: "ID RSVP wajib diisi." });
    rsvp = rsvp.filter((item) => item.id !== id);
    await persist();
    return res.status(200).json({ ok: true, deleted: id });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
