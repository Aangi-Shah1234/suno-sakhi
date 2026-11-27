// Suno-Sakhi — Aura Rose & Midnight AI Safety Workstation
// SQLite Verified RAG + Acoustic Decibel Sentinel + Zero-FIR Drafter + Fake Call Escort

const mainApp = document.getElementById("main-app");
const disguiseScreen = document.getElementById("disguise-screen");
const panicBtn = document.getElementById("panic-btn");
const unhideBtn = document.getElementById("unhide-btn");

const ragModeLabel = document.getElementById("rag-mode-label");
const audioOnlyBtn = document.getElementById("audio-only-btn");
const audioOnlyLabel = document.getElementById("audio-only-label");

const voiceOrb = document.getElementById("voice-orb");
const micBtn = document.getElementById("mic-btn");
const statusHeading = document.getElementById("status-heading");
const statusSub = document.getElementById("status-sub");
const speakingBar = document.getElementById("speaking-bar");
const stopAudioBtn = document.getElementById("stop-audio-btn");
const repeatSlowBtn = document.getElementById("repeat-slow-btn");

const dbReadout = document.getElementById("db-readout");
const acousticBadge = document.getElementById("acoustic-badge");
const dbFill = document.getElementById("db-fill");

const wisprInput = document.getElementById("wispr-input");
const wisprSendBtn = document.getElementById("wispr-send-btn");

const smartCard = document.getElementById("smart-card");
const smartBadge = document.getElementById("smart-badge");
const smartTitle = document.getElementById("smart-title");
const smartBody = document.getElementById("smart-body");
const smartActions = document.getElementById("smart-actions");
const clearCardBtn = document.getElementById("clear-card-btn");
const wipeTimerEl = document.getElementById("wipe-timer");

const firPreview = document.getElementById("fir-preview");
const copyFirBtn = document.getElementById("copy-fir-btn");
const downloadFirBtn = document.getElementById("download-fir-btn");

const codewordToggle = document.getElementById("codeword-toggle");
const codewordInput = document.getElementById("codeword-input");

const fakeCallBtn = document.getElementById("fake-call-btn");
const fakeCallModal = document.getElementById("fake-call-modal");
const declineCallBtn = document.getElementById("decline-call-btn");
const answerCallBtn = document.getElementById("answer-call-btn");
const callTimer = document.getElementById("call-timer");

const langBtns = document.querySelectorAll(".lang-btn");
const stripBtns = document.querySelectorAll(".strip-btn");

let currentLang = "hi-IN";
let isListening = false;
let audioOnlyMode = false;
let lastSpokenText = "";
let lastFallbackEnglish = "";
let wipeInterval = null;
let currentAudioEl = null;
let audioCtx = null;
let analyserRAF = null;

const sessionId = "sess_" + Math.random().toString(36).slice(2, 10);

// ================= ONBOARDING BANNER DISMISS =================
const onboardingBanner = document.getElementById("onboarding-banner");
const dismissOnboard = document.getElementById("dismiss-onboard");
if (dismissOnboard && onboardingBanner) {
  // Hide if previously dismissed
  if (localStorage.getItem("ss_onboard_dismissed")) {
    onboardingBanner.style.display = "none";
  }
  dismissOnboard.addEventListener("click", () => {
    onboardingBanner.style.transition = "opacity 0.4s ease";
    onboardingBanner.style.opacity = "0";
    setTimeout(() => { onboardingBanner.style.display = "none"; }, 420);
    localStorage.setItem("ss_onboard_dismissed", "1");
  });
}


// ================= 1. BACKEND STATUS =================
async function checkStatus() {
  try {
    const res = await fetch("/api/status");
    const data = await res.json();
    ragModeLabel.textContent =
      data.mode === "live_ai_rag"
        ? "SQLite RAG • Live AI Active"
        : "SQLite Verified RAG • Zero-Trace";
  } catch {
    ragModeLabel.textContent = "Zero-Trace • Offline Safe";
  }
}
checkStatus();

// ================= 2. AUDIO-ONLY & AUTO-WIPE =================
audioOnlyBtn.addEventListener("click", () => {
  audioOnlyMode = !audioOnlyMode;
  audioOnlyLabel.textContent = audioOnlyMode ? "Audio-Only: On" : "Audio-Only: Off";
  smartCard.classList.toggle("hidden", audioOnlyMode);
});

clearCardBtn.addEventListener("click", wipeCards);

function wipeCards() {
  if (wipeInterval) clearInterval(wipeInterval);
  smartBadge.textContent = "Wiped Safely";
  smartTitle.textContent = "Session Cleared";
  smartBody.textContent = "All temporary guidance and drafts have been cleared from view.";
  firPreview.value = "";
}

