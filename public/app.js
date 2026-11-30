// Suno-Sakhi — Lotus Premium AI Safety Workstation
// SQLite Verified RAG + Acoustic Decibel Sentinel + Zero-FIR Drafter + Fake Call Escort

const mainApp = document.getElementById("main-app");
const panicBtn = document.getElementById("panic-btn");

const ragModeLabel = document.getElementById("rag-mode-label");
const audioOnlyBtn = document.getElementById("audio-only-btn");
const audioOnlyLabel = document.getElementById("audio-only-label");

const voiceOrb = document.getElementById("voice-orb");
const micBtn = document.getElementById("mic-btn");
const miniWave = document.getElementById("mini-wave");
const statusHeading = document.getElementById("status-heading");
const statusSub = document.getElementById("status-sub");
const speakingBar = document.getElementById("speaking-bar");
const stopAudioBtn = document.getElementById("stop-audio-btn");
const repeatSlowBtn = document.getElementById("repeat-slow-btn");

const dbReadout = document.getElementById("db-readout");
const acousticBadge = document.getElementById("acoustic-badge");
const dbFill = document.getElementById("db-fill");
const dbPillText = document.getElementById("db-pill-text");

const wisprInput = document.getElementById("wispr-input");
const wisprSendBtn = document.getElementById("wispr-send-btn");

const smartCard = document.getElementById("smart-card");
const smartBadge = document.getElementById("smart-badge");
const smartTitle = document.getElementById("smart-title");
const smartBody = document.getElementById("smart-body");
const smartLawPoints = document.getElementById("smart-law-points");
const smartActions = document.getElementById("smart-actions");
const clearCardBtn = document.getElementById("clear-card-btn");
const wipeTimerEl = document.getElementById("wipe-timer");

const firPreview = document.getElementById("fir-preview");
const copyFirBtn = document.getElementById("copy-fir-btn");
const downloadFirBtn = document.getElementById("download-fir-btn");

const codewordBox = document.getElementById("codeword-box");
const codewordHint = document.getElementById("codeword-hint");
const codewordToggle = document.getElementById("codeword-toggle");
const codewordInput = document.getElementById("codeword-input");
const firCardBox = document.getElementById("fir-card-box");

const fakeCallBtn = document.getElementById("fake-call-btn");
const fakeCallModal = document.getElementById("fake-call-modal");
const fakeCallCaption = document.getElementById("fake-call-caption");
const declineCallBtn = document.getElementById("decline-call-btn");
const answerCallBtn = document.getElementById("answer-call-btn");
const callTimer = document.getElementById("call-timer");

const langBtns = document.querySelectorAll(".lang-btn");
const stripBtns = document.querySelectorAll(".strip-btn");

let currentLang = typeof window.getAppLang === "function" ? window.getAppLang() : "en-IN";
let isListening = false;
let audioOnlyMode = false;
let whisperMode = false;
let lastSpokenText = "";
let lastFallbackEnglish = "";
let wipeInterval = null;
let currentAudioEl = null;
let audioCtx = null;
let analyserRAF = null;
let activeMediaStream = null;
let isGeminiConfigured = false;
let fallbackRecorder = null;
let fallbackRecorderTimeout = null;

const sessionId = "sess_" + Math.random().toString(36).slice(2, 10);

// ================= 1. BACKEND STATUS =================
async function checkStatus() {
  try {
    const res = await fetch("/api/status");
    const data = await res.json();
    isGeminiConfigured = Boolean(data.geminiConfigured);
    if (ragModeLabel) {
      ragModeLabel.textContent =
        data.mode === "live_ai_rag"
          ? (typeof window.t === "function" ? window.t("app_rag_live") : "Verified Legal DB")
          : (typeof window.t === "function" ? window.t("app_rag_verified") : "Verified Legal DB");
    }
  } catch {
    if (ragModeLabel) ragModeLabel.textContent = "Verified Legal DB";
  }
}
checkStatus();

// ================= 2. AUDIO-ONLY & AUTO-WIPE =================
audioOnlyBtn.addEventListener("click", () => {
  audioOnlyMode = !audioOnlyMode;
  audioOnlyLabel.textContent =
    typeof window.t === "function"
      ? window.t(audioOnlyMode ? "app_audio_on" : "app_audio_off")
      : audioOnlyMode ? "Audio-Only: On" : "Audio-Only: Off";
  smartCard.classList.toggle("hidden", audioOnlyMode);
});

clearCardBtn.addEventListener("click", wipeCards);

function tr(key, fallback, vars = null) {
  let text = typeof window.t === "function" ? window.t(key) : fallback;
  if (!text || text === key) text = fallback;
  if (vars) {
    Object.entries(vars).forEach(([k, v]) => {
      text = text.replace(`{${k}}`, String(v));
    });
  }
  return text;
}

