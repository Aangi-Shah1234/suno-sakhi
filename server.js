const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

// Load Verified Legal Knowledge Base & Sakhi Centres (Read-Only)
const legalKB = JSON.parse(
  fs.readFileSync(path.join(__dirname, "data", "legal_kb.json"), "utf8")
);
const sakhiCentres = JSON.parse(
  fs.readFileSync(path.join(__dirname, "data", "sakhi_centres.json"), "utf8")
);

// Ephemeral In-Memory Session Store ONLY (Zero DB persistence, auto-expires in 15 min)
const ephemeralSessions = new Map();
const SESSION_TTL_MS = 15 * 60 * 1000;

function getSessionHistory(sessionId) {
  if (!sessionId) return [];
  const entry = ephemeralSessions.get(sessionId);
  if (!entry || Date.now() > entry.expiresAt) {
    ephemeralSessions.delete(sessionId);
    return [];
  }
  return entry.history;
}

function appendSessionHistory(sessionId, query, matchedId) {
  if (!sessionId) return;
  const history = getSessionHistory(sessionId);
  history.push({ query, matchedId });
  if (history.length > 6) history.shift();
  ephemeralSessions.set(sessionId, {
    history,
    expiresAt: Date.now() + SESSION_TTL_MS
  });
}

// Retrieve best matching verified legal entry (supports follow-up context)
function retrieveLegalEntry(query, history) {
  const q = (query || "").toLowerCase();
  let bestEntry = null;
  let bestScore = 0;

  for (const entry of legalKB) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (q.includes(kw)) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  // Follow-up context: if no strong match, check if user is continuing previous topic
  if (!bestEntry && history.length > 0) {
    const prevId = history[history.length - 1].matchedId;
    bestEntry = legalKB.find((e) => e.id === prevId) || legalKB[0];
  }

  return bestEntry || legalKB[0];
}

// Haversine distance in km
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

// 1. System Status (Works 100% without secret keys)
app.get("/api/status", (req, res) => {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY);
  const sarvamConfigured = Boolean(process.env.SARVAM_API_KEY);
  res.json({
    status: "ok",
    mode: geminiConfigured ? "live_ai_rag" : "offline_verified_rag",
    geminiConfigured,
    sarvamConfigured,
    zeroTrace: true,
    kbEntries: legalKB.length
  });
});

// 2. Ask Legal RAG Endpoint (Ephemeral session memory + optional Gemini)
app.post("/api/ask", async (req, res) => {
  const { query = "", lang = "hi-IN", sessionId = "" } = req.body || {};
  const history = getSessionHistory(sessionId);
  const matched = retrieveLegalEntry(query, history);

  appendSessionHistory(sessionId, query, matched.id);

  let spokenText = matched.speech[lang] || matched.speech["en-IN"];
  let usedLiveLLM = false;

  // Optional Gemini enhancement ONLY if GEMINI_API_KEY is explicitly set
  if (process.env.GEMINI_API_KEY && query.trim().length > 2) {
    try {
      const langName =
        lang === "hi-IN" ? "Hindi" : lang === "gu-IN" ? "Gujarati" : "Hinglish/English";
      const prompt = `You are Suno-Sakhi, an empathetic, calm female legal companion for Indian women.
STRICT RULE: Answer ONLY using the verified legal facts below. Never invent laws or helpline numbers.
Keep your reply to 2-3 short, gentle spoken sentences in ${langName}.

Verified Law (${matched.badge}):
${matched.body}
Official Helpline: ${matched.helpline}

User said: "${query}"`;

      const apiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }]
          })
        }
      );
      if (apiRes.ok) {
        const data = await apiRes.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          spokenText = text.trim();
          usedLiveLLM = true;
        }
      }
    } catch {
      // Gracefully fall back to verified offline response
    }
  }

  res.json({
    id: matched.id,
    badge: matched.badge,
    title: matched.title,
    body: matched.body,
    spokenText,
    fallbackEnglish: matched.speech["en-IN"],
    helpline: matched.helpline,
    helplineLabel: matched.helplineLabel,
    usedLiveLLM,
    modeNote: usedLiveLLM
      ? "Verified RAG + Gemini"
      : "Offline Verified RAG (No API key needed)"
  });
});

// 3. Optional Sarvam AI TTS Endpoint (Graceful fallback if key not set)
app.post("/api/tts", async (req, res) => {
  const { text = "", lang = "hi-IN" } = req.body || {};
  if (!process.env.SARVAM_API_KEY) {
    return res.json({
      fallback: true,
      message: "SARVAM_API_KEY not set — using browser speech synthesis"
    });
  }

  try {
    const sarvamLang = lang === "gu-IN" ? "gu-IN" : lang === "hi-IN" ? "hi-IN" : "en-IN";
    const apiRes = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": process.env.SARVAM_API_KEY
      },
      body: JSON.stringify({
        inputs: [text.slice(0, 450)],
        target_language_code: sarvamLang,
        speaker: "meera",
        model: "bulbul:v1"
      })
    });
    if (!apiRes.ok) {
      return res.json({ fallback: true, message: "Sarvam TTS fallback triggered" });
    }
    const data = await apiRes.json();
    const audioBase64 = data?.audios?.[0];
    if (!audioBase64) {
      return res.json({ fallback: true });
    }
    res.json({ fallback: false, audioBase64 });
  } catch {
    res.json({ fallback: true });
  }
});

// 4. Nearest Sakhi One Stop Centre via Haversine GPS
app.get("/api/nearest-centre", (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return res.json({
      centre: sakhiCentres[0],
      distanceKm: null,
      note: "Default Sakhi Centre (GPS not provided)"
    });
  }

  let nearest = sakhiCentres[0];
  let minDist = Infinity;

  for (const c of sakhiCentres) {
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < minDist) {
      minDist = d;
      nearest = c;
    }
  }

  res.json({
    centre: nearest,
    distanceKm: Math.round(minDist * 10) / 10
  });
});

// 5. Explicit Session Wipe Endpoint
app.post("/api/wipe-session", (req, res) => {
  const { sessionId } = req.body || {};
  if (sessionId) ephemeralSessions.delete(sessionId);
  res.json({ wiped: true });
});

app.listen(PORT, () => {
  console.log(`Suno-Sakhi server running at http://localhost:${PORT}`);
});
