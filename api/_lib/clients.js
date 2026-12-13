import { readJson, writeJson, KEYS } from "./store.js";
import { seedDeveloper, seedClients } from "./data.js";

export async function readClients() {
  const stored = await readJson(KEYS.clients);
  if (Array.isArray(stored) && stored.length) {
    if (stored.some((client) => client && client.role === "developer")) {
      return stored;
    }
    return [seedDeveloper(), ...stored];
  }
  return seedClients();
}

export async function writeClients(clients) {
  const list = Array.isArray(clients) ? clients : [];
  await writeJson(KEYS.clients, list);
  return list;
}