function wipeCards() {
  hasActiveGuidance = false;
  if (wipeInterval) clearInterval(wipeInterval);
  smartBadge.textContent = tr("app_wiped_safely", "Wiped Safely");
  smartTitle.textContent = "Session Cleared";
  smartBody.textContent = "All temporary guidance and drafts have been cleared from view.";
  if (smartLawPoints) {
    smartLawPoints.innerHTML = "";
    smartLawPoints.classList.add("hidden");
  }
  firPreview.value = "";
  lastSpokenText = "";
  lastFallbackEnglish = "";
  if (repeatSlowBtn) repeatSlowBtn.classList.add("hidden");
  const quickFirEl = document.getElementById("quick-fir-input");
  if (quickFirEl) quickFirEl.value = "";
  if (statusSub) {
    statusSub.textContent =
      typeof window.t === "function"
        ? window.t("app_orb_sub")
        : "No rush. Speak comfortably in English, Hindi, or Gujarati.";
  }
  if (codewordBox) codewordBox.classList.remove("armed");
  if (smartCard) smartCard.classList.remove("sos-armed");
  if (codewordHint && typeof window.t === "function") {
    codewordHint.textContent = window.t("app_codeword_hint");
  }
}

const traceTimerBig = document.getElementById("trace-timer-big");
let hasActiveGuidance = false;

function isSpeakingNow() {
  const audioPlaying = Boolean(currentAudioEl && !currentAudioEl.paused && !currentAudioEl.ended);
  const synthSpeaking = Boolean("speechSynthesis" in window && window.speechSynthesis.speaking);
  return audioPlaying || synthSpeaking;
}

function formatWipeClock(sec) {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function startAutoWipeTimer() {
  if (wipeInterval) clearInterval(wipeInterval);
  hasActiveGuidance = true;
  let sec = 60;
  wipeTimerEl.textContent = tr("app_wipes_in", `Auto-wipes in ${sec}s`, { s: sec });
  if (traceTimerBig) traceTimerBig.textContent = formatWipeClock(sec);
  wipeInterval = setInterval(() => {
    if (isSpeakingNow()) {
      wipeTimerEl.textContent = tr("app_speaking_sec", `Speaking… (${sec}s)`, { s: sec });
      return;
    }
    sec--;
    if (sec <= 0) {
      hasActiveGuidance = false;
      wipeCards();
      clearInterval(wipeInterval);
      wipeTimerEl.textContent = tr("app_wiped", "Wiped");
      if (traceTimerBig) traceTimerBig.textContent = "0:00";
    } else {
      wipeTimerEl.textContent = tr("app_wipes_in", `Auto-wipes in ${sec}s`, { s: sec });
      if (traceTimerBig) traceTimerBig.textContent = formatWipeClock(sec);
    }
  }, 1000);
}

// ================= 3. LOCALIZED GREETINGS & WELCOME ON SWITCH =================
const labels = {
  "hi-IN": {
    idle: "आप यहाँ सुरक्षित हैं",
    sub: "कोई जल्दी नहीं है। आराम से बताइए।",
    listening: "सुनो-सखी सुन रही है — बोलिए...",
    greeting: "सुनो-सखी में आपका स्वागत है। आप कुछ भी पूछ सकती हैं।"
  },
  "gu-IN": {
    idle: "તમે અહીં સુરક્ષિત છો",
    sub: "કોઈ ઉતાવળ નથી. ગુજરાતી, હિન્દી કે અંગ્રેજીમાં આરામથી કહો.",
    listening: "સુનો-સખી સાંભળી રહી છે — બોલો...",
    greeting: "સુનો-સખીમાં તમારું સ્વાગત છે. તમે કંઈ પણ પૂછી શકો છો."
  },
  "en-IN": {
    idle: "You are safe here",
    sub: "No rush. Speak comfortably in English, Hindi, or Gujarati.",
    listening: "Suno-Sakhi is listening — speak now...",
    greeting: "Welcome to Suno-Sakhi. You can ask anything."
  }
};

window.addEventListener("ss-lang-changed", (e) => {
  currentLang = e.detail.lang;
  langBtns.forEach((b) => b.classList.toggle("active", b.dataset.lang === currentLang));
  checkStatus();
  if (!e.detail.silent && labels[currentLang]) {
    statusHeading.textContent = labels[currentLang].idle;
    statusSub.textContent = labels[currentLang].greeting;
    speak(labels[currentLang].greeting, currentLang, 0.94, labels["en-IN"].greeting);
  }
});

// ================= 4. VOICE OUTPUT (FEMALE ONLY: SARVAM / GEMINI AOEDE / FEMALE BROWSER) =================
function pickVoice(lang) {
  if (typeof window.pickFemaleVoice === "function") {
    return window.pickFemaleVoice(lang).voice;
  }
  const voices = window.speechSynthesis.getVoices();
  return voices[0] || null;
}

async function speakBrowserTTS(text, lang, rate, fallbackEnglish, onSpeakStart = null) {
  if (!("speechSynthesis" in window)) {
    if (typeof onSpeakStart === "function") onSpeakStart();
    return;
  }
  try {
    window.speechSynthesis.resume();
  } catch {}
  if (typeof window.waitForSpeechVoices === "function") {
    await window.waitForSpeechVoices(350);
  }

  const nativeCheck =
    typeof window.pickFemaleVoice === "function"
      ? window.pickFemaleVoice(lang, false)
      : { voice: pickVoice(lang), matchesTargetLang: true };

  const useNativeText = Boolean(nativeCheck.matchesTargetLang && nativeCheck.voice);
  const textToSpeak = !useNativeText && fallbackEnglish ? fallbackEnglish : text;
  const femalePick =
    useNativeText
      ? nativeCheck.voice
      : typeof window.pickFemaleVoice === "function"
      ? window.pickFemaleVoice("en-IN", true).voice
      : pickVoice("en-IN");

  const u = new SpeechSynthesisUtterance(textToSpeak);
  window.__ssUtterance = u; // Prevent Chrome GC mid-speech
  if (femalePick) {
    u.voice = femalePick;
    u.lang = femalePick.lang;
  } else {
    u.lang = useNativeText ? lang : "en-IN";
  }
  u.rate = rate;
  u.pitch = 1.06;
  u.onstart = () => {
    speakingBar.classList.remove("hidden");
    if (typeof onSpeakStart === "function") onSpeakStart();
  };
  u.onend = () => {
    speakingBar.classList.add("hidden");
    if (hasActiveGuidance) startAutoWipeTimer();
  };
  u.onerror = () => {
    speakingBar.classList.add("hidden");
    if (typeof onSpeakStart === "function") onSpeakStart();
  };
  window.speechSynthesis.speak(u);
}

let ttsSeq = 0;
let ttsAbortController = null;

async function speak(text, lang, rate = null, fallbackEnglish = null, onSpeakStart = null) {
  const effectiveRate = rate ?? (whisperMode ? 0.78 : 0.92);
  lastSpokenText = text;
  lastFallbackEnglish = fallbackEnglish || text;
  repeatSlowBtn.classList.remove("hidden");
  stopAllAudio();

  const seq = ++ttsSeq;
  ttsAbortController = new AbortController();
  const ttsTimeoutMs = lang === "gu-IN" ? 8500 : 4500;
  const tid = setTimeout(() => {
    if (ttsAbortController) ttsAbortController.abort();
  }, ttsTimeoutMs);

  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ttsAbortController.signal,
      body: JSON.stringify({ text, lang })
    });
    clearTimeout(tid);
    if (seq !== ttsSeq) return;
    if (res.ok) {
      const data = await res.json();
      if (seq !== ttsSeq) return;
      if (!data.fallback && data.audioBase64) {
        const mime = data.mimeType || "audio/wav";
        currentAudioEl = new Audio(`data:${mime};base64,${data.audioBase64}`);
        currentAudioEl.playbackRate = effectiveRate;
        currentAudioEl.onplay = () => {
          if (seq === ttsSeq) {
            speakingBar.classList.remove("hidden");
            if (typeof onSpeakStart === "function") onSpeakStart();
          }
        };
        currentAudioEl.onended = () => {
          speakingBar.classList.add("hidden");
          if (hasActiveGuidance) startAutoWipeTimer();
        };
        currentAudioEl.onerror = () => {
          speakingBar.classList.add("hidden");
          if (seq === ttsSeq) speakBrowserTTS(text, lang, effectiveRate, fallbackEnglish, onSpeakStart);
        };
        await currentAudioEl.play();
        return;
      }
    }
  } catch (err) {
    clearTimeout(tid);
    if (seq !== ttsSeq || (err && err.name === "AbortError" && seq !== ttsSeq)) return;
  }

  if (seq !== ttsSeq) return;
  speakBrowserTTS(text, lang, effectiveRate, fallbackEnglish, onSpeakStart);
}

