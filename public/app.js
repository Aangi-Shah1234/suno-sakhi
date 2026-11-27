// Suno-Sakhi Frontend — Connected to Verified Legal RAG Backend
// Zero Sign-In • Ephemeral Session Memory • Wispr Flow + Optional Sarvam TTS

const mainApp = document.getElementById("main-app");
const disguiseScreen = document.getElementById("disguise-screen");
const panicBtn = document.getElementById("panic-btn");
const unhideBtn = document.getElementById("unhide-btn");

const ragModeLabel = document.getElementById("rag-mode-label");
const themeToggle = document.getElementById("theme-toggle");
const audioOnlyBtn = document.getElementById("audio-only-btn");
const audioOnlyLabel = document.getElementById("audio-only-label");

const voiceOrb = document.getElementById("voice-orb");
const micBtn = document.getElementById("mic-btn");
const statusHeading = document.getElementById("status-heading");
const statusSub = document.getElementById("status-sub");
const speakingBar = document.getElementById("speaking-bar");
const stopAudioBtn = document.getElementById("stop-audio-btn");
const repeatSlowBtn = document.getElementById("repeat-slow-btn");

const wisprInput = document.getElementById("wispr-input");
const wisprSendBtn = document.getElementById("wispr-send-btn");

const smartCard = document.getElementById("smart-card");
const smartBadge = document.getElementById("smart-badge");
const smartTitle = document.getElementById("smart-title");
const smartBody = document.getElementById("smart-body");
const smartActions = document.getElementById("smart-actions");
const clearCardBtn = document.getElementById("clear-card-btn");
const wipeTimerEl = document.getElementById("wipe-timer");

const langBtns = document.querySelectorAll(".lang-btn");
const stripBtns = document.querySelectorAll(".strip-btn");

let currentLang = "hi-IN";
let isListening = false;
let audioOnlyMode = false;
let lastSpokenText = "";
let lastFallbackEnglish = "";
let wipeInterval = null;
let currentAudioEl = null;

// Ephemeral session ID (lives only in RAM, wiped on Quick Hide or tab close)
const sessionId = "sess_" + Math.random().toString(36).slice(2, 10);

// ================= 1. BACKEND STATUS CHECK =================
async function checkBackendStatus() {
  try {
    const res = await fetch("/api/status");
    const data = await res.json();
    if (data.mode === "live_ai_rag") {
      ragModeLabel.textContent = "Zero-Trace • Live AI RAG";
    } else {
      ragModeLabel.textContent = "Zero-Trace • Verified Offline RAG (No Key Needed)";
    }
  } catch {
    ragModeLabel.textContent = "No Sign-In • Zero-Trace";
  }
}
checkBackendStatus();

// ================= 2. THEME, AUDIO-ONLY & AUTO-WIPE =================
themeToggle.addEventListener("click", () => {
  const curr = document.documentElement.getAttribute("data-theme");
  document.documentElement.setAttribute("data-theme", curr === "light" ? "dark" : "light");
});

audioOnlyBtn.addEventListener("click", () => {
  audioOnlyMode = !audioOnlyMode;
  audioOnlyLabel.textContent = audioOnlyMode ? "Audio-Only: On" : "Audio-Only: Off";
  if (audioOnlyMode) smartCard.classList.add("hidden");
});

clearCardBtn.addEventListener("click", wipeSmartCard);

function wipeSmartCard() {
  if (wipeInterval) clearInterval(wipeInterval);
  smartCard.classList.add("fading");
  setTimeout(() => {
    smartCard.classList.add("hidden");
    smartCard.classList.remove("fading");
  }, 380);
}

function startAutoWipeTimer() {
  if (wipeInterval) clearInterval(wipeInterval);
  let secondsLeft = 30;
  wipeTimerEl.textContent = `Auto-wipes in ${secondsLeft}s`;
  wipeInterval = setInterval(() => {
    secondsLeft--;
    if (secondsLeft <= 0) {
      wipeSmartCard();
    } else {
      wipeTimerEl.textContent = `Auto-wipes in ${secondsLeft}s`;
    }
  }, 1000);
}

// ================= 3. LOCALIZED GREETINGS =================
const labels = {
  "hi-IN": {
    idle: "आप यहाँ सुरक्षित हैं",
    sub: "कोई जल्दी नहीं है। आराम से बताइए।",
    listening: "सुनो-सखी सुन रही है...",
    greeting: "नमस्ते, मैं सुनो-सखी हूँ। आप यहाँ बिल्कुल सुरक्षित हैं। कोई जल्दी नहीं है, आराम से बताइए।"
  },
  "gu-IN": {
    idle: "તમે અહીં સુરક્ષિત છો",
    sub: "કોઈ ઉતાવળ નથી. આરામથી કહો.",
    listening: "સુનો-સખી સાંભળી રહી છે...",
    greeting: "નમસ્તે, હું સુનો-સખી છું. તમે અહીં સંપૂર્ણ સુરક્ષિત છો. કોઈ ઉતાવળ નથી, આરામથી કહો."
  },
  "en-IN": {
    idle: "You are safe here",
    sub: "No rush. Take your time and speak freely.",
    listening: "Suno-Sakhi is listening...",
    greeting: "Namaste, I am Suno-Sakhi. You are safe here. No rush, take your time."
  }
};

langBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    langBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentLang = btn.dataset.lang;
    statusHeading.textContent = labels[currentLang].idle;
    statusSub.textContent = labels[currentLang].sub;
    speak(labels[currentLang].greeting, currentLang, 0.92, labels["en-IN"].greeting);
  });
});

// ================= 4. VOICE OUTPUT (SARVAM AI + BROWSER FALLBACK) =================
function pickVoice(lang) {
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const exact = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
  if (exact) return exact;
  const prefix = lang.split("-")[0].toLowerCase();
  const partial = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (partial) return partial;
  return (
    voices.find((v) => v.lang.toLowerCase().includes("en-in")) ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ||
    voices[0]
  );
}

async function speak(text, lang, rate = 0.92, fallbackEnglish = null) {
  lastSpokenText = text;
  lastFallbackEnglish = fallbackEnglish || text;
  repeatSlowBtn.classList.remove("hidden");

  stopAllAudio();

  // Try Sarvam AI TTS first if key is configured on backend
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang })
    });
    const data = await res.json();
    if (!data.fallback && data.audioBase64) {
      currentAudioEl = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
      currentAudioEl.playbackRate = rate;
      currentAudioEl.onplay = () => speakingBar.classList.remove("hidden");
      currentAudioEl.onended = () => speakingBar.classList.add("hidden");
      currentAudioEl.play();
      return;
    }
  } catch {
    // Fall through to browser synthesis
  }

  if (!("speechSynthesis" in window)) return;
  const voices = window.speechSynthesis.getVoices();
  const hasNative = voices.some((v) =>
    v.lang.toLowerCase().startsWith(lang.split("-")[0].toLowerCase())
  );

  const textToSpeak = !hasNative && fallbackEnglish ? fallbackEnglish : text;
  const u = new SpeechSynthesisUtterance(textToSpeak);
  const chosenVoice = pickVoice(hasNative ? lang : "en-IN");
  if (chosenVoice) {
    u.voice = chosenVoice;
    u.lang = chosenVoice.lang;
  } else {
    u.lang = "en-US";
  }
  u.rate = rate;
  u.onstart = () => speakingBar.classList.remove("hidden");
  u.onend = () => speakingBar.classList.add("hidden");
  u.onerror = () => speakingBar.classList.add("hidden");
  window.speechSynthesis.speak(u);
}

function stopAllAudio() {
  if (currentAudioEl) {
    currentAudioEl.pause();
    currentAudioEl = null;
  }
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  speakingBar.classList.add("hidden");
}

window.repeatSlowly = function () {
  if (lastSpokenText) {
    speak(lastSpokenText, currentLang, 0.75, lastFallbackEnglish);
  }
};

repeatSlowBtn.addEventListener("click", window.repeatSlowly);
stopAudioBtn.addEventListener("click", stopAllAudio);

if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

// ================= 5. QUERY BACKEND VERIFIED LEGAL RAG =================
async function askBackend(queryText) {
  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: queryText, lang: currentLang, sessionId })
    });
    const data = await res.json();

    speak(data.spokenText, currentLang, 0.92, data.fallbackEnglish);

    if (!audioOnlyMode) {
      smartBadge.textContent = data.badge;
      smartTitle.textContent = data.title;
      smartBody.textContent = data.body;

      let extraBtn = "";
      if (data.id === "shelter") {
        extraBtn = `<button id="gps-btn" class="action-btn action-primary" onclick="locateNearest()">Find Nearest Centre via GPS</button>`;
      }

      const shareMsg = encodeURIComponent(
        `Note: Helpline ${data.helpline}. Keep this number saved.`
      );

      smartActions.innerHTML = `
        ${extraBtn}
        <a href="tel:${data.helpline}" class="action-btn ${data.id === "sos" || data.id === "kidnapping" ? "action-danger" : "action-primary"}">${data.helplineLabel}</a>
        <a href="https://wa.me/?text=${shareMsg}" target="_blank" rel="noopener" class="action-btn action-secondary">Share Safely (Context-Free)</a>
        <button class="action-btn action-secondary" onclick="repeatSlowly()">🔁 Repeat Slowly</button>
      `;

      smartCard.classList.remove("hidden", "fading");
      startAutoWipeTimer();
    }
  } catch {
    statusSub.textContent = "Server unreachable. Please ensure backend is running.";
  }
}

