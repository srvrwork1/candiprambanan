import { put, del, get } from "@vercel/blob";
import fs from "node:fs/promises";
import path from "node:path";

export const KEYS = {
  invitation: "data/invitation.json",
  guests: "data/guests.json",
  rsvp: "data/rsvp.json",
  clients: "data/clients.json"
};

// Di Vercel, BLOB_READ_WRITE_TOKEN selalu tersedia. Lokal (tanpa token)
// data JSON disimpan sebagai file di .data-local/ agar dashboard tetap
// bisa diuji end-to-end tanpa kredensial Blob.
function useBlob() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function localFile(pathname) {
  const safe = pathname.replace(/^\/+/, "").replace(/\.\./g, "");
  return path.join(process.cwd(), ".data-local", safe);
}

export async function readJson(pathname) {
  if (!useBlob()) {
    try {
      const text = await fs.readFile(localFile(pathname), "utf8");
      return text ? JSON.parse(text) : null;
    } catch (error) {
      return null;
    }
  }
  try {
    const result = await get(pathname, { access: "public", useCache: false });
    if (!result) return null;
    const text = await new Response(result.stream).text();
    if (!text) return null;
    return JSON.parse(text);
  } catch (error) {
    const message = String((error && error.message) || "");
    if (!/not found|BlobNotFound/i.test(message)) {
      console.warn("[store] read failed:", pathname, message);
    }
    return null;
  }
}

export async function writeJson(pathname, data) {
  const body = JSON.stringify(data, null, 2);
  if (!useBlob()) {
    const file = localFile(pathname);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, body, "utf8");
    return data;
  }
  await put(pathname, body, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 0
  });
  return data;
}

export async function deleteBlobUrl(url) {
  if (!url || typeof url !== "string") return;
  if (!/^https?:\/\//.test(url)) return;
  if (!url.includes("/uploads/")) return;
  if (!useBlob()) return;
  try {
    await del(url);
  } catch (error) {
    console.warn("[store] delete failed:", url, String((error && error.message) || ""));
  }
}

export async function deleteBlobUrls(urls) {
  const unique = Array.from(new Set((urls || []).filter(Boolean)));
  await Promise.all(unique.map((url) => deleteBlobUrl(url)));
}