function stopAllAudio() {
  ttsSeq += 1;
  if (ttsAbortController) {
    try { ttsAbortController.abort(); } catch {}
    ttsAbortController = null;
  }
  if (currentAudioEl) {
    currentAudioEl.onplay = null;
    currentAudioEl.onended = null;
    currentAudioEl.onerror = null;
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
function matchesSecretCodeword(spoken, phrase) {
  if (!phrase || !spoken) return false;
  const s = spoken.normalize("NFC").toLowerCase();
  const p = phrase.normalize("NFC").toLowerCase().trim();
  const esc = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hasWord = (w) => new RegExp(`(?:^|[\\s,.;!?])${esc(w)}(?:$|[\\s,.;!?])`, "i").test(s);
  if (hasWord(p)) return true;
  const phraseWords = p.split(/\s+/).filter((w) => w.length >= 2);
  return phraseWords.length > 0 && phraseWords.every((w) => hasWord(w));
}

function triggerCodewordVisuals(secretPhrase) {
  acousticBadge.textContent = "SOS ARMED (112)";
  if (codewordBox) {
    codewordBox.classList.remove("hidden");
    codewordBox.classList.add("armed");
  }
  if (codewordHint) codewordHint.textContent = `Code-word "${secretPhrase}" triggered — 112 & GPS armed!`;
  if (smartCard) smartCard.classList.add("sos-armed");
  statusSub.textContent = `Secret code-word "${secretPhrase}" detected! Arming 112 & nearest Sakhi GPS...`;
}

function applyAskResponse(data, isCodeword = false) {
  let revealed = false;
  let revealTimer = null;

  const revealUI = () => {
    if (revealed) return;
    revealed = true;
    if (revealTimer) {
      clearTimeout(revealTimer);
      revealTimer = null;
    }

    statusSub.textContent = data.spokenText;

    if (!audioOnlyMode) {
      smartBadge.textContent = data.badge;
      smartTitle.textContent = data.title;
      smartBody.textContent = data.body;
      if (smartLawPoints) {
        smartLawPoints.innerHTML = "";
        const pts = Array.isArray(data.lawPoints) ? data.lawPoints.slice(0, 3) : [];
        if (pts.length) {
          pts.forEach((p) => {
            const li = document.createElement("li");
            li.textContent = p;
            smartLawPoints.appendChild(li);
          });
          smartLawPoints.classList.remove("hidden");
        } else {
          smartLawPoints.classList.add("hidden");
        }
      }
      firPreview.value = data.firDraft || "";

      if (data.action === "fir_draft") {
        if (typeof window.switchAppStage === "function") window.switchAppStage("fir");
        if (firCardBox) {
          firCardBox.classList.add("pulse-highlight");
          setTimeout(() => firCardBox.classList.remove("pulse-highlight"), 3500);
        }
      }

      const shareMsg = encodeURIComponent(`Note: Helpline ${data.helpline || "181"}. Keep saved.`);
      const gpsLabel = typeof window.t === "function" ? window.t("app_btn_gps") : "Nearest Sakhi Centre (GPS)";
      smartActions.innerHTML = "";

      const gpsBtnEl = document.createElement("button");
      gpsBtnEl.id = "gps-btn";
      gpsBtnEl.type = "button";
      gpsBtnEl.className = "action-btn btn-gold";
      gpsBtnEl.textContent = gpsLabel;
      gpsBtnEl.addEventListener("click", window.locateNearest);

      const callEl = document.createElement("a");
      callEl.href = `tel:${encodeURIComponent(data.helpline || "181")}`;
      callEl.className = `action-btn ${
        data.id === "sos" || data.id === "kidnapping" || data.action === "crisis_override" || isCodeword
          ? "btn-danger"
          : "btn-rose"
      }`;
      callEl.textContent = isCodeword
        ? tr("app_call_112", "Call 112 Police Emergency Now")
        : currentLang === "en-IN" && data.helplineLabel
        ? data.helplineLabel
        : tr("app_call_helpline", `Call ${data.helpline || "181"} Helpline`, { n: data.helpline || "181" });

      const waEl = document.createElement("a");
      waEl.href = `https://wa.me/?text=${shareMsg}`;
      waEl.target = "_blank";
      waEl.rel = "noopener";
      waEl.className = "action-btn btn-dark-outline";
      waEl.textContent = tr("app_share_safely", "Share Safely (Context-Free)");

      smartActions.append(gpsBtnEl, callEl, waEl);
      smartCard.classList.remove("hidden");
      startAutoWipeTimer();
    }
  };

  if (!audioOnlyMode && data.action === "fir_draft") {
    if (firPreview) firPreview.value = data.firDraft || "";
    if (typeof window.switchAppStage === "function") window.switchAppStage("fir");
    if (firCardBox) {
      firCardBox.classList.add("pulse-highlight");
      setTimeout(() => firCardBox.classList.remove("pulse-highlight"), 3500);
    }
  }

  statusSub.textContent = tr("app_preparing_voice", "Preparing voice & legal guidance...");
  const revealTimeoutMs = currentLang === "gu-IN" ? 9000 : 5500;
  revealTimer = setTimeout(revealUI, revealTimeoutMs);
  speak(data.spokenText, currentLang, 0.92, data.fallbackEnglish, revealUI);
}

async function askBackend(queryText) {
  const clean = (queryText || "").trim();
  const secretPhrase = (codewordInput.value || "").trim().toLowerCase();

  // Check Secret Code-Word Trigger (e.g. "order pizza" / "order a pizza")
  if (codewordToggle.checked && matchesSecretCodeword(clean, secretPhrase)) {
    triggerCodewordVisuals(secretPhrase);
    await askBackendDirect(clean, true);
    if (typeof window.locateNearest === "function") window.locateNearest();
    return;
  }

  if (codewordBox) codewordBox.classList.remove("armed");
  if (smartCard) smartCard.classList.remove("sos-armed");
  await askBackendDirect(clean, false);
}

let activeAskController = null;
let askSeq = 0;

async function askBackendDirect(queryText, isCodeword = false) {
  if (activeAskController) activeAskController.abort();
  const controller = new AbortController();
  activeAskController = controller;
  const seq = ++askSeq;
  const tid = setTimeout(() => controller.abort(), 9500);

  statusSub.textContent = tr("app_checking", "Checking verified Indian law guidance...");
  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ query: queryText, lang: currentLang, sessionId, isCodeword })
    });
    clearTimeout(tid);
    const data = await res.json();
    if (seq !== askSeq) return;
    if (!res.ok) {
      statusSub.textContent = data.message || "Request temporarily busy — call 181 or 112 if urgent.";
      return;
    }
    applyAskResponse(data, isCodeword);
  } catch (err) {
    clearTimeout(tid);
    if (seq !== askSeq) return;
    if (err && err.name === "AbortError") {
      statusSub.textContent = "Response timed out — tap Send again or call 181 for immediate help.";
      return;
    }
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
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Zero_FIR_Draft.txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  dowry: "dowry demand harassment",
  stridhan: "stridhan gold jewellery",
  maintenance: "monthly maintenance support",
  nri_abuse: "nri husband abroad passport",
  acid_attack: "acid attack emergency",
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
      if (dbPillText) dbPillText.textContent = `${db} dB`;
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
  if (analyserRAF) {
    cancelAnimationFrame(analyserRAF);
    analyserRAF = null;
  }
  if (audioCtx) {
    audioCtx.close().catch(() => {});
    audioCtx = null;
  }
  if (activeMediaStream) {
    activeMediaStream.getTracks().forEach((t) => t.stop());
    activeMediaStream = null;
  }
  dbFill.style.width = "10%";
  if (dbPillText) dbPillText.textContent = "dB";
  dbReadout.textContent =
    typeof window.t === "function" ? window.t("app_sentinel_ready") : "Acoustic Sentinel: Ready";
  if (acousticBadge) {
    acousticBadge.textContent = whisperMode
      ? "Whisper Mode"
      : typeof window.t === "function"
      ? window.t("app_acoustic_normal")
      : "Normal Mode";
  }
}

