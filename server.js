const express = require("express");
const fs = require("fs");
const path = require("path");
const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");
const {
  searchLegalKnowledge,
  searchTopLegalKnowledge,
  findNearestCentre,
  getStats,
  getAllLegalKnowledge,
  getAllCentres
} = require("./db");

const {
  stripHtmlAndControl,
  checkInputGuardrail,
  sanitizeAndVerifyLLMOutput,
  sanitizeFirField,
  createRateLimiter
} = require("./guardrails");

// Auto-load local .env if present unless explicitly disabled for zero-key harness tests
const envPath = path.join(__dirname, ".env");
if (!process.env.SUNO_SAKHI_SKIP_DOTENV && fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile(envPath);
  } catch {
    // Ignore malformed .env and rely on process.env
  }
}

const app = express();
const PORT = process.env.PORT || 8080;

app.set("trust proxy", 1);
app.use(express.json({ limit: "6mb" }));
app.use(express.static(path.join(__dirname, "public")));

const apiLimiter = createRateLimiter({ windowMs: 60_000, max: 120 });

// Fastest verified models first (~1.0s); capped at 3.5s per call to avoid UI hangs
const GEMINI_TEXT_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash"
];
const GEMINI_TTS_MODELS = [
  "gemini-2.5-flash-preview-tts",
  "gemini-3.1-flash-tts-preview"
];
const ttsCache = new Map();
const MAX_TTS_CACHE = 64;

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
  const now = Date.now();
  if (ephemeralSessions.size > 500) {
    for (const [k, v] of ephemeralSessions) {
      if (now > v.expiresAt) ephemeralSessions.delete(k);
    }
  }
  const history = getSessionHistory(sessionId);
  history.push({ query, matchedId });
  if (history.length > 6) history.shift();
  ephemeralSessions.set(sessionId, {
    history,
    expiresAt: now + SESSION_TTL_MS
  });
}

async function callGemini(parts, { expectJson = false, temperature = 0.4, timeoutMs = 4500 } = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const deadline = Date.now() + timeoutMs;
  for (const model of GEMINI_TEXT_MODELS) {
    const remaining = deadline - Date.now();
    if (remaining < 600) break;
    try {
      const payload = {
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature,
          maxOutputTokens: expectJson ? 760 : 500,
          thinkingConfig: { thinkingBudget: 0 },
          ...(expectJson ? { responseMimeType: "application/json" } : {})
        }
      };

      const apiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(remaining),
          body: JSON.stringify(payload)
        }
      );

      if (!apiRes.ok) continue;
      const data = await apiRes.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return { text: text.trim(), model };
    } catch {
      // Try next fallback model within remaining budget or fall back to SQLite RAG
    }
  }
  return null;
}

function pcmL16ToWavBase64(pcmBase64, sampleRate = 24000, channels = 1) {
  const pcm = Buffer.from(pcmBase64, "base64");
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;
  const wavHeader = Buffer.alloc(44);
  wavHeader.write("RIFF", 0);
  wavHeader.writeUInt32LE(36 + pcm.length, 4);
  wavHeader.write("WAVE", 8);
  wavHeader.write("fmt ", 12);
  wavHeader.writeUInt32LE(16, 16);
  wavHeader.writeUInt16LE(1, 20);
  wavHeader.writeUInt16LE(channels, 22);
  wavHeader.writeUInt32LE(sampleRate, 24);
  wavHeader.writeUInt32LE(byteRate, 28);
  wavHeader.writeUInt16LE(blockAlign, 32);
  wavHeader.writeUInt16LE(16, 34);
  wavHeader.write("data", 36);
  wavHeader.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([wavHeader, pcm]).toString("base64");
}

