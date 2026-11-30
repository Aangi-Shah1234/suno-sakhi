# Suno-Sakhi

Voice-first, privacy-safe legal and safety web companion for women in India.  
Built for **Scaler x Wispr Flow: Build for Bharat** (Theme: Public Infrastructure and Civic Services).

Suno-Sakhi helps women across India understand their exact legal rights, prepare a Zero FIR, and reach free government support in **English, Hindi, and Gujarati** without creating an account or leaving chat history on shared phones.

- **Live Demo (Render):** `https://suno-sakhi.onrender.com/` *(uses `GEMINI_API_KEY` via Render Environment Variables for enhanced conversational phrasing)*
- **Local / GitHub Mode:** Runs 100% locally with **zero API keys required** using built-in SQLite and `msedge-tts` / browser female voices.

---

## Why Suno-Sakhi Exists

- **No Login, No Chat History:** Opens directly with zero registration. Conversations are never saved to any database or `localStorage`. Temporary follow-up context stays in server memory only (auto-expires in 15 minutes) and screen guidance wipes automatically after 60 seconds.
- **Verified Indian Law Answers:** Legal information comes from a closed local SQLite database grounded in Indian statutes (**BNS 2023**, **BNSS 2023**, **PWDVA 2005**, **POSH Act 2013**, **Dowry Prohibition Act 1961**, **Hindu Succession Act Sec 14**, **IT Act Sec 66E**, and **Legal Services Authorities Act Sec 12(c)**).
- **Works Without API Keys:** Starts and runs completely offline for legal lookup, Zero-FIR drafting, shelter search, Fake Call, and safety tools. Adding a Gemini API key enables conversational phrasing and voice-note fallback.
- **Comforting Female Voices Only:** Speaks answers clearly aloud in female voices across Gujarati (**Dhwani**), Hindi (**Swara**), and Indian English (**Neerja**), with strict female-only browser voice fallback and a `Repeat Slowly` button. Every spoken legal answer also displays the exact law details below on the screen.

---

## Main Features

### 1. Voice & Text Guidance (`/app`)
- **Voice Assistant & Wispr Flow:** Speak in English, Hindi, or Gujarati, or type/dictate quietly using the Wispr Flow bar (clears input immediately after sending).
- **Whisper Mode:** Switch to softer acoustic sensitivity and slower (`0.78x`) voice replies when someone is nearby.
- **Audio-Only Mode:** Hides text cards so only voice plays.

### 2. Built-In Safety Tools
- **Fake Call (Maa):** Simulates an incoming call from "Maa" with immediate spoken dialogue and caption so you have a calm reason to leave a room or end a conversation.
- **Secret Code-Word SOS:** Set an everyday phrase (default: `"order pizza"`). Saying or typing it arms **112 Police Emergency** routing and finds the nearest **Sakhi One Stop Centre**.
- **Quick Hide (`Esc`):** Clicking **Quick Hide** or pressing the **Escape** key on any page stops all audio, wipes session cards, and replaces the screen with a working **StudyNotes Calculator**.

### 3. Legal & Shelter Tools
- **Legal Library (`/library`):** Search 15 verified Indian legal topics with direct tap-to-call helpline buttons and a clear statute modal explaining real sections, timelines, and remedies.
- **Zero-FIR Complaint Drafter (`/fir`):** Generates a structured Zero-FIR draft under **BNSS Section 173** that can be copied or downloaded as `.txt`. Saying `"Write an FIR"` in `/app` drafts one using your current legal context.
- **Sakhi Shelter Finder (`/shelter`):** Uses optional GPS distance calculation across 18 city Sakhi One Stop Centres (`data/sakhi_centres.json`).
- **What To Do Guide (`/guide`) & Emergency Hub (`/emergency`):** Step-by-step action guides and one-tap helpline links.

---

## Quick Start (No API Keys Required)

Suno-Sakhi runs out of the box with zero secrets.

### Option A: Docker (Recommended)
```bash
docker compose up --build
```
Open `http://localhost:8080` in your browser.

### Option B: Node.js (Node 22+)
```bash
npm install
npm start
```
Open `http://localhost:8080` in your browser.

### Optional API Keys
Copy `.env.example` to `.env` (never commit `.env`) if you want optional cloud enhancements:

```env
GEMINI_API_KEY=your_gemini_key_here
SARVAM_API_KEY=your_sarvam_key_here
PORT=8080
```