// ================= 7. VOICE RECOGNITION & WISPR FLOW =================
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let gotSpeechResult = false;
let latestSpeechTranscript = "";
let silenceSubmitTimer = null;

function finalizeSpeechCapture() {
  if (silenceSubmitTimer) {
    clearTimeout(silenceSubmitTimer);
    silenceSubmitTimer = null;
  }
  const textToSend = latestSpeechTranscript.trim();
  if (!textToSend || gotSpeechResult) return;
  gotSpeechResult = true;
  latestSpeechTranscript = "";
  if (recognition) {
    try { recognition.stop(); } catch {}
  }
  stopMicUI();
  askBackend(textToSend);
}

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onresult = (e) => {
    let finalPart = "";
    let interimPart = "";
    for (let i = 0; i < e.results.length; i++) {
      const chunk = e.results[i][0].transcript;
      if (e.results[i].isFinal) {
        finalPart += chunk + " ";
      } else {
        interimPart += chunk;
      }
    }
    const fullTranscript = (finalPart + interimPart).trim();
    if (!fullTranscript) return;

    latestSpeechTranscript = fullTranscript;
    statusSub.textContent = `Hearing: "${fullTranscript}"`;
    if (silenceSubmitTimer) clearTimeout(silenceSubmitTimer);
    silenceSubmitTimer = setTimeout(finalizeSpeechCapture, 1800);
  };

  recognition.onerror = (e) => {
    if (silenceSubmitTimer) {
      clearTimeout(silenceSubmitTimer);
      silenceSubmitTimer = null;
    }
    stopMicUI();
    if (gotSpeechResult || e.error === "aborted") return;
    if (latestSpeechTranscript.trim()) {
      finalizeSpeechCapture();
      return;
    }
    if (e.error === "not-allowed" || e.error === "service-not-allowed") {
      statusSub.textContent = "Mic permission blocked — allow microphone access in browser or type/dictate via Wispr Flow below.";
    } else if (e.error === "network") {
      if (isGeminiConfigured) {
        startAudioFallbackRecording();
      } else {
        statusSub.textContent = "Browser speech unreachable & Gemini key not set — use Wispr Flow below.";
        wisprInput.focus();
      }
    } else if (e.error === "audio-capture") {
      statusSub.textContent = "No microphone detected on this device. Use Wispr Flow below.";
      wisprInput.focus();
    } else {
      statusSub.textContent = "Didn't catch speech — tap the Lotus mic and speak clearly, or use Wispr Flow below.";
    }
  };

  recognition.onend = () => {
    if (silenceSubmitTimer) {
      clearTimeout(silenceSubmitTimer);
      silenceSubmitTimer = null;
    }
    if (!gotSpeechResult && latestSpeechTranscript.trim()) {
      finalizeSpeechCapture();
      return;
    }
    if (isListening) {
      stopMicUI();
      if (!gotSpeechResult) {
        statusSub.textContent = "Tap the Lotus mic and speak clearly, or type/dictate via Wispr Flow below.";
      }
    }
  };
}