function detectFirCommand(query) {
  const qLower = (query || "").trim().toLowerCase();
  if (
    /\b(write|draft|create|prepare|generate|make)\s+(my|me\s+an?|an?\s+)?(zero\s*)?(fir|police\s+complaint|complaint|shikayat)\b/i.test(qLower) ||
    /\b(help\s+me|want\s+to|need\s+(?:an?\s+)?)\s*(write|draft|create|prepare|make)?\s*(?:an?\s+)?(zero\s*)?(fir|complaint|shikayat)\b/i.test(qLower) ||
    /^(can|could|will|would|please)\s+(you\s+)?(please\s+)?(help\s+me\s+)?(write|draft|create|prepare|generate)\b.*\b(zero\s*)?(fir|complaint|shikayat)\b/i.test(qLower)
  ) {
    if (!/^(how|where|what|why|when)\b/i.test(qLower)) return true;
  }
  if (/^(how|can|could|where|what|why|when|is|does|should|kya|kaise|क्या|कैसे|શું|કેવી રીતે)\b/i.test(qLower)) {
    if (/(fir|एफआईआर|એફઆઈઆર).*(लिख|बना|तैयार|લખ|બનાવ)|(लिख|बना|तैयार|લખ|બનાવ).*(fir|एफआईआर|એફઆઈઆર)/i.test(qLower)) {
      return true;
    }
    return false;
  }
  return (
    /^(write|draft|create|prepare|generate|likh|likho)\b.*\b(fir|complaint|shikayat)\b/i.test(qLower) ||
    /(fir|एफआईआर|એફઆઈઆર)\s*(लिख|लख|बना|લખ|બનાવ)/i.test(qLower) ||
    qLower.includes("एफआईआर लिख") ||
    qLower.includes("એફઆઈઆર લખ")
  );
}

function matchesSecretCodeword(spoken, phrase) {
  if (!phrase || !spoken) return false;
  const s = spoken.normalize("NFC").toLowerCase();
  const p = phrase.normalize("NFC").toLowerCase().trim();
  const escapeRx = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const boundaryMatch = (w) => new RegExp(`(?:^|[\\s,.;!?])${escapeRx(w)}(?:$|[\\s,.;!?])`, "i").test(s);
  if (boundaryMatch(p)) return true;
  const words = p.split(/\s+/).filter((w) => w.length >= 2);
  return words.length > 0 && words.every((w) => boundaryMatch(w));
}

const LOCALIZED_CARD_TITLES = {
  dv: { hi: "घर में रहने और सुरक्षा का अधिकार", gu: "ઘરમાં રહેવાનો અને સુરક્ષાનો અધિકાર" },
  custody_maintenance: { hi: "बच्चे की कस्टडी और गुजारा भत्ता", gu: "બાળકની કસ્ટડી અને ભરણપોષણ" },
  harassment: { hi: "पीछा करना, छेड़छाड़ और उत्पीड़न से सुरक्षा", gu: "પીછો કરવો, છેડતી અને સતામણી સામે રક્ષણ" },
  posh: { hi: "कार्यस्थल पर यौन उत्पीड़न से अधिकार", gu: "કાર્યસ્થળે જાતીય સતામણી સામે અધિકાર" },
  kidnapping: { hi: "अपहरण और अवैध बंधक से सुरक्षा", gu: "અપહરણ અને ગેરકાયદેસર કેદ સામે રક્ષણ" },
  false_case: { hi: "साइबर ब्लैकमेल, निजी फोटो और धमकी", gu: "સાયબર બ્લેકમેલ, ખાનગી ફોટા અને ધમકી" },
  dowry: { hi: "दहेज उत्पीड़न के विरुद्ध सुरक्षा", gu: "દહેજ સતામણી સામે કાનૂની રક્ષણ" },
  fir: { hi: "सुरक्षित रूप से पुलिस शिकायत (ज़ीरो FIR)", gu: "સુરક્ષિત રીતે પોલીસ ફરિયાદ (ઝીરો FIR)" },
  legal: { hi: "100% मुफ्त सरकारी वकील (NALSA)", gu: "100% મફત સરકારી વકીલ (NALSA)" },
  shelter: { hi: "नज़दीकी सुरक्षित आश्रय और चिकित्सा मदद", gu: "નજીકનું સુરક્ષિત આશ્રયસ્થાન અને તબીબી મદદ" },
  stridhan: { hi: "स्त्रीधन — आपके गहनों पर कानूनी अधिकार", gu: "સ્ત્રીધન — તમારા ઘરેણાં પર કાનૂની માલિકી" },
  acid_attack: { hi: "एसिड हमला — सख्त सज़ा और मुफ्त इलाज", gu: "એસિડ હુમલો — કડક સજા અને મફત સારવાર" },
  nri_abuse: { hi: "NRI पति द्वारा परित्याग और पासपोर्ट मदद", gu: "NRI પતિ દ્વારા ત્યાગ અને પાસપોર્ટ સહાય" },
  maintenance: { hi: "तलाक के बिना मासिक गुजारा भत्ता", gu: "છૂટાછેડા વગર માસિક ભરણપોષણ" },
  sos: { hi: "तुरंत आपातकालीन पुलिस सहायता (112)", gu: "તાત્કાલિક કટોકટી પોલીસ સહાય (112)" }
};

