import { ROLE_LABELS, menusForRole, requireUser } from "../_lib/auth.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = requireUser(req, res);
  if (!user) return;

  return res.status(200).json({
    user,
    roleLabel: ROLE_LABELS[user.role] || user.role,
    menus: menusForRole(user.role)
  });
}