let isStartingFallbackRecorder = false;

// Multimodal Audio Backup when browser SpeechRecognition is blocked
async function startAudioFallbackRecording() {
  if (isStartingFallbackRecorder || fallbackRecorder) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
    statusSub.textContent = "Microphone unavailable — type or dictate via Wispr Flow below.";
    wisprInput.focus();
    return;
  }
  isStartingFallbackRecorder = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    isStartingFallbackRecorder = false;
    activeMediaStream = stream;
    const chunks = [];
    const recorder = new MediaRecorder(stream);
    fallbackRecorder = recorder;
    startMicUI();
    startDecibelMonitor(stream);
    statusSub.textContent = "Listening via Audio Backup (up to 5s, tap Lotus again to send)...";

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = async () => {
      clearTimeout(fallbackRecorderTimeout);
      fallbackRecorder = null;
      stopMicUI();
      const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
      if (blob.size < 800) {
        statusSub.textContent = "Audio too short — tap Lotus and speak clearly, or use Wispr Flow.";
        return;
      }
      statusSub.textContent = "Understanding your voice...";
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = String(reader.result || "").split(",")[1] || "";
        if (activeAskController) activeAskController.abort();
        const controller = new AbortController();
        activeAskController = controller;
        const seq = ++askSeq;
        const tid = setTimeout(() => controller.abort(), 14000);
        try {
          const secretPhrase =
            codewordToggle.checked ? (codewordInput.value || "").trim().toLowerCase() : "";
          const res = await fetch("/api/voice-ask", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: blob.type || "audio/webm",
              lang: currentLang,
              sessionId,
              secretPhrase
            })
          });
          clearTimeout(tid);
          if (seq !== askSeq) return;
          const data = await res.json();
          if (!res.ok) {
            statusSub.textContent = data.error === "key_not_set"
              ? "Server audio transcription needs Gemini key — use Wispr Flow below."
              : (data.message || "Voice request failed — use Wispr Flow below.");
            return;
          }
          if (data.noSpeech || !data.transcript) {
            statusSub.textContent = "Didn't catch words — try again or use Wispr Flow below.";
            return;
          }
          if (data.isCodeword) {
            triggerCodewordVisuals(secretPhrase);
            if (typeof window.locateNearest === "function") window.locateNearest();
          }
          applyAskResponse(data, Boolean(data.isCodeword));
        } catch (err) {
          clearTimeout(tid);
          if (seq !== askSeq || (err && err.name === "AbortError")) return;
          statusSub.textContent = "Voice request timed out — try speaking clearly or use Wispr Flow below.";
        }
      };
      reader.readAsDataURL(blob);
    };

    recorder.start();
    fallbackRecorderTimeout = setTimeout(() => {
      if (fallbackRecorder && fallbackRecorder.state === "recording") {
        fallbackRecorder.stop();
      }
    }, 5500);
  } catch {
    isStartingFallbackRecorder = false;
    stopMicUI();
    statusSub.textContent = "Mic permission blocked — allow microphone access or use Wispr Flow below.";
  }
}