function startAutoWipeTimer() {
  if (wipeInterval) clearInterval(wipeInterval);
  let sec = 30;
  wipeTimerEl.textContent = `Auto-wipes in ${sec}s`;
  wipeInterval = setInterval(() => {
    sec--;
    if (sec <= 0) {
      wipeCards();
      clearInterval(wipeInterval);
      wipeTimerEl.textContent = "Wiped";
    } else {
      wipeTimerEl.textContent = `Auto-wipes in ${sec}s`;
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
    // Fall back to browser TTS
  }

  if (!("speechSynthesis" in window)) return;
  const voices = window.speechSynthesis.getVoices();
  const hasNative = voices.some((v) =>
    v.lang.toLowerCase().startsWith(lang.split("-")[0].toLowerCase())
  );
  const textToSpeak = !hasNative && fallbackEnglish ? fallbackEnglish : text;
  const u = new SpeechSynthesisUtterance(textToSpeak);
  const v = pickVoice(hasNative ? lang : "en-IN");
  if (v) {
    u.voice = v;
    u.lang = v.lang;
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
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  speakingBar.classList.add("hidden");
}

window.repeatSlowly = () => {
  if (lastSpokenText) speak(lastSpokenText, currentLang, 0.75, lastFallbackEnglish);
};
repeatSlowBtn.addEventListener("click", window.repeatSlowly);
stopAudioBtn.addEventListener("click", stopAllAudio);

if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

// ================= 5. BACKEND QUERY + ZERO-FIR DRAFTER + CODE-WORD =================
async function askBackend(queryText) {
  const clean = (queryText || "").trim();
  const secretPhrase = (codewordInput.value || "").trim().toLowerCase();

  // Check Secret Code-Word Trigger
  if (codewordToggle.checked && secretPhrase && clean.toLowerCase().includes(secretPhrase)) {
    acousticBadge.textContent = "Silent SOS Armed";
    statusSub.textContent = "Secret code-word detected. Preparing silent 112 & GPS...";
    askBackendDirect("bachao emergency police 112");
    return;
  }

  askBackendDirect(clean);
}

async function askBackendDirect(queryText) {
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
      firPreview.value = data.firDraft || "";

      const shareMsg = encodeURIComponent(`Note: Helpline ${data.helpline}. Keep saved.`);
      smartActions.innerHTML = `
        <button id="gps-btn" class="action-btn btn-gold" onclick="locateNearest()">📍 Nearest Sakhi Centre (GPS)</button>
        <a href="tel:${data.helpline}" class="action-btn ${data.id === "sos" || data.id === "kidnapping" ? "btn-danger" : "btn-rose"}">${data.helplineLabel}</a>
        <a href="https://wa.me/?text=${shareMsg}" target="_blank" rel="noopener" class="action-btn btn-dark-outline">Share Safely (Context-Free)</a>
      `;
      smartCard.classList.remove("hidden");
      startAutoWipeTimer();
    }
  } catch {
    statusSub.textContent = "Server unreachable. Please ensure backend is running.";
  }
}

// Copy & Download Zero-FIR Draft
copyFirBtn.addEventListener("click", () => {
  if (!firPreview.value) return;
  navigator.clipboard.writeText(firPreview.value);
  copyFirBtn.textContent = "Copied ✓";
  setTimeout(() => (copyFirBtn.textContent = "Copy Draft"), 1500);
});

downloadFirBtn.addEventListener("click", () => {
  if (!firPreview.value) return;
  const blob = new Blob([firPreview.value], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "Zero_FIR_Draft.txt";
  a.click();
});

// GPS Nearest Centre
window.locateNearest = function () {
  const btn = document.getElementById("gps-btn");
  if (!btn) return;
  btn.textContent = "Locating nearest Sakhi Centre...";

  const fetchNearest = async (lat, lng) => {
    try {
      const url = lat != null ? `/api/nearest-centre?lat=${lat}&lng=${lng}` : "/api/nearest-centre";
      const res = await fetch(url);
      const data = await res.json();
      const dist = data.distanceKm != null ? ` (${data.distanceKm} km away)` : "";
      btn.textContent = `${data.centre.name}${dist}`;
    } catch {
      btn.textContent = "District Sakhi One Stop Centre (Call 181)";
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

// Topic Buttons
const topicMap = {
  dv: "husband domestic violence home",
  harassment: "someone is harassing me eve teasing",
  posh: "workplace office boss harassment posh",
  false_case: "false case blackmail cyber threat",
  legal: "free lawyer legal aid",
  shelter: "nearest sakhi shelter centre"
};

stripBtns.forEach((btn) => {
  btn.addEventListener("click", () => askBackend(topicMap[btn.dataset.query] || btn.dataset.query));
});

// ================= 6. REAL-TIME ACOUSTIC DECIBEL SENTINEL =================
function startDecibelMonitor(stream) {
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (!isListening) return;
      analyser.getByteFrequencyData(dataArray);
      const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
      const db = Math.min(95, Math.max(22, Math.round(avg * 0.9 + 22)));
      dbReadout.textContent = `Acoustic Sentinel: ${db} dB`;
      dbFill.style.width = `${Math.min(100, db)}%`;

      if (db < 34) {
        acousticBadge.textContent = "Whisper Mode";
      } else if (db > 76) {
        acousticBadge.textContent = "Distress Spike!";
      } else {
        acousticBadge.textContent = "Normal Voice";
      }
      analyserRAF = requestAnimationFrame(tick);
    };
    tick();
  } catch {
    // Ignore if AudioContext unavailable
  }
}

function stopDecibelMonitor() {
  if (analyserRAF) cancelAnimationFrame(analyserRAF);
  if (audioCtx) {
    audioCtx.close().catch(() => {});
    audioCtx = null;
  }
  dbFill.style.width = "10%";
  dbReadout.textContent = "Acoustic Sentinel: Ready";
}

// ================= 7. VOICE RECOGNITION & WISPR FLOW =================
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
    if (e.error === "not-allowed") {
      statusSub.textContent = "Mic blocked. Allow mic in Chrome or use Wispr Flow below.";
    } else if (e.error === "network") {
      statusSub.textContent = "Browser speech unreachable. Dictate via Wispr Flow below!";
      wisprInput.focus();
    } else {
      statusSub.textContent = "No speech detected. Tap mic and speak gently.";
    }
  };

  recognition.onend = () => stopMicUI();
}

function startMicUI() {
  isListening = true;
  voiceOrb.classList.add("listening");
  statusHeading.textContent = labels[currentLang].listening;
}

function stopMicUI() {
  isListening = false;
  voiceOrb.classList.remove("listening");
  statusHeading.textContent = labels[currentLang].idle;
  stopDecibelMonitor();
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
      startMicUI();
      startDecibelMonitor(stream);
    } catch {
      statusSub.textContent = "Allow mic access in Chrome, or use Wispr Flow below.";
      return;
    }
  } else {
    startMicUI();
  }

  if (recognition) {
    recognition.lang = currentLang;
    try {
      recognition.start();
    } catch {
      stopMicUI();
    }
  }
});