- **Without any key:** Uses local SQLite verified legal lookup, Zero-FIR drafting, Microsoft Edge Neural / browser female voices, and all safety tools.
- **With `GEMINI_API_KEY`:** Adds conversational multi-turn phrasing in English/Hindi/Gujarati and server-side audio transcription when browser speech recognition is unavailable.
- **With `SARVAM_API_KEY`:** Enables Sarvam AI Indian female TTS before falling back to Microsoft Neural / browser female voices.

---

## Safety Guardrails & Automated Testing

- **Code-Level Guardrails (`guardrails.js`):**
  - Immediate crisis override for self-harm or severe threat phrases, routing directly to **112**, **181**, and **14416 / 1800-599-0019** without calling an LLM.
  - Prompt-injection and harmful-request filtering before LLM calls.
  - Post-LLM output sanitization and phone-number verification so unverified numbers are never shown.
  - In-memory rate limiting on API routes.

- **Run Automated Tests (Offline Zero-Key Harness):**
```bash
npm test
```
Verifies server boot with zero API keys, all 7 routes (`200 OK`), English/Hindi/Gujarati RAG and multi-turn follow-up accuracy, crisis override, injection blocking, output verification, GPS lookup, FIR drafting, and session wipe.

---

## Tech Stack

- **Backend:** Node.js 22, Express 4
- **Database & Search:** Built-in SQLite (`node:sqlite`) with Unicode-aware text search across English, Hindi, and Gujarati, plus Haversine GPS distance calculation
- **Frontend:** Vanilla HTML5, CSS3, JavaScript (multi-page UI with shared navigation, calculator quick-hide screen, and dynamic `en-IN` / `hi-IN` / `gu-IN` translation)
- **Voice & AI:**
  - Speech input via Wispr Flow dictation/text bar, browser Web Speech API, and `MediaRecorder` fallback
  - Female voice output via `msedge-tts` (`gu-IN-DhwaniNeural`, `hi-IN-SwaraNeural`, `en-IN-NeerjaNeural`), optional Sarvam AI (`meera`), optional Gemini TTS (`Aoede`), and female browser speech synthesis fallback
  - Optional Gemini API (`gemini-3.1-flash-lite` / `gemini-3.5-flash`) for conversational phrasing on top of local SQLite RAG
- **Safety & Testing:** Custom code-level guardrails (`guardrails.js`) and built-in Node test runner (`node --test`)
- **Deployment:** Docker and Docker Compose (runs cleanly with zero API keys)

---

## Project Structure

| Path | Purpose |
|------|---------|
| `server.js` | Express server, `/api/ask`, `/api/voice-ask`, `/api/tts`, `/api/fir-draft`, `/api/nearest-centre` |
| `db.js` | Local SQLite setup (`node:sqlite`), Unicode-safe Hindi/Gujarati/English search, Haversine GPS distance |
| `guardrails.js` | Input safety checks, crisis override, output verification, HTML sanitization, rate limiter |
| `data/legal_kb.json` | 15 verified Indian law provisions with statutory points and multilingual speech |
| `data/sakhi_centres.json` | Directory of 18 Sakhi One Stop Centres with addresses, phones, and coordinates |
| `public/` | Frontend pages (`index.html`, `app.html`, `library.html`, `guide.html`, `fir.html`, `shelter.html`, `emergency.html`) |
| `public/i18n.js` | Full UI translations for English (`en-IN`), Hindi (`hi-IN`), and Gujarati (`gu-IN`) |
| `public/shared.js` | Shared navigation, 3-column footer, Quick Hide calculator screen, and female-only voice selector |
| `test/harness.test.js` | Built-in `node --test` automated verification suite |
| `Dockerfile` & `docker-compose.yml` | Container setup built for zero-key cold start |

---

## Official Indian Helplines Covered

- **181** — Women Helpline & Sakhi One Stop Centres
- **112** — National Emergency Response (Police & Ambulance)
- **15100** — NALSA Free Legal Aid Helpline
- **1930** — National Cyber Crime Helpline
- **1091** — Women Police Safety Helpline
- **14490 / 7827170170** — National Commission for Women (NCW) Helpline & NRI Cell
- **14416 / 1800-599-0019** — Tele-MANAS / Kiran Mental Health Support

---

## Legal Disclaimer

Suno-Sakhi provides verified Indian legal information and emergency helpline resources for informational purposes only. It does not constitute formal legal advice or replace consultation with a qualified lawyer or Free Legal Aid counsel (**15100**). In an immediate emergency, call **112** or **181**.