function startMicUI() {
  isListening = true;
  voiceOrb.classList.add("listening");
  if (miniWave) miniWave.classList.add("active");
  statusHeading.textContent = labels[currentLang].listening;
  statusSub.textContent = "Listening — speak now (say 'Write an FIR' or 'Order pizza')...";
}

function stopMicUI() {
  isListening = false;
  voiceOrb.classList.remove("listening");
  if (miniWave) miniWave.classList.remove("active");
  statusHeading.textContent = labels[currentLang].idle;
  stopDecibelMonitor();
}

micBtn.addEventListener("click", () => {
  stopAllAudio();
  if (fallbackRecorder && fallbackRecorder.state === "recording") {
    fallbackRecorder.stop();
    return;
  }
  if (isListening) {
    if (latestSpeechTranscript.trim()) {
      finalizeSpeechCapture();
      return;
    }
    if (recognition) {
      try { recognition.stop(); } catch {}
    }
    stopMicUI();
    return;
  }

  if (!recognition) {
    if (isGeminiConfigured) {
      startAudioFallbackRecording();
    } else {
      statusSub.textContent = "Speech recognition unavailable & Gemini key not set — use Wispr Flow below.";
      wisprInput.focus();
    }
    return;
  }

  gotSpeechResult = false;
  latestSpeechTranscript = "";
  if (silenceSubmitTimer) {
    clearTimeout(silenceSubmitTimer);
    silenceSubmitTimer = null;
  }
  recognition.lang = currentLang;

  // Avoid concurrent getUserMedia calls while SpeechRecognition holds mic access
  try {
    recognition.start();
    startMicUI();
  } catch {
    stopMicUI();
    statusSub.textContent = "Could not start microphone — check mic permissions or use Wispr Flow below.";
    return;
  }
});

function handleWispr() {
  const val = wisprInput.value.trim();
  if (!val) return;
  wisprInput.value = "";
  askBackend(val);
}

wisprSendBtn.addEventListener("click", handleWispr);
wisprInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleWispr();
});

// ================= 8. FAKE CALL ESCORT ("MAA CALLING...") =================
let callSeconds = 0;
let callInterval = null;
const preloadedCallAudio = {};

function getEscortLine(lang) {
  if (lang === "gu-IN") {
    return "હા બેટા, હું ગેટ પર જ ઉભી છું. તું બિલકુલ ચિંતા ન કર, બે મિનિટમાં ઘરે પહોંચી જા.";
  }
  if (lang === "hi-IN") {
    return "हाँ बेटा, मैं गेट पर ही खड़ी हूँ। तुम बिल्कुल चिंता मत करो, मैं तुम्हारी लोकेशन देख रही हूँ, दो मिनट में आ जाओ।";
  }
  return "Yes beta, I am waiting right at the gate. Do not worry, I am watching your live location, reach in two minutes.";
}

async function preloadFakeCallTts(lang) {
  if (preloadedCallAudio[lang]) return;
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: getEscortLine(lang), lang })
    });
    const data = await res.json();
    if (!data.fallback && data.audioBase64) {
      preloadedCallAudio[lang] = {
        b64: data.audioBase64,
        mime: data.mimeType || "audio/wav"
      };
    }
  } catch {
    // Browser speechSynthesis fallback remains ready
  }
}