function getLocalizedTitle(matched, lang) {
  const entry = LOCALIZED_CARD_TITLES[matched.id];
  if (lang === "hi-IN" && entry?.hi) return entry.hi;
  if (lang === "gu-IN" && entry?.gu) return entry.gu;
  return matched.title;
}

async function runAskPipeline({ query = "", lang = "en-IN", sessionId = "", isCodeword = false }) {
  // Deterministic input guardrails (crisis override + injection / harmful blocking)
  if (!isCodeword) {
    const guard = checkInputGuardrail(query, lang);
    if (!guard.allowed) {
      return { ...guard.response, firDraft: "" };
    }
    query = guard.cleanQuery;
  }

  const isFirCommand = !isCodeword && detectFirCommand(query);
  const history = getSessionHistory(sessionId);
  const prevId = history.length > 0 ? history[history.length - 1].matchedId : null;

  let topMatches = isCodeword
    ? [searchLegalKnowledge("sos")]
    : searchTopLegalKnowledge(query, prevId, 3);
  if (isFirCommand && topMatches[0]?.id === "fir" && prevId && prevId !== "fir") {
    topMatches = searchTopLegalKnowledge(prevId, null, 2);
  }
  const matched = topMatches[0];

  appendSessionHistory(sessionId, query, matched.id);

  let spokenText =
    lang === "hi-IN"
      ? matched.speech_hi
      : lang === "gu-IN"
      ? matched.speech_gu
      : matched.speech_en;
  let cardTitle = getLocalizedTitle(matched, lang);
  let cardBody =
    lang === "hi-IN"
      ? matched.speech_hi
      : lang === "gu-IN"
      ? matched.speech_gu
      : matched.body;
  let fallbackEnglish = matched.speech_en;
  let action = null;
  let usedLiveLLM = false;
  let activeModel = null;

  const cleanQ = (query || "").trim();
  if (!isCodeword && !isFirCommand) {
    if (lang === "hi-IN") {
      spokenText = `${matched.speech_hi} यह ${matched.badge} के अंतर्गत आता है, और इस कानून की पूरी जानकारी स्क्रीन पर नीचे दी गई है।`;
      fallbackEnglish = `${matched.speech_en} This is covered under ${matched.badge}, and the law details are shown below on your screen.`;
    } else if (lang === "gu-IN") {
      spokenText = `${matched.speech_gu} આ ${matched.badge} હેઠળ આવે છે, અને આ કાયદાની સંપૂર્ણ વિગતો સ્ક્રીન પર નીચે આપેલી છે.`;
      fallbackEnglish = `${matched.speech_en} This is covered under ${matched.badge}, and the law details are shown below on your screen.`;
    } else {
      spokenText = `${matched.speech_en} This falls under ${matched.badge}, and the exact law details are shown below on your screen.`;
      fallbackEnglish = spokenText;
    }
    if (cleanQ.length > 4 && lang === "en-IN") {
      const snippet = cleanQ.length > 75 ? cleanQ.slice(0, 72) + "..." : cleanQ;
      cardBody = `For your situation ("${snippet}"): ${matched.body}`;
    }
  }

  if (isCodeword) {
    action = "codeword_sos";
    cardTitle =
      lang === "hi-IN"
        ? "गुप्त कोड-वर्ड सक्रिय (112 तैयार)"
        : lang === "gu-IN"
        ? "ગુપ્ત કોડ-વર્ડ સક્રિય (112 તૈયાર)"
        : "Secret Code-Word Triggered (112 Ready)";
    cardBody =
      lang === "hi-IN"
        ? "गुप्त कोड-वर्ड पहचाना गया है। 112 पुलिस सहायता और नज़दीकी सखी केंद्र GPS चुपचाप सक्रिय हो गया है।"
        : lang === "gu-IN"
        ? "ગુપ્ત કોડ-વર્ડ ઓળખાયો છે. 112 પોલીસ સહાય અને નજીકનું સખી કેન્દ્ર GPS ચૂપચાપ સક્રિય થઈ ગયું છે."
        : "Secret code-word recognized. 112 Police emergency link and nearest Sakhi Centre GPS lookup have been activated silently.";
    spokenText =
      lang === "hi-IN"
        ? "गुप्त कोड-वर्ड पहचाना गया है। 112 पुलिस सहायता और आपका नज़दीकी सखी GPS केंद्र तैयार है। स्क्रीन छुपाने के लिए कभी भी Esc दबाएं।"
        : lang === "gu-IN"
        ? "ગુપ્ત કોડ-વર્ડ ઓળખાયો છે. 112 પોલીસ સહાય અને નજીકનું સખી GPS કેન્દ્ર તૈયાર છે. સ્ક્રીન છુપાવવા માટે Esc દબાવો."
        : "Secret code-word detected. Silent 112 Police routing and nearest Sakhi Centre GPS are now ready on your screen. Press Escape anytime to hide.";
    fallbackEnglish =
      "Secret code-word detected. Silent 112 Police routing and nearest Sakhi Centre GPS are now ready on your screen.";
  } else if (isFirCommand) {
    action = "fir_draft";
    cardTitle =
      lang === "hi-IN"
        ? "हाँ — आपका ज़ीरो-FIR ड्राफ्ट तैयार है"
        : lang === "gu-IN"
        ? "હા — તમારો ઝીરો-FIR ડ્રાફ્ટ તૈયાર છે"
        : "Yes — Writing Your Zero-FIR Draft";
    cardBody =
      lang === "hi-IN"
        ? "आपका औपचारिक ज़ीरो-FIR ड्राफ्ट ज़ीरो-FIR ड्राफ्टर टैब में तैयार कर दिया गया है। आप इसे पढ़, कॉपी या .TXT में डाउनलोड कर सकती हैं।"
        : lang === "gu-IN"
        ? "તમારો ઔપચારિક ઝીરો-FIR ડ્રાફ્ટ ઝીરો-FIR ડ્રાફ્ટર ટેબમાં તૈયાર કરી દેવામાં આવ્યો છે. તમે તેને વાંચી, કોપી કે .TXT તરીકે ડાઉનલોડ કરી શકો છો."
        : "Your formal Zero-FIR complaint draft has already been generated in the Zero-FIR Drafter tab. Review details, copy, or download .TXT.";
    spokenText =
      lang === "hi-IN"
        ? "मैंने आपका ज़ीरो-FIR शिकायत ड्राफ्ट पहले ही ज़ीरो-FIR ड्राफ्टर टैब में तैयार कर दिया है — आप इसे पढ़, कॉपी या डाउनलोड कर सकती हैं।"
        : lang === "gu-IN"
        ? "મેં તમારો ઝીરો-FIR ફરિયાદ ડ્રાફ્ટ પહેલેથી જ ઝીરો-FIR ડ્રાફ્ટર ટેબમાં તૈયાર કરી દીધો છે — તમે તેને વાંચી, કોપી કે ડાઉનલોડ કરી શકો છો."
        : "I have already drafted your Zero-FIR complaint in the Zero-FIR Drafter tab on your screen. You can review, copy, or download it right now.";
    fallbackEnglish =
      "I have already drafted your Zero-FIR complaint in the Zero-FIR Drafter tab on your screen to copy or download.";
  }

  // Upgrade reply with Live Gemini Multi-Topic RAG when GEMINI_API_KEY is configured
  let customIncidentSummary = cleanQ || matched.title;
  if (process.env.GEMINI_API_KEY && !isCodeword && cleanQ.length > 2) {
    const langName =
      lang === "hi-IN"
        ? "natural, warm conversational Hindi (Devanagari script only)"
        : lang === "gu-IN"
        ? "natural, warm conversational Gujarati (Gujarati script only, no Hindi words)"
        : "clear, empathetic Indian English";

    const contextProvisions = topMatches
      .map(
        (m, idx) =>
          `[${idx + 1}] ${m.badge} — ${m.title}\nFacts: ${m.body}\nHelpline: ${m.helpline}`
      )
      .join("\n\n");

    const recentHistoryText =
      history.length > 1
        ? `Previous questions in this RAM-only session: ${history
            .slice(0, -1)
            .map((h) => `"${h.query}"`)
            .join(", ")}`
        : "First message in session.";

    const prompt = `You are Suno-Sakhi, a calm, empowering female legal & safety companion for women in India.
STRICT GROUNDING RULE: Base your legal facts ONLY on the verified Indian law provisions provided below (and standard Indian women helplines 181, 112, 15100, 1930, 1091). Never fabricate section numbers or helplines.
APP CAPABILITY RULE: Suno-Sakhi HAS a built-in Zero-FIR Complaint Drafter in the app. NEVER say "I cannot draft an FIR" or "I cannot write a complaint". If the user wants an FIR, guide them to the Zero-FIR Drafter or confirm it is ready.

${recentHistoryText}

Verified Legal Context from SQLite DB:
${contextProvisions}

User's current input: "${cleanQ}"
Is this an explicit command to write an FIR?: ${isFirCommand ? "YES" : "NO"}

Return strict JSON with these 4 string fields:
1. "spokenText": 2 to 3 warm, crystal-clear spoken sentences in plain everyday ${langName} so any listener easily understands without heavy legal jargon. Explicitly state the exact Indian law/section protecting them (for example "${matched.badge}"). ${
      isFirCommand
        ? 'Start by clearly confirming that you have already drafted their Zero-FIR complaint in the Zero-FIR Drafter tab on their screen so they can review, copy, or download it.'
        : 'Clearly add that the full law details are shown below on their screen.'
    }
2. "cardTitle": Short 4-7 word heading in ${langName} summarizing the legal advice.
3. "cardBody": Clear 2-sentence actionable summary in ${langName} citing exact sections/helplines from the context above.
4. "incidentSummary": A crisp 1-sentence formal factual summary (in English) suitable for a Zero-FIR complaint body based on the user's input.`;

    const gemRes = await callGemini([{ text: prompt }], {
      expectJson: true,
      temperature: 0.3,
      timeoutMs: 3500
    });
    if (gemRes) {
      try {
        const parsed = JSON.parse(gemRes.text);
        const verified = sanitizeAndVerifyLLMOutput(parsed);
        if (verified) {
          spokenText = verified.spokenText;
          if (isFirCommand && !/(fir|ડ્રાફ્ટ|ड्राफ्ट|टैब|ટેબ|tab)/i.test(spokenText)) {
            const firPrefix =
              lang === "hi-IN"
                ? "मैंने आपका ज़ीरो-FIR ड्राफ्ट पहले ही ज़ीरो-FIR ड्राफ्टर टैब में तैयार कर दिया है। "
                : lang === "gu-IN"
                ? "મેં તમારો ઝીરો-FIR ડ્રાફ્ટ પહેલેથી જ ઝીરો-FIR ડ્રાફ્ટર ટેબમાં તૈયાર કરી દીધો છે. "
                : "I have already drafted your Zero-FIR in the Zero-FIR Drafter tab on your screen. ";
            spokenText = firPrefix + spokenText;
          }
          if (verified.cardTitle) cardTitle = verified.cardTitle;
          cardBody = verified.cardBody;
          if (verified.incidentSummary) customIncidentSummary = verified.incidentSummary;
          fallbackEnglish = verified.cardBody;
          usedLiveLLM = true;
          activeModel = gemRes.model;
        }
      } catch {
        // Keep deterministic grounded response on malformed JSON or failed guardrail verification
      }
    }
  }

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
  const timeStr = now.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit"
  });

  const applicableLaws = topMatches
    .map((m) => m.badge)
    .filter((v, i, a) => a.indexOf(v) === i)
    .join(" | ");

  const firDraft = `ZERO FIR / INCIDENT COMPLAINT DRAFT (PRE-CRISIS PREP)
Date: ${dateStr} | Time: ${timeStr}
Applicable Law(s): ${applicableLaws}
------------------------------------------------------------
To,
The Officer-in-Charge,
Nearest Police Station (Zero FIR — Mandatory Registration under BNSS)

Subject: Complaint regarding ${matched.title}

Respected Sir/Madam,
I am reporting an incident occurring on ${dateStr}.
Summary of Incident: ${customIncidentSummary}

Legal Rights Requested:
1. Register this complaint immediately as a Zero FIR regardless of jurisdiction.
2. Record my statement strictly in the presence of a Female Police Officer.
3. Provide a free copy of the registered FIR immediately.
4. Reference: ${applicableLaws} | Helpline: ${matched.helpline}
------------------------------------------------------------
Generated privately by Suno-Sakhi (Zero-Trace Session).`;

  let lawPoints = [];
  try {
    lawPoints = matched.law_points ? JSON.parse(matched.law_points) : [];
  } catch {
    lawPoints = [];
  }

  return {
    id: matched.id,
    badge: isFirCommand
      ? "Zero-FIR Draft Created"
      : isCodeword
      ? "SILENT SOS ARMED"
      : matched.badge,
    title: cardTitle,
    body: cardBody,
    lawPoints,
    spokenText,
    fallbackEnglish,
    action,
    helpline: matched.helpline,
    helplineLabel: matched.helpline_label,
    firDraft,
    usedLiveLLM,
    modeNote: usedLiveLLM
      ? `Online AI Active (${activeModel})`
      : "SQLite Verified RAG (No API key needed)"
  };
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
    ttsReady: geminiConfigured || sarvamConfigured,
    zeroTrace: true,
    kbEntries: stats.legalCount,
    centresCount: stats.centreCount
  });
});

