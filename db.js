const { DatabaseSync } = require("node:sqlite");
const fs = require("fs");
const path = require("path");

const DB_PATH = path.join(__dirname, "data", "suno_sakhi.db");
const db = new DatabaseSync(DB_PATH);

// Initialize Read-Only Legal & Shelter Tables (Zero user chat data is ever stored)
db.exec(`
  CREATE TABLE IF NOT EXISTS legal_knowledge (
    id TEXT PRIMARY KEY,
    badge TEXT NOT NULL,
    title TEXT NOT NULL,
    keywords TEXT NOT NULL,
    body TEXT NOT NULL,
    speech_hi TEXT NOT NULL,
    speech_gu TEXT NOT NULL,
    speech_en TEXT NOT NULL,
    helpline TEXT NOT NULL,
    helpline_label TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sakhi_centres (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    address TEXT NOT NULL,
    phone TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL
  );
`);

// Seed from verified JSON sources if tables are empty
const legalCount = db.prepare("SELECT COUNT(*) AS cnt FROM legal_knowledge").get().cnt;
if (legalCount === 0) {
  const kb = JSON.parse(
    fs.readFileSync(path.join(__dirname, "data", "legal_kb.json"), "utf8")
  );
  const insertLegal = db.prepare(`
    INSERT INTO legal_knowledge
    (id, badge, title, keywords, body, speech_hi, speech_gu, speech_en, helpline, helpline_label)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const item of kb) {
    insertLegal.run(
      item.id,
      item.badge,
      item.title,
      JSON.stringify(item.keywords),
      item.body,
      item.speech["hi-IN"],
      item.speech["gu-IN"],
      item.speech["en-IN"],
      item.helpline,
      item.helplineLabel
    );
  }
}

const centreCount = db.prepare("SELECT COUNT(*) AS cnt FROM sakhi_centres").get().cnt;
if (centreCount === 0) {
  const centres = JSON.parse(
    fs.readFileSync(path.join(__dirname, "data", "sakhi_centres.json"), "utf8")
  );
  const insertCentre = db.prepare(`
    INSERT INTO sakhi_centres (name, city, address, phone, lat, lng)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const c of centres) {
    insertCentre.run(c.name, c.city, c.address, c.phone, c.lat, c.lng);
  }
}

function searchLegalKnowledge(query, prevMatchedId = null) {
  const rows = db.prepare("SELECT * FROM legal_knowledge").all();
  const q = (query || "").toLowerCase();

  let best = null;
  let bestScore = 0;

  for (const row of rows) {
    const keywords = JSON.parse(row.keywords);
    let score = 0;
    for (const kw of keywords) {
      if (q.includes(kw)) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = row;
    }
  }

  // Follow-up context support within ephemeral RAM session
  if (!best && prevMatchedId) {
    best = rows.find((r) => r.id === prevMatchedId);
  }

  return best || rows[0];
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNearestCentre(lat, lng) {
  const centres = db.prepare("SELECT * FROM sakhi_centres").all();
  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return { centre: centres[0], distanceKm: null, note: "Default Sakhi Centre" };
  }

  let nearest = centres[0];
  let minDist = Infinity;
  for (const c of centres) {
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < minDist) {
      minDist = d;
      nearest = c;
    }
  }
  return { centre: nearest, distanceKm: Math.round(minDist * 10) / 10 };
}

function getStats() {
  return {
    legalCount: db.prepare("SELECT COUNT(*) AS cnt FROM legal_knowledge").get().cnt,
    centreCount: db.prepare("SELECT COUNT(*) AS cnt FROM sakhi_centres").get().cnt
  };
}

module.exports = { searchLegalKnowledge, findNearestCentre, getStats };
