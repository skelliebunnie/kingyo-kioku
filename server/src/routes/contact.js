import { Router } from "express";
import rateLimit from "express-rate-limit";
import nodemailer from "nodemailer";
import pool from "../db/index.js";
import { asyncHandler, HttpError } from "../lib/http.js";

const router = Router();

const TOPICS = new Set([
  "request word/kanji",
  "report data error",
  "report bug",
  "other",
]);

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many contact submissions. Please try again later." },
});

const clean = (value, maxLength) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

const escapeHtml = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

router.post(
  "/",
  submitLimiter,
  asyncHandler(async (req, res) => {
    if (clean(req.body?.website, 500)) {
      return res.json({ success: true });
    }

    const email = clean(req.body?.email, 254);
    const name = clean(req.body?.name, 100);
    const topic = clean(req.body?.topic, 100);
    const description = clean(req.body?.description, 5000);

    if (!TOPICS.has(topic)) {
      throw new HttpError(400, "Please select a valid topic.");
    }

    if (!description) {
      throw new HttpError(400, "Description is required.");
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new HttpError(400, "Please enter a valid email address.");
    }

    if (
      !process.env.SMTP_HOST ||
      !process.env.SMTP_PORT ||
      !process.env.SMTP_FROM ||
      !process.env.CONTACT_EMAIL
    ) {
      throw new HttpError(500, "Email delivery is not configured.");
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        : undefined,
    });

    const safeDescription = escapeHtml(description);
    const safeName = escapeHtml(name || "Anonymous");
    const safeEmail = escapeHtml(email || "Not provided");

    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: process.env.CONTACT_EMAIL,
      replyTo: email || undefined,
      subject: topic,
      text: `Name: ${name || "Anonymous"}\nEmail: ${email || "Not provided"}\nTopic: ${topic}\n\n${description}`,
      html: `
        <p><strong>Name:</strong> ${safeName}</p>
        <p><strong>Email:</strong> ${safeEmail}</p>
        <p><strong>Topic:</strong> ${escapeHtml(topic)}</p>
        <hr>
        <p>${safeDescription.replaceAll("\n", "<br>")}</p>
      `,
    });

    await pool.query(
      `INSERT INTO contact_submissions (email, name, topic)
       VALUES (?, ?, ?)`,
      [email || null, name || null, topic]
    );

    res.status(201).json({ success: true });
  })
);

export default router;