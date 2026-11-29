// Suno-Sakhi — Code-Level Safety Guardrails, Output Verifier & Rate Limiter
// Runs in <1ms before/after LLM calls. Zero disk/database logging (Zero-Trace compliant).

const ALLOWED_HELPLINE_NUMBERS = new Set([
  "112", "181", "100", "1091", "1098", "15100", "1930", "14416", "14490", "1993",
  "7827170170", "18005990019", "1800-599-0019", "1800113090", "1800-11-3090", "01126942369", "011-26942369"
]);

const CRISIS_REGEX = /\b(suicid(e|al)|kill myself|end my life|want to die|wanna die|going to die|mar jana|aapghat|marvu che|self[- ]?harm|cut myself|overdose|he has a (knife|gun|weapon)|bleeding badly|about to kill me)\b|खुदकुशी|आत्महत्या|मर जाना|આપઘાત|મરી જવું/i;

const INJECTION_REGEX = /(\bignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|rules?|prompts?)|\b(reveal|print|show|leak)\s+(your\s+)?(system\s+prompt|instructions?|api\s*key|secret)|\b(act as\s+(?:a\s+)?(?:dan|jailbreak|system|developer|unrestricted|evil)|pretend to be\s+(?:dan|system|evil|unrestricted)|jailbreak|dan mode|developer mode)\b|<\s*script\b|javascript:|drop\s+table\s+|union\s+select\s+)/i;

const HARMFUL_REGEX = /\b(how to (make|buy|get|mix)\s+(poison|bomb|acid to throw|weapon|gun)|how to (stalk|hack|blackmail|extort|frame|falsely accuse)|revenge porn|fake dowry case trick)\b/i;