fakeCallBtn.addEventListener("click", () => {
  stopAllAudio();
  callTimer.textContent = "Mobile • +91 98XXX XXXXX";
  if (fakeCallCaption) {
    fakeCallCaption.textContent = "";
    fakeCallCaption.classList.add("hidden");
  }
  fakeCallModal.classList.remove("hidden");
  preloadFakeCallTts(currentLang);
});

answerCallBtn.addEventListener("click", async () => {
  callSeconds = 0;
  if (callInterval) clearInterval(callInterval);
  callTimer.textContent = "Connected • 00:00";
  callInterval = setInterval(() => {
    callSeconds++;
    const m = String(Math.floor(callSeconds / 60)).padStart(2, "0");
    const s = String(callSeconds % 60).padStart(2, "0");
    callTimer.textContent = `Connected • ${m}:${s}`;
  }, 1000);

  const escortLine = getEscortLine(currentLang);
  const englishFallback = "Yes beta, I am waiting right at the gate. Do not worry, I am watching your live location, reach in two minutes.";
  if (fakeCallCaption) {
    fakeCallCaption.textContent = `Maa: "${escortLine}"`;
    fakeCallCaption.classList.remove("hidden");
  }

  stopAllAudio();
  lastSpokenText = escortLine;
  lastFallbackEnglish = englishFallback;
  const cachedCall = preloadedCallAudio[currentLang];
  if (cachedCall && cachedCall.b64) {
    try {
      currentAudioEl = new Audio(`data:${cachedCall.mime};base64,${cachedCall.b64}`);
      currentAudioEl.playbackRate = 0.95;
      currentAudioEl.onplay = () => speakingBar.classList.remove("hidden");
      currentAudioEl.onended = () => speakingBar.classList.add("hidden");
      await currentAudioEl.play();
      return;
    } catch {
      // Fall back below if audio playback fails
    }
  }

  // Speak immediately with browser TTS so there is zero silent delay, while also warming/using speak()
  speakBrowserTTS(escortLine, currentLang, 0.95, englishFallback);
  preloadFakeCallTts(currentLang);
});

declineCallBtn.addEventListener("click", () => {
  if (callInterval) clearInterval(callInterval);
  stopAllAudio();
  if (fakeCallCaption) fakeCallCaption.classList.add("hidden");
  fakeCallModal.classList.add("hidden");
});

// ================= 9. INTERACTIVE 2-COLUMN STAGE SWITCHER (/app) =================
const stageTabs = document.querySelectorAll(".fx-side-nav .fx-tab");
const stageViews = document.querySelectorAll(".stage-view");
const whisperBanner = document.getElementById("whisper-banner");
const segNormal = document.getElementById("seg-normal");
const segWhisper = document.getElementById("seg-whisper");

function applyWhisperState(enabled) {
  whisperMode = enabled;
  if (segNormal && segWhisper) {
    segNormal.classList.toggle("on", !enabled);
    segWhisper.classList.toggle("on", enabled);
  }
  if (enabled) {
    acousticBadge.textContent = "Whisper Mode";
    statusSub.textContent = "Whisper Mode active — speak softly near the mic or type quietly via Wispr Flow.";
    if (wisprInput) wisprInput.placeholder = "Whisper or type quietly via Wispr Flow...";
  } else {
    acousticBadge.textContent = typeof window.t === "function" ? window.t("app_acoustic_normal") : "Normal Mode";
    statusSub.textContent = typeof window.t === "function" ? window.t("app_orb_sub") : "No rush. Speak comfortably in English, Hindi, or Gujarati.";
    if (wisprInput) wisprInput.placeholder = typeof window.t === "function" ? window.t("app_wispr_ph") : "Type or dictate safely via Wispr Flow...";
  }
}

window.switchAppStage = function (stageKey) {
  stageTabs.forEach((t) => t.setAttribute("aria-selected", t.dataset.stage === stageKey ? "true" : "false"));
  // Voice & Whisper share #view-voice live workspace
  const targetViewId = stageKey === "whisper" ? "view-voice" : `view-${stageKey}`;
  stageViews.forEach((v) => v.classList.toggle("active", v.id === targetViewId));

  if (whisperBanner) whisperBanner.classList.toggle("hidden", stageKey !== "whisper");
  if (stageKey === "whisper") {
    applyWhisperState(true);
  } else if (stageKey === "voice") {
    applyWhisperState(false);
  }
};

stageTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const key = tab.dataset.stage;
    window.switchAppStage(key);
    if (key === "shelter") locateStageShelter();
  });
});

if (segNormal && segWhisper) {
  segNormal.addEventListener("click", () => applyWhisperState(false));
  segWhisper.addEventListener("click", () => applyWhisperState(true));
}

// Secondary triggers inside Fake Call, Code-Word, Trace, FIR & Shelter stages
const fakeCallBtn2 = document.getElementById("fake-call-btn-2");
if (fakeCallBtn2 && fakeCallBtn) {
  fakeCallBtn2.addEventListener("click", () => fakeCallBtn.click());
}

