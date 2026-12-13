import { handleUpload } from "@vercel/blob/client";
import { currentUser, readBody, ROLES } from "./_lib/auth.js";

const IMAGE_MAX = 2 * 1024 * 1024;
const AUDIO_MAX = 8 * 1024 * 1024;

function kindFrom(pathname, clientPayload) {
  let payload = {};
  try {
    payload = JSON.parse(clientPayload || "{}");
  } catch (error) {
    payload = {};
  }
  if (payload.kind === "audio" || /\.(mp3|wav|ogg|m4a)$/i.test(pathname || "")) return "audio";
  return "image";
}

function callbackUrl(req) {
  const host = req.headers && (req.headers["x-forwarded-host"] || req.headers.host);
  if (!host) return undefined;
  const proto = (req.headers && req.headers["x-forwarded-proto"]) || "https";
  return `${proto}://${host}/api/blob-webhook`;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({ error: "Vercel Blob belum dikonfigurasi (BLOB_READ_WRITE_TOKEN)." });
  }

  const body = readBody(req);
  const isCompletedEvent = body && body.type === "blob.upload-completed";

  // Event selesai dari Vercel tidak membawa cookie sesi; validasi
  // signature-nya dilakukan handleUpload(). Generate token wajib login.
  if (!isCompletedEvent) {
    const user = currentUser(req);
    if (!user || ![ROLES.developer, ROLES.clientPro].includes(user.role)) {
      return res.status(403).json({ error: "Akses upload ditolak untuk role ini." });
    }
  }

  try {
    const result = await handleUpload({
      request: req,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const kind = kindFrom(pathname, clientPayload);
        const isAudio = kind === "audio";
        return {
          allowedContentTypes: isAudio ? ["audio/*"] : ["image/*"],
          maximumSizeInBytes: isAudio ? AUDIO_MAX : IMAGE_MAX,
          addRandomSuffix: true,
          allowOverwrite: false,
          cacheControlMaxAge: 31536000,
          tokenPayload: JSON.stringify({ pathname, kind }),
          callbackUrl: callbackUrl(req)
        };
      },
      onUploadCompleted: async () => {}
    });
    return res.status(200).json(result);
  } catch (error) {
    const message = String((error && error.message) || "Upload gagal.");
    return res.status(400).json({ error: message });
  }
}
