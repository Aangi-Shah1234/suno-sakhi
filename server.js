const express = require("express");
const path = require("path");
const { searchLegalKnowledge, findNearestCentre, getStats } = require("./db");

const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

// Ephemeral In-Memory Session Store ONLY (Zero DB persistence for user chats, 15-min TTL)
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

// 1. System Status (Works 100% without secret keys)
app.get("/api/status", (req, res) => {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY);
  const sarvamConfigured = Boolean(process.env.SARVAM_API_KEY);
  const stats = getStats();
  res.json({
    status: "ok",
    mode: geminiConfigured ? "live_ai_rag" : "offline_verified_rag",
    database: "SQLite (Read-Only Legal & Shelter DB • 0 User Logs)",
    geminiConfigured,
    sarvamConfigured,
    zeroTrace: true,
    kbEntries: stats.legalCount,
    centresCount: stats.centreCount
  });
});

// 2. Ask Legal RAG Endpoint (SQLite Retrieval + Ephemeral RAM Memory + Optional Gemini)
app.post("/api/ask", async (req, res) => {
  const { query = "", lang = "hi-IN", sessionId = "" } = req.body || {};
  const history = getSessionHistory(sessionId);
  const prevId = history.length > 0 ? history[history.length - 1].matchedId : null;
  const matched = searchLegalKnowledge(query, prevId);

  appendSessionHistory(sessionId, query, matched.id);

  let spokenText =
    lang === "hi-IN"
      ? matched.speech_hi
      : lang === "gu-IN"
      ? matched.speech_gu
      : matched.speech_en;
  let usedLiveLLM = false;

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
      // Fall back cleanly to SQLite verified response
    }
  }

  res.json({
    id: matched.id,
    badge: matched.badge,
    title: matched.title,
    body: matched.body,
    spokenText,
    fallbackEnglish: matched.speech_en,
    helpline: matched.helpline,
    helplineLabel: matched.helpline_label,
    usedLiveLLM,
    modeNote: usedLiveLLM
      ? "SQLite RAG + Gemini"
      : "SQLite Verified RAG (No API key needed)"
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
      return res.json({ fallback: true });
    }
    const data = await apiRes.json();
    const audioBase64 = data?.audios?.[0];
    if (!audioBase64) return res.json({ fallback: true });
    res.json({ fallback: false, audioBase64 });
  } catch {
    res.json({ fallback: true });
  }
});

// 4. Nearest Sakhi Centre via SQLite + Haversine GPS
app.get("/api/nearest-centre", (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  res.json(findNearestCentre(lat, lng));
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
