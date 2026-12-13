import crypto from "node:crypto";

function readRawBody(req) {
  return new Promise((resolve) => {
    if (req.body !== undefined && req.body !== null) {
      resolve(typeof req.body === "string" ? req.body : JSON.stringify(req.body));
      return;
    }
    const chunks = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", () => resolve(""));
  });
}

function loadPublicKey(raw) {
  const value = String(raw || "").trim();
  if (!value) return null;
  try {
    return crypto.createPublicKey(value);
  } catch (error) {
    try {
      return crypto.createPublicKey({
        key: Buffer.from(value, "base64"),
        format: "der",
        type: "spki"
      });
    } catch (ignored) {
      return null;
    }
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawBody = await readRawBody(req);
  const publicKey = loadPublicKey(process.env.BLOB_WEBHOOK_PUBLIC_KEY);

  if (publicKey) {
    const signature = req.headers && req.headers["x-vercel-signature"];
    if (!signature) {
      return res.status(400).json({ error: "Signature webhook tidak ditemukan." });
    }
    let verified = false;
    try {
      verified = crypto.verify(
        null,
        Buffer.from(rawBody, "utf8"),
        publicKey,
        Buffer.from(String(signature), "base64")
      );
    } catch (error) {
      verified = false;
    }
    if (!verified) {
      return res.status(400).json({ error: "Signature webhook tidak valid." });
    }
  } else {
    console.warn("[blob-webhook] BLOB_WEBHOOK_PUBLIC_KEY belum diset, event diterima tanpa verifikasi signature.");
  }

  let payload = {};
  try {
    payload = JSON.parse(rawBody || "{}");
  } catch (error) {
    payload = {};
  }
  console.log("[blob-webhook] event:", payload.type || "unknown");
  return res.status(200).json({ ok: true });
}