// 2. Ask Legal RAG Endpoint (SQLite Multi-Entry Retrieval + Gemini Fast Lite + Guardrails)
app.post("/api/ask", apiLimiter, async (req, res) => {
  const { query = "", lang = "en-IN", sessionId = "", isCodeword = false } = req.body || {};
  const result = await runAskPipeline({ query, lang, sessionId, isCodeword });
  res.json(result);
});

// 2b. Multimodal Audio Voice Endpoint (Backup when browser SpeechRecognition is unavailable)
app.post("/api/voice-ask", apiLimiter, async (req, res) => {
  const {
    audioBase64 = "",
    mimeType = "audio/webm",
    lang = "en-IN",
    sessionId = "",
    secretPhrase = ""
  } = req.body || {};

  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: "key_not_set",
      message: "GEMINI_API_KEY not configured for server audio transcription."
    });
  }
  if (!audioBase64 || typeof audioBase64 !== "string") {
    return res.status(400).json({ error: "missing_audio" });
  }

  const allowedMimes = new Set(["audio/webm", "audio/ogg", "audio/mp4", "audio/wav", "audio/mpeg"]);
  const rawMime = String(mimeType).split(";")[0].trim().toLowerCase();
  const cleanMime = allowedMimes.has(rawMime) ? rawMime : "audio/webm";
  const transRes = await callGemini(
    [
      {
        text: `Transcribe this spoken user audio accurately into plain text (keep English in Latin script, Hindi in Devanagari, Gujarati in Gujarati script). Return ONLY the exact transcribed words with no quotes or commentary. Preferred language hint: ${lang}.`
      },
      { inlineData: { mimeType: cleanMime, data: audioBase64 } }
    ],
    { expectJson: false, temperature: 0.1, timeoutMs: 5000 }
  );

  const transcript = stripHtmlAndControl(transRes?.text || "", 400);
  if (!transcript) {
    return res.json({ transcript: "", noSpeech: true });
  }

  const isCodeword = Boolean(secretPhrase && matchesSecretCodeword(transcript, secretPhrase));
  const result = await runAskPipeline({ query: transcript, lang, sessionId, isCodeword });
  res.json({ transcript, isCodeword, ...result });
});