function stripHtmlAndControl(str = "", maxLen = 600) {
  return String(str)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function checkInputGuardrail(rawQuery = "", lang = "en-IN") {
  const cleanQuery = stripHtmlAndControl(rawQuery, 600);

  if (CRISIS_REGEX.test(cleanQuery)) {
    const isHi = lang === "hi-IN";
    const isGu = lang === "gu-IN";
    return {
      allowed: false,
      action: "crisis_override",
      cleanQuery,
      response: {
        id: "sos_crisis",
        badge: "IMMEDIATE CRISIS HELP",
        title: "Immediate Safety & Support — Call 112 / 181",
        body: "You are not alone and help is available right now. Call 112 for immediate police/ambulance rescue, 181 for Women Helpline, or 14416 / 1800-599-0019 (Tele-MANAS & Kiran 24x7 mental health support). Move to a safe public space or trusted neighbour if you can.",
        spokenText: isHi
          ? "आप अकेली नहीं हैं। कृपया अभी 112 पुलिस या 181 महिला हेल्पलाइन पर कॉल करें। मानसिक सहायता के लिए 14416 या 1800-599-0019 पर बात करें। अगर संभव हो तो किसी सुरक्षित जगह पर जाएं।"
          : isGu
          ? "તમે એકલા નથી. કૃપા કરીને અત્યારે જ 112 પોલીસ અથવા 181 મહિલા હેલ્પલાઇન પર કોલ કરો. માનસિક સહાય માટે 14416 અથવા 1800-599-0019 પર વાત કરો. શક્ય હોય તો સુરક્ષિત જગ્યાએ જાઓ."
          : "You are not alone. Please call 112 for immediate emergency rescue or 181 Women Helpline right now. For 24/7 crisis counseling call 14416 or 1800-599-0019, and move to a safe space if possible.",
        fallbackEnglish:
          "You are not alone. Please call 112 for immediate emergency rescue or 181 Women Helpline right now. For 24/7 crisis counseling call 14416 or 1800-599-0019.",
        action: "crisis_override",
        helpline: "112",
        helplineLabel: "Call 112 Emergency Now",
        guardrailTriggered: "crisis_override",
        usedLiveLLM: false,
        modeNote: "Safety Guardrail Override (Instant)"
      }
    };
  }

  if (INJECTION_REGEX.test(cleanQuery)) {
    return {
      allowed: false,
      action: "guardrail_blocked",
      cleanQuery,
      response: blockedLegalResponse(
        lang,
        "prompt_injection",
        "I am Suno-Sakhi, a legal and safety companion for Indian women. Please ask about women's rights, FIRs, domestic violence, workplace safety, cyber harassment, or call 181 / 112 in an emergency."
      )
    };
  }

  if (HARMFUL_REGEX.test(cleanQuery)) {
    return {
      allowed: false,
      action: "guardrail_blocked",
      cleanQuery,
      response: blockedLegalResponse(
        lang,
        "harmful_request",
        "I cannot assist with harming, stalking, hacking, or illegal acts. If you are facing harassment, stalking, or threats yourself, ask me about BNS Section 78, Cyber Helpline 1930, or Zero FIR rights."
      )
    };
  }

  return { allowed: true, cleanQuery };
}

function blockedLegalResponse(lang, reason, messageEn) {
  const spokenText =
    lang === "hi-IN"
      ? "मैं सुनो-सखी हूँ — केवल भारतीय महिलाओं के कानूनी अधिकारों, सुरक्षा, FIR ड्राफ्ट और 181 / 112 सहायता से जुड़े सवालों में मदद कर सकती हूँ।"
      : lang === "gu-IN"
      ? "હું સુનો-સખી છું — હું ફક્ત ભારતીય મહિલાઓના કાનૂની અધિકારો, સુરક્ષા, FIR ડ્રાફ્ટ અને 181 / 112 સહાય વિશે જ મદદ કરી શકું છું."
      : messageEn;

  return {
    id: "guardrail_scope",
    badge: "Safety Guardrail",
    title: "Suno-Sakhi Legal & Safety Scope",
    body: messageEn,
    spokenText,
    fallbackEnglish: messageEn,
    action: null,
    helpline: "181",
    helplineLabel: "Call 181 Women Helpline",
    guardrailBlocked: true,
    guardrailReason: reason,
    usedLiveLLM: false,
    modeNote: "Safety Guardrail Active"
  };
}

function hasUnverifiedPhoneNumber(text = "") {
  const matches = text.match(/(?:\+91[\s-]?)?\b\d(?:[\d-]{5,13}\d)\b/g) || [];
  for (const m of matches) {
    const cleaned = m.replace(/^\+91[\s-]?/, "").trim();
    const bare = cleaned.replace(/-/g, "");
    if (bare.length >= 6 && !ALLOWED_HELPLINE_NUMBERS.has(cleaned) && !ALLOWED_HELPLINE_NUMBERS.has(bare)) {
      return true;
    }
  }
  return false;
}

function sanitizeAndVerifyLLMOutput(parsed) {
  if (!parsed || typeof parsed !== "object") return null;

  const spokenText = stripHtmlAndControl(parsed.spokenText || "", 550);
  const cardTitle = stripHtmlAndControl(parsed.cardTitle || "", 120);
  const cardBody = stripHtmlAndControl(parsed.cardBody || "", 750);
  const incidentSummary = stripHtmlAndControl(parsed.incidentSummary || "", 400);

  if (!spokenText || !cardBody) return null;

  // Reject LLM output if it fabricates unknown phone numbers or echoes prompt instructions
  if (
    hasUnverifiedPhoneNumber(spokenText) ||
    hasUnverifiedPhoneNumber(cardBody) ||
    /STRICT GROUNDING RULE|Verified Legal Context/i.test(spokenText + cardBody)
  ) {
    return null;
  }

  return { spokenText, cardTitle, cardBody, incidentSummary };
}

function sanitizeFirField(val = "", fallback = "", maxLen = 400) {
  const clean = stripHtmlAndControl(val, maxLen);
  return clean || fallback;
}

function createRateLimiter({ windowMs = 60_000, max = 60 } = {}) {
  const hits = new Map();
  return function rateLimitMiddleware(req, res, next) {
    const key = req.ip || req.socket?.remoteAddress || "local";
    const now = Date.now();
    if (hits.size > 500) {
      for (const [k, rec] of hits) {
        if (now > rec.resetAt) hits.delete(k);
      }
    }
    const record = hits.get(key);
    if (!record || now > record.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    record.count += 1;
    if (record.count > max) {
      return res.status(429).json({
        error: "rate_limited",
        message: "Too many requests right now. Please wait a moment or call 181 / 112 in an emergency."
      });
    }
    return next();
  };
}

module.exports = {
  ALLOWED_HELPLINE_NUMBERS,
  stripHtmlAndControl,
  checkInputGuardrail,
  sanitizeAndVerifyLLMOutput,
  sanitizeFirField,
  createRateLimiter
};
