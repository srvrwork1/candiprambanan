import { deleteBlobUrls } from "./_lib/store.js";
import { requireUser, readBody, ROLES } from "./_lib/auth.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = requireUser(req, res, [ROLES.developer, ROLES.clientPro]);
  if (!user) return;

  const body = readBody(req);
  const urls = Array.isArray(body.urls) ? body.urls : body.url ? [body.url] : [];
  await deleteBlobUrls(urls);
  return res.status(200).json({ ok: true, deleted: urls.length });
}