const EDGE_FEMALE_VOICES = {
  "gu-IN": "gu-IN-DhwaniNeural",
  "hi-IN": "hi-IN-SwaraNeural",
  "en-IN": "en-IN-NeerjaNeural"
};

async function synthesizeEdgeFemaleVoice(text, lang = "en-IN", timeoutMs = 6500) {
  const voice = EDGE_FEMALE_VOICES[lang] || EDGE_FEMALE_VOICES["en-IN"];
  const tts = new MsEdgeTTS();
  let timer = null;
  try {
    const work = (async () => {
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = await tts.toStream(text);
      const chunks = [];
      for await (const chunk of audioStream) {
        chunks.push(chunk);
      }
      return Buffer.concat(chunks).toString("base64");
    })();
    work.catch(() => {});
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Edge TTS timeout")), timeoutMs);
    });
    const audioBase64 = await Promise.race([work, timeout]);
    return audioBase64 ? { audioBase64, voice } : null;
  } finally {
    if (timer) clearTimeout(timer);
    try {
      tts.close();
    } catch {}
  }
}

// 3. Natural Female Voice TTS Endpoint (RAM Cache -> Sarvam -> Microsoft Edge Neural Female -> Gemini Aoede -> Browser Female)
app.post("/api/tts", apiLimiter, async (req, res) => {
  const { text = "", lang = "en-IN" } = req.body || {};
  const cleanText = stripHtmlAndControl(text, 450);
  if (!cleanText) return res.json({ fallback: true });

  const cacheKey = `${lang}:${cleanText}`;
  if (ttsCache.has(cacheKey)) {
    return res.json(ttsCache.get(cacheKey));
  }

  const rememberTts = (payload) => {
    if (ttsCache.size >= MAX_TTS_CACHE) {
      const oldestKey = ttsCache.keys().next().value;
      ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, payload);
    return res.json(payload);
  };

  if (process.env.SARVAM_API_KEY) {
    try {
      const sarvamLang = lang === "gu-IN" ? "gu-IN" : lang === "hi-IN" ? "hi-IN" : "en-IN";
      const apiRes = await fetch("https://api.sarvam.ai/text-to-speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": process.env.SARVAM_API_KEY
        },
        signal: AbortSignal.timeout(3000),
        body: JSON.stringify({
          inputs: [cleanText],
          target_language_code: sarvamLang,
          speaker: "meera",
          model: "bulbul:v1"
        })
      });
      if (apiRes.ok) {
        const data = await apiRes.json();
        const audioBase64 = data?.audios?.[0];
        if (audioBase64) {
          return rememberTts({ fallback: false, audioBase64, mimeType: "audio/wav", provider: "sarvam" });
        }
      }
    } catch {
      // Fall through to Microsoft Neural Female TTS
    }
  }

  // Primary free, unlimited female neural voices for Gujarati (Dhwani), Hindi (Swara), English (Neerja)
  if (!process.env.SUNO_SAKHI_DISABLE_EDGE_TTS) {
    try {
      const edgeTimeoutMs = lang === "gu-IN" ? 8000 : 4500;
      const edgeRes = await synthesizeEdgeFemaleVoice(cleanText, lang, edgeTimeoutMs);
      if (edgeRes?.audioBase64) {
        return rememberTts({
          fallback: false,
          audioBase64: edgeRes.audioBase64,
          mimeType: "audio/mpeg",
          provider: `msedge-tts:${edgeRes.voice}`
        });
      }
    } catch {
      // Fall through gracefully to Gemini Aoede or browser female speechSynthesis
    }
  }

  if (process.env.GEMINI_API_KEY) {
    for (const ttsModel of GEMINI_TTS_MODELS) {
      try {
        const apiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(9500),
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: cleanText }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: "Aoede" }
                  }
                }
              }
            })
          }
        );
        if (!apiRes.ok) continue;
        const data = await apiRes.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const inline = parts.find((p) => p?.inlineData?.data)?.inlineData;
        if (inline?.data) {
          const wavBase64 = pcmL16ToWavBase64(inline.data, 24000, 1);
          return rememberTts({ fallback: false, audioBase64: wavBase64, mimeType: "audio/wav", provider: `gemini-tts:${ttsModel}` });
        }
      } catch {
        // Try next Gemini TTS model or fall back to browser female synthesis
      }
    }
  }

  res.json({
    fallback: true,
    message: "TTS API key not configured — using browser speech synthesis"
  });
});