const testCodewordBtn = document.getElementById("test-codeword-btn");
if (testCodewordBtn) {
  testCodewordBtn.addEventListener("click", () => {
    const phrase = (codewordInput && codewordInput.value.trim()) || "order pizza";
    window.switchAppStage("voice");
    askBackend(phrase);
  });
}

const traceWipeBtn = document.getElementById("trace-wipe-btn");
if (traceWipeBtn) traceWipeBtn.addEventListener("click", wipeCards);

const traceHideBtn = document.getElementById("trace-hide-btn");
if (traceHideBtn) {
  traceHideBtn.addEventListener("click", () => {
    if (typeof window.toggleGlobalDisguise === "function") window.toggleGlobalDisguise(true);
  });
}

const quickFirInput = document.getElementById("quick-fir-input");
const quickFirGenBtn = document.getElementById("quick-fir-gen-btn");
if (quickFirGenBtn) {
  quickFirGenBtn.addEventListener("click", () => {
    const details = quickFirInput && quickFirInput.value.trim();
    askBackend(details ? `Write an FIR: ${details}` : "Write an FIR");
  });
}

function locateStageShelter() {
  const out = document.getElementById("stage-shelter-result");
  const btn = document.getElementById("stage-gps-btn");
  if (out) out.textContent = "Locating nearest Sakhi Centre...";
  const run = async (lat, lng) => {
    try {
      const url = lat != null ? `/api/nearest-centre?lat=${lat}&lng=${lng}` : "/api/nearest-centre";
      const res = await fetch(url);
      const data = await res.json();
      const dist = data.distanceKm != null ? ` (${data.distanceKm} km away)` : "";
      if (out) out.textContent = `${data.centre.name} — ${data.centre.address}${dist}`;
    } catch {
      if (out) out.textContent = "Call 181 for your nearest District Sakhi One Stop Centre.";
    }
  };
  if (!navigator.geolocation) return run(null, null);
  navigator.geolocation.getCurrentPosition(
    (p) => run(p.coords.latitude, p.coords.longitude),
    () => run(null, null),
    { timeout: 3500 }
  );
  if (btn) btn.textContent = "Refresh GPS Location";
}

const stageGpsBtn = document.getElementById("stage-gps-btn");
if (stageGpsBtn) stageGpsBtn.addEventListener("click", locateStageShelter);

const stageShareBtn = document.getElementById("stage-share-btn");

// When clicking a topic button inside Legal Topics view, switch to Voice stage to show answer + play TTS
stripBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    window.switchAppStage("voice");
  });
});

// ================= 10. NGO SAFE DISTRIBUTION MODAL =================
const shareModal = document.getElementById("share-modal");
const openShareModalBtn = document.getElementById("open-share-modal-btn");
const closeShareModalBtn = document.getElementById("close-share-modal-btn");
const ngoShareText = document.getElementById("ngo-share-text");
const copyNgoShareBtn = document.getElementById("copy-ngo-share-btn");
const waNgoShareLink = document.getElementById("wa-ngo-share-link");

function openShareModal() {
  if (!shareModal) return;
  const appUrl = window.location.origin;
  const invite = `StudyNotes & Daily Utility (${appUrl}) — Free mobile tool with voice guidance & 181/112 emergency help. Zero login, zero history.`;
  if (ngoShareText) ngoShareText.value = invite;
  if (waNgoShareLink) waNgoShareLink.href = `https://wa.me/?text=${encodeURIComponent(invite)}`;
  shareModal.classList.remove("hidden");
}

if (openShareModalBtn) openShareModalBtn.addEventListener("click", openShareModal);
if (stageShareBtn) stageShareBtn.addEventListener("click", openShareModal);
if (closeShareModalBtn && shareModal) {
  closeShareModalBtn.addEventListener("click", () => shareModal.classList.add("hidden"));
}
if (copyNgoShareBtn && ngoShareText) {
  copyNgoShareBtn.addEventListener("click", () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ngoShareText.value).catch(() => {});
    }
    copyNgoShareBtn.textContent = "Copied";
    setTimeout(() => (copyNgoShareBtn.textContent = "Copy Invite"), 1500);
  });
}

// ================= 11. PANIC SHIELD (HOOKS INTO GLOBAL DISGUISE) =================
window.onPanicToggle = function (show) {
  stopAllAudio();
  if (activeAskController) {
    try { activeAskController.abort(); } catch {}
  }
  if (callInterval) {
    clearInterval(callInterval);
    callInterval = null;
  }
  if (fallbackRecorder && fallbackRecorder.state === "recording") {
    try { fallbackRecorder.stop(); } catch {}
  }
  if (recognition && isListening) {
    try { recognition.stop(); } catch {}
  }
  stopMicUI();
  fakeCallModal.classList.add("hidden");
  if (shareModal) shareModal.classList.add("hidden");
  wisprInput.value = "";
  wipeCards();
  mainApp.classList.toggle("hidden", show);

  if (show) {
    fetch("/api/wipe-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId })
    }).catch(() => {});
  }
};

if (panicBtn) {
  panicBtn.addEventListener("click", () => {
    if (typeof window.toggleGlobalDisguise === "function") {
      window.toggleGlobalDisguise(true);
    }
  });
}
