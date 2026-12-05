const express = require("express");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;

const dataDir = path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });
const CSV_PATH = path.join(dataDir, "students.csv");

// ---------- Database ----------
const db = new Database(path.join(dataDir, "students.db"));
db.exec(`
  CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    dob TEXT NOT NULL,
    subject TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

const SUBJECTS = ["Data Science", "Artificial Intelligence", "Design Thinking", "Web Development"];

// ---------- CSV (opens directly in Excel) ----------
const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

function buildCsv() {
  const rows = db.prepare("SELECT * FROM students ORDER BY id").all();
  const lines = [["ID", "Name", "Date of Birth", "Subject Interested", "Saved At"].map(cell).join(",")];
  rows.forEach((r) => lines.push([r.id, r.name, r.dob, r.subject, r.created_at].map(cell).join(",")));
  return "﻿" + lines.join("\r\n"); // BOM so Excel reads UTF-8 correctly
}

const syncCsv = () => fs.writeFileSync(CSV_PATH, buildCsv());

// ---------- Middleware ----------
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ---------- API ----------
app.get("/api/count", (req, res) => {
  res.json({ count: db.prepare("SELECT COUNT(*) AS c FROM students").get().c });
});

app.post("/api/students", (req, res) => {
  const name = (req.body.name || "").trim();
  const dob = (req.body.dob || "").trim();
  const subject = (req.body.subject || "").trim();

  if (!name || !dob || !SUBJECTS.includes(subject)) {
    return res.status(400).json({ error: "Please fill all fields correctly." });
  }
  if (new Date(dob) > new Date()) {
    return res.status(400).json({ error: "Date of birth cannot be in the future." });
  }

  const info = db.prepare("INSERT INTO students (name, dob, subject) VALUES (?, ?, ?)").run(name, dob, subject);
  syncCsv();
  res.status(201).json({ id: info.lastInsertRowid });
});

app.get("/api/export", (req, res) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=students.csv");
  res.send(buildCsv());
});

syncCsv();
app.listen(PORT, () => console.log(`Running at http://localhost:${PORT}`));
