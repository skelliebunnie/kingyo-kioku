import pool from "../db/index.js";

export async function requireAdmin(req, res, next) {
  const [[user]] = await pool.query(
    "SELECT role FROM users WHERE id = ?",
    [req.userId]
  );

  if (!user) return res.status(401).json({ error: "User not found" });
  if (user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }

  next();
}