// 4. Nearest Sakhi Centre via SQLite + Haversine GPS
app.get("/api/nearest-centre", (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  res.json(findNearestCentre(lat, lng));
});

// 5. All Legal Knowledge Entries (for Legal Library page)
app.get("/api/legal-kb", (req, res) => {
  res.json({ items: getAllLegalKnowledge() });
});

// 6. All Sakhi Centres (for Shelter Finder page)
app.get("/api/centres", (req, res) => {
  res.json({ centres: getAllCentres() });
});

// 7. Dedicated Zero-FIR Draft Generator (for FIR Drafter page)
app.post("/api/fir-draft", apiLimiter, async (req, res) => {
  const name = sanitizeFirField(req.body?.name, "[Complainant Name]", 120);
  const when = sanitizeFirField(req.body?.when, "", 80);
  let where = sanitizeFirField(req.body?.where, "", 180);
  let who = sanitizeFirField(req.body?.who, "", 180);
  const rawWhat = sanitizeFirField(req.body?.what, "", 800);
  const category = sanitizeFirField(req.body?.category, "", 100);

  // Deduplicate repeated voice phrases (e.g. "my in laws are harassing my in laws are harassing me")
  const what = rawWhat.replace(/\b(.{8,60}?)\s+\1\b/gi, "$1").trim();

  // Strip generic "for this FIR / write FIR" filler when matching the substantive offence
  const searchQuery = `${category} ${what}`
    .replace(/\b(for\s+this\s+fir|write\s+(an?\s+)?fir|draft\s+(an?\s+)?fir|zero\s+fir|his\s+name)\b/gi, " ")
    .trim();
  const topMatches = searchTopLegalKnowledge(searchQuery || `${category} ${what}`, null, 3);
  const substantive = topMatches.find((m) => m.id !== "fir" && m.id !== "general") || topMatches[0];
  const matched = substantive;

  // Auto-infer Who and Where from the incident description if the user left them blank
  if (!who) {
    if (/\b(in[-\s]?laws|sasural|mother[-\s]?in[-\s]?law|father[-\s]?in[-\s]?law)\b/i.test(what)) {
      who = "In-laws / Husband's Family";
    } else if (/\b(husband|pati)\b/i.test(what)) {
      who = "Husband";
    } else if (/\b(boss|manager|supervisor|colleague|employer)\b/i.test(what)) {
      who = "Employer / Workplace Supervisor";
    } else {
      who = "[Accused Name / Relationship]";
    }
  }
  if (!where) {
    if (/\b(home|house|sasural|in[-\s]?laws|matrimonial)\b/i.test(what)) {
      where = "Matrimonial / Shared Home";
    } else if (/\b(office|workplace|company|work)\b/i.test(what)) {
      where = "Workplace / Office";
    } else {
      where = "[Location of Incident]";
    }
  }

  const now = new Date();
  const dateStr =
    when ||
    now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

  let subjectLine = `Formal Complaint regarding ${matched.title}`;
  let incidentBlock = what
    ? `I am facing ${matched.title.toLowerCase()} (${matched.badge}). Specifically, ${what}. This has caused me serious distress and threatens my safety and legal rights.`
    : matched.body;

  if (process.env.GEMINI_API_KEY && what.length > 8) {
    const gemRes = await callGemini(
      [
        {
          text: `You are drafting a formal Indian police Zero-FIR complaint.
User's raw statement: "${what}"
Known accused: "${who}" | Known location: "${where}" | Applicable Law: ${matched.badge} (${matched.title})
Return strict JSON with 4 string fields:
1. "subject": Crisp 6-12 word police complaint subject line citing ${matched.title}.
2. "who": Accused person/relationship extracted from the statement if "${who}" is a placeholder, otherwise keep "${who}".
3. "where": Incident location extracted from the statement if "${where}" is a placeholder, otherwise keep "${where}".
4. "incidentParagraph": Clear, formal, respectful 3-4 sentence Indian police Zero-FIR incident paragraph in English summarizing only the facts provided (never invent names, dates, or fake facts).`
        }
      ],
      { expectJson: true, temperature: 0.2, timeoutMs: 4200 }
    );
    if (gemRes?.text) {
      try {
        const parsed = JSON.parse(gemRes.text);
        if (parsed.subject) subjectLine = stripHtmlAndControl(parsed.subject, 160) || subjectLine;
        if (parsed.who && who.startsWith("[")) who = stripHtmlAndControl(parsed.who, 140) || who;
        if (parsed.where && where.startsWith("[")) where = stripHtmlAndControl(parsed.where, 140) || where;
        if (parsed.incidentParagraph) {
          incidentBlock = stripHtmlAndControl(parsed.incidentParagraph, 900) || incidentBlock;
        }
      } catch {
        // Keep deterministic customized block
      }
    }
  }

  const draft = `ZERO FIR / FORMAL INCIDENT COMPLAINT
Date of Report: ${now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} | Time: ${timeStr}
Applicable Law: ${matched.badge}
------------------------------------------------------------
To,
The Officer-in-Charge,
Nearest Police Station (Zero FIR — Mandatory Registration under BNSS)

Subject: ${subjectLine}

Respected Sir/Madam,

I, ${name}, wish to report an incident that occurred on ${dateStr} at ${where}.

Person(s) Involved: ${who}

Details of the Incident:
${incidentBlock}

Legal Rights & Immediate Relief Requested:
1. Register this complaint immediately as a Zero FIR regardless of territorial jurisdiction.
2. Record my statement strictly in the presence of a Female Police Officer.
3. Provide a free copy of the registered FIR immediately as mandated by law.
4. Reference Provision: ${matched.badge}
5. Official Support Helpline: ${matched.helpline} (${matched.helpline_label})
------------------------------------------------------------
Generated privately by Suno-Sakhi (Zero-Trace Session — No data stored on server).`;

  res.json({
    draft,
    badge: matched.badge,
    title: matched.title,
    helpline: matched.helpline
  });
});

// 8. Explicit Session Wipe Endpoint
app.post("/api/wipe-session", (req, res) => {
  const { sessionId } = req.body || {};
  if (sessionId) ephemeralSessions.delete(sessionId);
  res.json({ wiped: true });
});

// Clean multi-page routes (both /page and /page.html work)
["app", "library", "guide", "fir", "shelter", "emergency"].forEach((page) => {
  app.get(`/${page}`, (req, res) => {
    res.sendFile(path.join(__dirname, "public", `${page}.html`));
  });
});

app.listen(PORT, () => {
  console.log(`Suno-Sakhi server running at http://localhost:${PORT}`);
});
