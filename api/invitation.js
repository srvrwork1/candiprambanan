import { readJson, writeJson, deleteBlobUrls, KEYS } from "./_lib/store.js";
import { defaultInvitation, normalizeInvitation, collectMediaUrls } from "./_lib/data.js";
import { requireUser, readBody, ROLES } from "./_lib/auth.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    const stored = await readJson(KEYS.invitation);
    return res.status(200).json(normalizeInvitation(stored || defaultInvitation()));
  }

  if (req.method === "PUT") {
    const user = requireUser(req, res, [ROLES.developer, ROLES.clientPro]);
    if (!user) return;

    const stored = await readJson(KEYS.invitation);
    const previous = normalizeInvitation(stored || defaultInvitation());
    const incoming = readBody(req);
    const next = normalizeInvitation({ ...previous, ...(incoming || {}) });

    const previousMedia = collectMediaUrls(previous);
    const nextMedia = new Set(collectMediaUrls(next));
    const removed = previousMedia.filter((url) => !nextMedia.has(url));
    await deleteBlobUrls(removed);

    await writeJson(KEYS.invitation, next);
    return res.status(200).json(next);
  }

  return res.status(405).json({ error: "Method not allowed" });
}
