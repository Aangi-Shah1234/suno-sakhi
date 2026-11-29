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
    helpline_label TEXT NOT NULL,
    law_points TEXT NOT NULL DEFAULT '[]'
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

// Migrate existing DB files smoothly if law_points column is missing
try {
  db.exec("ALTER TABLE legal_knowledge ADD COLUMN law_points TEXT NOT NULL DEFAULT '[]'");
} catch {
  // Column already exists
}

// Sync verified Legal KB from JSON into SQLite
const kb = JSON.parse(
  fs.readFileSync(path.join(__dirname, "data", "legal_kb.json"), "utf8")
);
const upsertLegal = db.prepare(`
  INSERT OR REPLACE INTO legal_knowledge
  (id, badge, title, keywords, body, speech_hi, speech_gu, speech_en, helpline, helpline_label, law_points)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
for (const item of kb) {
  upsertLegal.run(
    item.id,
    item.badge,
    item.title,
    JSON.stringify(item.keywords),
    item.body,
    item.speech["hi-IN"],
    item.speech["gu-IN"],
    item.speech["en-IN"],
    item.helpline,
    item.helplineLabel,
    JSON.stringify(item.law_points || [])
  );
}

// Sync Sakhi Centres from JSON whenever count changes
const centresData = JSON.parse(
  fs.readFileSync(path.join(__dirname, "data", "sakhi_centres.json"), "utf8")
);
const centreCount = db.prepare("SELECT COUNT(*) AS cnt FROM sakhi_centres").get().cnt;
if (centreCount !== centresData.length) {
  db.exec("DELETE FROM sakhi_centres");
  const insertCentre = db.prepare(`
    INSERT INTO sakhi_centres (name, city, address, phone, lat, lng)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const c of centresData) {
    insertCentre.run(c.name, c.city, c.address, c.phone, c.lat, c.lng);
  }
}

const GENERAL_GUIDANCE_FALLBACK = {
  id: "general_guidance",
  badge: "General Legal Rights • Women Safety India",
  title: "Free Support, Helplines & Legal Protection",
  body: "I did not match a specific topic from your exact words, but you always have protected rights: call 181 (Women Helpline) for counseling & shelter, 15100 for a 100% free NALSA government lawyer, 1930 for cyber threats, or 112 for immediate police help. Try asking about domestic violence, dowry, stridhan, workplace harassment, maintenance, or Zero FIR.",
  speech_hi: "आपके प्रश्न के लिए सीधा विषय नहीं मिला, लेकिन याद रखें: मुफ्त सलाह और मदद के लिए 181, मुफ्त सरकारी वकील के लिए 15100, साइबर शिकायत के लिए 1930 और पुलिस सहायता के लिए 112 हमेशा उपलब्ध हैं। आप घरेलू हिंसा, दहेज, स्त्रीधन, ऑफिस उत्पीड़न या ज़ीरो FIR के बारे में पूछ सकती हैं।",
  speech_gu: "તમારા પ્રશ્ન માટે ચોક્કસ વિષય મળ્યો નથી, પરંતુ યાદ રાખો: મફત મદદ માટે 181, મફત સરકારી વકીલ માટે 15100, સાયબર ફરિયાદ માટે 1930 અને પોલીસ સહાય માટે 112 હંમેશા ઉપલબ્ધ છે. તમે ઘરેલુ હિંસા, દહેજ, સ્ત્રીધન કે POSH વિશે પૂછી શકો છો.",
  speech_en: "I did not match a specific legal provision from those words, but remember: call 181 for free women helpline support, 15100 for a 100 percent free NALSA lawyer, 1930 for cyber crime, or 112 for police emergency. You can ask me about domestic violence, dowry, stridhan, workplace harassment, or filing a Zero FIR.",
  helpline: "181",
  helpline_label: "Call 181 Women Helpline"
};

function tokenize(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function searchTopLegalKnowledge(query, prevMatchedId = null, limit = 3) {
  const rows = db.prepare("SELECT * FROM legal_knowledge").all();
  const q = (query || "").toLowerCase().trim();
  if (!q) return [GENERAL_GUIDANCE_FALLBACK];

  const exactIdMatch = rows.find((r) => r.id === q);
  if (exactIdMatch) return [exactIdMatch];

  const qTokens = tokenize(q);
  const scored = [];

  for (const row of rows) {
    const keywords = JSON.parse(row.keywords);
    let score = 0;

    for (const kw of keywords) {
      const k = kw.toLowerCase();
      const isShortAscii = /^[a-z0-9]{1,4}$/i.test(k);
      if (isShortAscii ? qTokens.includes(k) : q.includes(k)) {
        score += k.length > 4 ? 5 : 3;
      } else if (k.length >= 4) {
        const stem = k.slice(0, 4);
        if (qTokens.some((tok) => tok.startsWith(stem) || (tok.length >= 4 && k.startsWith(tok.slice(0, 4))))) {
          score += 2;
        }
      }
    }

    const docText = `${row.title} ${row.badge} ${row.body} ${row.speech_hi} ${row.speech_gu}`.toLowerCase();
    for (const tok of qTokens) {
      if (tok.length >= 3 && docText.includes(tok)) {
        score += 1;
      }
    }

    if (score >= 2) scored.push({ row, score });
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length > 0) return scored.slice(0, limit).map((s) => s.row);

  if (prevMatchedId && qTokens.length <= 4) {
    const prevRow = rows.find((r) => r.id === prevMatchedId);
    if (prevRow) return [prevRow];
  }

  return [GENERAL_GUIDANCE_FALLBACK];
}

function searchLegalKnowledge(query, prevMatchedId = null) {
  return searchTopLegalKnowledge(query, prevMatchedId, 1)[0];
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

function getAllLegalKnowledge() {
  return db.prepare("SELECT * FROM legal_knowledge").all().map((r) => ({
    ...r,
    keywords: JSON.parse(r.keywords),
    law_points: JSON.parse(r.law_points || "[]")
  }));
}

function getAllCentres() {
  return db.prepare("SELECT * FROM sakhi_centres").all();
}

function getStats() {
  return {
    legalCount: db.prepare("SELECT COUNT(*) AS cnt FROM legal_knowledge").get().cnt,
    centreCount: db.prepare("SELECT COUNT(*) AS cnt FROM sakhi_centres").get().cnt
  };
}

module.exports = {
  searchLegalKnowledge,
  searchTopLegalKnowledge,
  findNearestCentre,
  getAllLegalKnowledge,
  getAllCentres,
  getStats
};