// GPS Nearest Sakhi Centre Lookup via Backend Haversine API
window.locateNearest = function () {
  const btn = document.getElementById("gps-btn");
  if (!btn) return;
  btn.textContent = "Locating nearest Sakhi Centre...";

  const fetchNearest = async (lat, lng) => {
    try {
      const url = lat != null ? `/api/nearest-centre?lat=${lat}&lng=${lng}` : "/api/nearest-centre";
      const res = await fetch(url);
      const data = await res.json();
      const distText = data.distanceKm != null ? ` (${data.distanceKm} km away)` : "";
      btn.textContent = `${data.centre.name}${distText}`;
    } catch {
      btn.textContent = "Nearest: District Sakhi One Stop Centre (Call 181)";
    }
  };

  if (!navigator.geolocation) {
    fetchNearest(null, null);
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => fetchNearest(pos.coords.latitude, pos.coords.longitude),
    () => fetchNearest(null, null),
    { timeout: 3500 }
  );
};

// Quick Strip Buttons
const stripQueryMap = {
  dv: "husband domestic violence home",
  legal: "free lawyer legal aid",
  shelter: "nearest sakhi shelter centre",
  sos: "bachao emergency police 112"
};

stripBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const q = stripQueryMap[btn.dataset.query] || btn.dataset.query;
    askBackend(q);
  });
});

// ================= 6. VOICE RECOGNITION & WISPR FLOW =================
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    statusSub.textContent = `Heard: "${transcript}"`;
    askBackend(transcript);
  };

  recognition.onerror = (e) => {
    stopMicUI();
    if (e.error === "not-allowed" || e.error === "service-not-allowed") {
      statusSub.textContent = "Microphone blocked. Allow mic in Chrome or dictate via Wispr Flow below.";
    } else if (e.error === "network") {
      statusSub.textContent = "Browser speech service unreachable. Use the Wispr Flow bar below!";
      wisprInput.focus();
    } else if (e.error === "no-speech") {
      statusSub.textContent = "No speech detected. Tap mic and speak gently again.";
    } else {
      statusSub.textContent = `Mic error (${e.error}). Try Wispr Flow below.`;
    }
  };

  recognition.onend = () => stopMicUI();
}

function startMicUI() {
  isListening = true;
  voiceOrb.classList.add("listening");
  statusHeading.textContent = labels[currentLang].listening;
  statusSub.textContent = "Listening via microphone...";
}

function stopMicUI() {
  isListening = false;
  voiceOrb.classList.remove("listening");
  statusHeading.textContent = labels[currentLang].idle;
}

micBtn.addEventListener("click", async () => {
  stopAllAudio();
  if (isListening) {
    if (recognition) recognition.stop();
    stopMicUI();
    return;
  }

  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      statusSub.textContent = "Allow microphone access in Chrome, or use Wispr Flow below.";
      return;
    }
  }

  startMicUI();
  if (recognition) {
    recognition.lang = currentLang;
    try {
      recognition.start();
    } catch {
      stopMicUI();
      statusSub.textContent = "Could not start mic. Use the Wispr Flow box below!";
    }
  } else {
    stopMicUI();
    statusSub.textContent = "Use the Wispr Flow box below to dictate!";
    wisprInput.focus();
  }
});

function handleWispr() {
  const val = wisprInput.value.trim();
  if (!val) return;
  askBackend(val);
  setTimeout(() => {
    wisprInput.value = "";
  }, 1500);
}

wisprSendBtn.addEventListener("click", handleWispr);
wisprInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleWispr();
});

// ================= 7. FULL-SCREEN PANIC SHIELD =================
function toggleDisguise(show) {
  stopAllAudio();
  if (recognition && isListening) recognition.stop();
  stopMicUI();
  wisprInput.value = "";
  wipeSmartCard();
  mainApp.classList.toggle("hidden", show);
  disguiseScreen.classList.toggle("hidden", !show);

  if (show) {
    document.title = "StudyNotes • Calculator";
    history.replaceState(null, "", "#calculator");
    fetch("/api/wipe-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId })
    }).catch(() => {});
  } else {
    document.title = "Suno-Sakhi — Voice-First AI Companion";
    history.replaceState(null, "", window.location.pathname);
  }
}

panicBtn.addEventListener("click", () => toggleDisguise(true));
unhideBtn.addEventListener("click", () => toggleDisguise(false));

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const isHidden = disguiseScreen.classList.contains("hidden");
    toggleDisguise(isHidden);
  }
});

// Calculator Logic
const calcDisplay = document.getElementById("calc-display");
let expr = "";
document.querySelectorAll(".c-btn").forEach((b) => {
  b.addEventListener("click", () => {
    const v = b.dataset.val;
    if (v === "C") {
      expr = "";
      calcDisplay.textContent = "0";
    } else if (v === "=") {
      try {
        expr = String(Function('"use strict";return (' + expr + ")")());
        calcDisplay.textContent = expr;
      } catch {
        calcDisplay.textContent = "Error";
        expr = "";
      }
    } else if (v === "±") {
      if (expr) {
        expr = expr.startsWith("-") ? expr.slice(1) : "-" + expr;
        calcDisplay.textContent = expr;
      }
    } else {
      expr += v;
      calcDisplay.textContent = expr;
    }
  });
});
