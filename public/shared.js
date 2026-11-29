// Suno-Sakhi — Shared SVG Lotus, Navigation, 1-Click Language Switcher & Global Panic Shield
(function () {
  const path = window.location.pathname.replace(/\.html$/, "") || "/";
  const isActive = (route) => (path === route ? "active" : "");

  // Crafted Multi-Petal Geometric SVG Lotus (Blush -> Champagne Gold)
  window.LOTUS_SVG = function (cls = "nav-lotus-svg", uid = "lg") {
    return `
      <svg class="${cls}" viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${uid}-main" x1="60" y1="10" x2="60" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FDE2E7"/>
            <stop offset="52%" stop-color="#F4A0B0"/>
            <stop offset="100%" stop-color="#D4A853"/>
          </linearGradient>
          <linearGradient id="${uid}-side" x1="20" y1="25" x2="95" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#F9C8D2" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#C9925A" stop-opacity="0.88"/>
          </linearGradient>
          <linearGradient id="${uid}-outer" x1="10" y1="45" x2="110" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#F4A0B0" stop-opacity="0.55"/>
            <stop offset="100%" stop-color="#D4A853" stop-opacity="0.45"/>
          </linearGradient>
        </defs>
        <!-- Outer wide base petals -->
        <path d="M60 88 C32 88 10 72 8 50 C25 52 44 64 60 88Z" fill="url(#${uid}-outer)" stroke="#F9C8D2" stroke-opacity="0.4" stroke-width="0.9"/>
        <path d="M60 88 C88 88 110 72 112 50 C95 52 76 64 60 88Z" fill="url(#${uid}-outer)" stroke="#F9C8D2" stroke-opacity="0.4" stroke-width="0.9"/>
        <!-- Mid-left and mid-right petals -->
        <path d="M60 88 C34 80 18 54 22 30 C39 38 52 58 60 88Z" fill="url(#${uid}-side)" stroke="#FDE2E7" stroke-opacity="0.5" stroke-width="1"/>
        <path d="M60 88 C86 80 102 54 98 30 C81 38 68 58 60 88Z" fill="url(#${uid}-side)" stroke="#FDE2E7" stroke-opacity="0.5" stroke-width="1"/>
        <!-- Inner left and right petals -->
        <path d="M60 88 C42 74 34 44 40 20 C52 34 58 58 60 88Z" fill="url(#${uid}-main)" fill-opacity="0.88" stroke="#FDE2E7" stroke-opacity="0.65" stroke-width="1"/>
        <path d="M60 88 C78 74 86 44 80 20 C68 34 62 58 60 88Z" fill="url(#${uid}-main)" fill-opacity="0.88" stroke="#FDE2E7" stroke-opacity="0.65" stroke-width="1"/>
        <!-- Center crowning petal -->
        <path d="M60 88 C46 68 46 34 60 10 C74 34 74 68 60 88Z" fill="url(#${uid}-main)" stroke="#FFF1F3" stroke-opacity="0.85" stroke-width="1.2"/>
        <!-- Subtle golden stamen glow -->
        <ellipse cx="60" cy="87" rx="18" ry="3.2" fill="#E9CB85" fill-opacity="0.55"/>
      </svg>
    `;
  };

  // 12-Petal Radial Geometric Lotus Mandala Orb (matches Mobile Screen 1 & Workstation Orb)
  window.LOTUS_MANDALA_SVG = function (cls = "lotus-orb-svg", uid = "mandala") {
    const outerPetals = Array.from({ length: 12 }, (_, i) => {
      const deg = i * 30;
      return `<path d="M100 16 C113 42 113 68 100 84 C87 68 87 42 100 16Z" transform="rotate(${deg} 100 100)" fill="url(#${uid}-outer)" stroke="#F9C8D2" stroke-opacity="0.48" stroke-width="1"/>`;
    }).join("");
    const innerPetals = Array.from({ length: 12 }, (_, i) => {
      const deg = i * 30 + 15;
      return `<path d="M100 32 C110 52 110 72 100 84 C90 72 90 52 100 32Z" transform="rotate(${deg} 100 100)" fill="url(#${uid}-inner)" stroke="#E9CB85" stroke-opacity="0.5" stroke-width="0.9"/>`;
    }).join("");

    return `
      <svg class="${cls}" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${uid}-outer" cx="50%" cy="20%" r="80%">
            <stop offset="0%" stop-color="#FDE2E7" stop-opacity="0.9"/>
            <stop offset="55%" stop-color="#F4A0B0" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#D4A853" stop-opacity="0.45"/>
          </radialGradient>
          <radialGradient id="${uid}-inner" cx="50%" cy="20%" r="80%">
            <stop offset="0%" stop-color="#F9C8D2" stop-opacity="0.85"/>
            <stop offset="100%" stop-color="#D4A853" stop-opacity="0.65"/>
          </radialGradient>
        </defs>
        ${outerPetals}
        ${innerPetals}
        <!-- Dark center core with crisp mic glyph -->
        <circle cx="100" cy="100" r="34" fill="#181929" stroke="#F4A0B0" stroke-opacity="0.7" stroke-width="1.6"/>
        <circle cx="100" cy="100" r="28" fill="none" stroke="#D4A853" stroke-opacity="0.35" stroke-width="1"/>
        <g stroke="#F9C8D2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="translate(88 88)">
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
          <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
          <line x1="12" x2="12" y1="19" y2="22"/>
        </g>
      </svg>
    `;
  };

  // Minimal hairline SVG icons
  const shieldSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
  const phoneSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`;

  // 1. Inject Shared Top Navigation
  const navMount = document.getElementById("shared-nav");
  if (navMount) {
    navMount.innerHTML = `
      <nav class="site-nav" aria-label="Primary navigation">
        <a href="/" class="nav-brand">
          ${window.LOTUS_SVG("nav-lotus-svg", "navlotus")}
          <span class="nav-brand-name">Suno-Sakhi</span>
        </a>

        <div id="nav-links" class="nav-links">
          <a href="/" class="nav-link ${isActive("/") || isActive("/index") ? "active" : ""}" data-i18n="nav_home">Home</a>
          <a href="/app" class="nav-link ${isActive("/app")}" data-i18n="nav_app">Voice App</a>
          <a href="/library" class="nav-link ${isActive("/library")}" data-i18n="nav_library">Legal Library</a>
          <a href="/guide" class="nav-link ${isActive("/guide")}" data-i18n="nav_guide">What To Do</a>
        </div>

        <div class="nav-right">
          <div class="nav-font-switch" role="group" aria-label="Text size">
            <button type="button" id="font-dec-btn" class="nav-font-btn" aria-label="Decrease text size" title="Smaller text">A-</button>
            <button type="button" id="font-inc-btn" class="nav-font-btn" aria-label="Increase text size" title="Larger text">A+</button>
          </div>

          <div class="nav-lang-switch" role="group" aria-label="Language">
            <button type="button" class="nav-lang-btn" data-lang-switch="hi-IN">हिंदी</button>
            <button type="button" class="nav-lang-btn" data-lang-switch="gu-IN">ગુજરાતી</button>
            <button type="button" class="nav-lang-btn" data-lang-switch="en-IN">English</button>
          </div>

          <button id="global-panic-btn" class="btn-panic" title="Quick Hide (Esc)" aria-label="Quick Hide and open calculator">
            ${shieldSvg}
            <span data-i18n="nav_quick_hide">Quick Hide</span>
          </button>

          <button id="nav-hamburger" class="nav-hamburger" aria-label="Menu">
            <span></span><span></span><span></span>
          </button>
        </div>
      </nav>
      <div class="legal-disclaimer-bar" role="note" aria-label="Legal Disclaimer">
        Informational guidance only — Suno-Sakhi provides verified Indian legal information, not formal legal advice. For emergencies, call <strong>112</strong> or <strong>181</strong>.
      </div>
    `;

    navMount.querySelectorAll("[data-lang-switch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof window.setAppLang === "function") {
          window.setAppLang(btn.getAttribute("data-lang-switch"));
        }
      });
    });

    const ham = document.getElementById("nav-hamburger");
    const links = document.getElementById("nav-links");
    if (ham && links) {
      ham.addEventListener("click", () => links.classList.toggle("open"));
    }

    let rootFontSize = 16;
    const decBtn = document.getElementById("font-dec-btn");
    const incBtn = document.getElementById("font-inc-btn");
    const applyFontSize = (next) => {
      rootFontSize = Math.min(20, Math.max(14, next));
      document.documentElement.style.fontSize = `${rootFontSize}px`;
    };
    if (decBtn) decBtn.addEventListener("click", () => applyFontSize(rootFontSize - 1));
    if (incBtn) incBtn.addEventListener("click", () => applyFontSize(rootFontSize + 1));
  }

  // 2. Inject Mobile 4-Tab Bottom Navigation (matches Mobile Mockup Screen 1)
  if (!document.getElementById("mobile-bottom-nav")) {
    const mob = document.createElement("nav");
    mob.id = "mobile-bottom-nav";
    mob.className = "mobile-bottom-nav";
    mob.setAttribute("aria-label", "Mobile navigation");
    mob.innerHTML = `
      <a href="/app" class="mob-tab ${isActive("/app") || isActive("/") ? "active" : ""}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
        <span data-i18n="mob_home">Home</span>
      </a>
      <a href="/library" class="mob-tab ${isActive("/library") || isActive("/guide") ? "active" : ""}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        <span data-i18n="mob_topics">Topics</span>
      </a>
      <a href="/emergency" class="mob-tab ${isActive("/emergency") || isActive("/fir") ? "active" : ""}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        <span data-i18n="mob_safety">Safety</span>
      </a>
      <a href="/shelter" class="mob-tab ${isActive("/shelter") ? "active" : ""}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
        <span data-i18n="mob_shelter">Shelter</span>
      </a>
    `;
    document.body.appendChild(mob);
  }

  // 3. Inject Shared 3-Column Footer (matches Lotus Premium format across /, /app, and all pages)
  const footerMount = document.getElementById("shared-footer");
  if (footerMount) {
    footerMount.innerHTML = `
      <footer class="site-footer">
        <div class="footer-in">
          <div>
            <div class="footer-brand-row">
              ${window.LOTUS_SVG("nav-lotus-svg", "footlotus")}
              <span class="footer-brand-name">Suno-Sakhi</span>
            </div>
            <p class="footer-tagline" data-i18n="footer_sub">Voice-first, zero-trace legal and safety companion for Indian women. Public civic infrastructure.</p>
          </div>

          <nav aria-label="Explore">
            <h4 class="footer-col-title" data-i18n="footer_explore">Explore</h4>
            <ul class="footer-links-grid">
              <li><a href="/" data-i18n="nav_home">Home</a></li>
              <li><a href="/app" data-i18n="nav_app">Voice App</a></li>
              <li><a href="/library" data-i18n="nav_library">Legal Library</a></li>
              <li><a href="/guide" data-i18n="nav_guide">What To Do</a></li>
              <li><a href="/fir" data-i18n="nav_fir">FIR Drafter</a></li>
              <li><a href="/shelter" data-i18n="nav_shelter">Find Shelter</a></li>
            </ul>
          </nav>

          <div>
            <h4 class="footer-col-title" data-i18n="footer_helplines_h">Helplines</h4>
            <div class="footer-helplines">
              <a href="tel:181" class="helpline-pill hl-green" data-i18n="hl_181">181 Abhayam Women</a>
              <a href="tel:112" class="helpline-pill hl-red" data-i18n="hl_112">112 Police</a>
              <a href="tel:15100" class="helpline-pill hl-gold" data-i18n="hl_15100">15100 Free Lawyer</a>
              <a href="tel:1930" class="helpline-pill hl-blush" data-i18n="hl_1930">1930 Cyber Crime</a>
            </div>
          </div>
        </div>

        <div class="footer-promise-bar">
          <div>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>
            <span data-i18n="footer_promise">Zero-Trace promise: no account required, and no conversation is ever saved to any database.</span>
          </div>
        </div>
      </footer>
    `;
  }

  // 4. Inject Global Panic Shield (Calculator Disguise)
  if (!document.getElementById("disguise-screen")) {
    const disguise = document.createElement("div");
    disguise.id = "disguise-screen";
    disguise.className = "disguise-screen hidden";
    disguise.innerHTML = `
      <nav class="disguise-nav">
        <span>StudyNotes • Daily Math &amp; Budget</span>
        <button id="unhide-btn" class="disguise-dot" title="Return">•</button>
      </nav>
      <div class="disguise-body">
        <div class="calc-card">
          <div id="calc-display" class="calc-display">0</div>
          <div class="calc-grid">
            <button class="c-btn fn" data-val="C">C</button>
            <button class="c-btn fn" data-val="±">±</button>
            <button class="c-btn fn" data-val="%">%</button>
            <button class="c-btn op" data-val="/">÷</button>
            <button class="c-btn" data-val="7">7</button>
            <button class="c-btn" data-val="8">8</button>
            <button class="c-btn" data-val="9">9</button>
            <button class="c-btn op" data-val="*">×</button>
            <button class="c-btn" data-val="4">4</button>
            <button class="c-btn" data-val="5">5</button>
            <button class="c-btn" data-val="6">6</button>
            <button class="c-btn op" data-val="-">−</button>
            <button class="c-btn" data-val="1">1</button>
            <button class="c-btn" data-val="2">2</button>
            <button class="c-btn" data-val="3">3</button>
            <button class="c-btn op" data-val="+">+</button>
            <button class="c-btn zero" data-val="0">0</button>
            <button class="c-btn" data-val=".">.</button>
            <button class="c-btn op" data-val="=">=</button>
          </div>
          <p class="calc-tip">Press Esc or tap top-right dot (•) to return</p>
        </div>
      </div>
    `;
    document.body.appendChild(disguise);
  }

  const originalTitle = document.title;
  const disguiseEl = document.getElementById("disguise-screen");
  const unhideBtn = document.getElementById("unhide-btn");
  const globalPanicBtn = document.getElementById("global-panic-btn");

  window.toggleGlobalDisguise = function (show) {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    disguiseEl.classList.toggle("hidden", !show);
    if (show) {
      document.title = "StudyNotes • Calculator";
      history.replaceState(null, "", "#calculator");
    } else {
      document.title = originalTitle;
      history.replaceState(null, "", window.location.pathname);
    }
    if (typeof window.onPanicToggle === "function") {
      window.onPanicToggle(show);
    }
  };

  if (globalPanicBtn) globalPanicBtn.addEventListener("click", () => window.toggleGlobalDisguise(true));
  if (unhideBtn) unhideBtn.addEventListener("click", () => window.toggleGlobalDisguise(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const isHidden = disguiseEl.classList.contains("hidden");
      window.toggleGlobalDisguise(isHidden);
    }
  });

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

  if (typeof window.applyTranslations === "function") {
    window.applyTranslations();
  }

  // Strict Female-Only Comfort Voice Helper (Never falls back to male system voices like David/Ravi/Niranjan)
  const MALE_VOICE_RE = /\b(david|ravi|hemant|prabhat|madhur|niranjan|mark|george|richard|guy|ryan|daniel|alex|andrew|christopher|eric|roger|steffan|male|man|boy)\b/i;
  const FEMALE_VOICE_HINTS = [
    "dhwani", "swara", "neerja", "heera", "kalpana", "shruti", "ananya", "kavya",
    "lekha", "veena", "aditi", "kajal", "priya", "aria", "jenny", "zira", "sonia",
    "libby", "samantha", "victoria", "karen", "fiona", "tessa", "hazel", "susan",
    "google ગુજરાતી", "google हिन्दी", "google uk english female", "female", "woman"
  ];

  function scoreFemaleVoice(v) {
    const name = (v.name || "").toLowerCase();
    if (MALE_VOICE_RE.test(name)) return -100;
    const hintIdx = FEMALE_VOICE_HINTS.findIndex((h) => name.includes(h));
    if (hintIdx !== -1) return 200 - hintIdx;
    return 10; // Neutral unknown voice
  }

  window.pickFemaleVoice = function (lang = "en-IN", allowOtherLangFallback = true) {
    if (!("speechSynthesis" in window)) return { voice: null, matchesTargetLang: false };
    const all = window.speechSynthesis.getVoices() || [];
    if (!all.length) return { voice: null, matchesTargetLang: false };

    const target = (lang || "en-IN").toLowerCase();
    const prefix = target.split("-")[0];

    const pickBest = (list) => {
      const nonMale = list.filter((v) => !MALE_VOICE_RE.test(v.name || ""));
      if (!nonMale.length) return null;
      return [...nonMale].sort((a, b) => scoreFemaleVoice(b) - scoreFemaleVoice(a))[0];
    };

    const langMatches = all.filter((v) => (v.lang || "").toLowerCase().startsWith(prefix));
    const nativeFemale = pickBest(langMatches);
    if (nativeFemale) return { voice: nativeFemale, matchesTargetLang: true };

    if (!allowOtherLangFallback) return { voice: null, matchesTargetLang: false };

    const enIndianFemale = pickBest(all.filter((v) => (v.lang || "").toLowerCase().includes("en-in")));
    if (enIndianFemale) return { voice: enIndianFemale, matchesTargetLang: false };

    const anyEnFemale = pickBest(all.filter((v) => (v.lang || "").toLowerCase().startsWith("en")));
    if (anyEnFemale) return { voice: anyEnFemale, matchesTargetLang: false };

    const anyFemale = pickBest(all);
    return { voice: anyFemale, matchesTargetLang: false };
  };

  window.waitForSpeechVoices = function (timeoutMs = 350) {
    if (!("speechSynthesis" in window)) return Promise.resolve([]);
    const cur = window.speechSynthesis.getVoices();
    if (cur.length) return Promise.resolve(cur);
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve(window.speechSynthesis.getVoices());
      };
      try {
        window.speechSynthesis.addEventListener("voiceschanged", finish, { once: true });
      } catch {}
      setTimeout(finish, timeoutMs);
    });
  };
})();
