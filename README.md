# Suno-Sakhi — Voice-First, Zero-Trace Legal & Safety Companion

> **Scaler × Wispr Flow: Build for Bharat** | Theme: **Public Infrastructure and Civic Services**

**Suno-Sakhi** is a zero-login, zero-trace, voice-first web companion empowering women in India (Tier-2, Tier-3 cities, and rural areas) to understand their legal rights and reach verified public safety infrastructure (**181 Women Helpline**, **112 Police**, **15100 NALSA Free Legal Aid**, **1930 Cyber Crime**, and **700+ Sakhi One Stop Centres**) in **Hindi, Gujarati, and Hinglish**—without leaving a browser or chat history on shared family smartphones.

---

## ✨ Key Features
- **Zero-Login & Zero-Trace Privacy:** 1-tap start with no account or OTP. User conversations are never stored in any database or `localStorage`; ephemeral follow-up memory is kept strictly in RAM and wiped on exit.
- **Verified Legal RAG (No Hallucinations):** Answers are grounded in a closed, verified Indian legal knowledge base (`data/legal_kb.json`) covering PWDVA 2005, BNS Sec 74–78 (Eve-Teasing/Stalking), POSH Act 2013, BNS Sec 137–140 (Kidnapping), Cyber Crime 1930, Dowry BNS Sec 85, Zero FIR, and NALSA Sec 12.
- **Wispr Flow + Multilingual Voice:** Seamless voice input via **Wispr Flow** (auto-wipes dictated text in 1.5s) and browser SpeechRecognition, paired with optional **Sarvam AI** Indian TTS (with automatic browser TTS fallback).
- **Memory vs. Privacy:** Includes a **🔁 Repeat Slowly** button (`0.75×` speed), a **30-second Auto-Wipe "Safe Glance" card**, an **Audio-Only Mode**, and a context-free **Share Safely** WhatsApp link.
- **Panic Shield (`Esc` / Quick Hide):** Instantly disguises the entire tab as an innocent working *"StudyNotes • Calculator"* and wipes session state.
- **Live GPS Sakhi Centre Finder:** Uses Haversine distance on verified One Stop Centre coordinates (`data/sakhi_centres.json`).

---

## 🚀 Quick Start (Zero Secret Keys Required)

Suno-Sakhi starts and runs completely **without any API keys** using its built-in **Offline Verified RAG** engine.

### Option 1: One-Command Docker Start (Recommended)
```bash
docker compose up --build
```
Open **`http://localhost:8080`** in your browser.

### Option 2: Run Locally with Node.js
```bash
npm install
npm start
```
Open **`http://localhost:8080`** in your browser.

### Optional Live AI Keys
If you want to enable live Gemini phrasing and Sarvam AI natural Indian voices, copy `.env.example` to `.env` and add:
```env
GEMINI_API_KEY=your_key_here
SARVAM_API_KEY=your_key_here
```