function handleWispr() {
  const val = wisprInput.value.trim();
  if (!val) return;
  askBackend(val);
  setTimeout(() => (wisprInput.value = ""), 1500);
}

wisprSendBtn.addEventListener("click", handleWispr);
wisprInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleWispr();
});

// ================= 8. FAKE CALL ESCORT ("MAA CALLING...") =================
let callSeconds = 0;
let callInterval = null;

fakeCallBtn.addEventListener("click", () => {
  stopAllAudio();
  callTimer.textContent = "Mobile • +91 98XXX XXXXX";
  fakeCallModal.classList.remove("hidden");
});

answerCallBtn.addEventListener("click", () => {
  callSeconds = 0;
  if (callInterval) clearInterval(callInterval);
  callInterval = setInterval(() => {
    callSeconds++;
    const m = String(Math.floor(callSeconds / 60)).padStart(2, "0");
    const s = String(callSeconds % 60).padStart(2, "0");
    callTimer.textContent = `Connected • ${m}:${s}`;
  }, 1000);

  const escortLine =
    currentLang === "gu-IN"
      ? "હા બેટા, હું ગેટ પર જ ઉભી છું. તું બિલકુલ ચિંતા ન કર, બે મિનિટમાં ઘરે પહોંચી જા."
      : currentLang === "hi-IN"
      ? "हाँ बेटा, मैं गेट पर ही खड़ी हूँ। तुम बिल्कुल चिंता मत करो, मैं तुम्हारी लोकेशन देख रही हूँ, दो मिनट में आ जाओ।"
      : "Yes beta, I am waiting right at the gate. Do not worry, I am watching your live location, reach in two minutes.";

  speak(
    escortLine,
    currentLang,
    0.95,
    "Yes beta, I am waiting right at the gate. Do not worry, I am watching your live location, reach in two minutes."
  );
});

declineCallBtn.addEventListener("click", () => {
  if (callInterval) clearInterval(callInterval);
  stopAllAudio();
  fakeCallModal.classList.add("hidden");
});

// ================= 9. PANIC SHIELD (DISGUISE MODE) =================
function toggleDisguise(show) {
  stopAllAudio();
  if (recognition && isListening) recognition.stop();
  stopMicUI();
  fakeCallModal.classList.add("hidden");
  wisprInput.value = "";
  wipeCards();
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
    document.title = "Suno-Sakhi — Voice-First AI Safety Workstation";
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
