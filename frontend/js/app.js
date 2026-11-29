// Bhasha: voice-only interpreter.
// Flow: tap mic -> speak -> text appears -> translated -> spoken aloud.

// ---- Your Spline 3D scene ----
// Paste your public Spline scene link between the quotes, e.g.
// "https://prod.spline.design/xxxxxxxx/scene.splinecode"
// Leave it empty to show the built-in glowing orb instead.
const SPLINE_SCENE_URL = "";

// Used only if the server cannot be reached, so the screen is never empty.
const FALLBACK_LANGUAGES = [
  { code: "en", name: "English", speech: "en-IN" },
  { code: "hi", name: "Hindi (हिन्दी)", speech: "hi-IN" },
  { code: "bn", name: "Bengali (বাংলা)", speech: "bn-IN" },
  { code: "ta", name: "Tamil (தமிழ்)", speech: "ta-IN" },
  { code: "te", name: "Telugu (తెలుగు)", speech: "te-IN" },
  { code: "mr", name: "Marathi (मराठी)", speech: "mr-IN" },
  { code: "gu", name: "Gujarati (ગુજરાતી)", speech: "gu-IN" },
  { code: "kn", name: "Kannada (ಕನ್ನಡ)", speech: "kn-IN" },
  { code: "ml", name: "Malayalam (മലയാളം)", speech: "ml-IN" },
  { code: "pa", name: "Punjabi (ਪੰਜਾਬੀ)", speech: "pa-IN" },
];

const PLACEHOLDER_HEARD = "Tap the mic and speak";
const PLACEHOLDER_SAID = "The translation appears here and is spoken aloud";

const $ = (id) => document.getElementById(id);
const els = {
  stage: $("stage"),
  fromLang: $("fromLang"),
  toLang: $("toLang"),
  swapBtn: $("swapBtn"),
  micBtn: $("micBtn"),
  micStatus: $("micStatus"),
  heard: $("heard"),
  said: $("said"),
  notice: $("notice"),
  emergency: $("emergency"),
  historyBtn: $("historyBtn"),
  drawer: $("drawer"),
  closeBtn: $("closeBtn"),
  clearBtn: $("clearBtn"),
  historyList: $("historyList"),
};

const listener = new VoiceListener();
let languages = [];
let history = [];
let voiceError = false; // true when the microphone reported a problem

// ---------- Small helpers ----------
function setState(state, message) {
  document.body.dataset.state = state; // idle | listening | working
  els.micBtn.setAttribute("aria-pressed", String(state === "listening"));
  if (message) els.micStatus.textContent = message;
}

function showNotice(message, isError = false) {
  els.notice.textContent = message;
  els.notice.classList.toggle("error", isError);
  els.notice.hidden = !message;
}

function showEmergency(show) {
  els.emergency.hidden = !show;
}

function findLang(code) {
  return languages.find((lang) => lang.code === code) || languages[0];
}

function saveSetting(key, value) {
  try { localStorage.setItem(key, value); } catch (err) { /* private mode: ignore */ }
}

function readSetting(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch (err) { return fallback; }
}

function setCaption(element, text, placeholder) {
  element.textContent = text || placeholder;
  element.classList.toggle("empty", !text);
}

function resetCaptions() {
  setCaption(els.heard, "", PLACEHOLDER_HEARD);
  setCaption(els.said, "", PLACEHOLDER_SAID);
}

// ---------- Spline 3D background ----------
function loadSpline() {
  if (!SPLINE_SCENE_URL) return; // keep the fallback orb

  const script = document.createElement("script");
  script.type = "module";
  // "@1" always loads the newest version 1 viewer. Use Spline's own snippet if you want an exact version.
  script.src = "https://unpkg.com/@splinetool/viewer@1/build/spline-viewer.js";
  document.head.appendChild(script);

  const viewer = document.createElement("spline-viewer");
  viewer.setAttribute("url", SPLINE_SCENE_URL);
  els.stage.replaceChildren(viewer);
}

// ---------- Speaking the translation aloud ----------
function speak(text, speechLang) {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) return resolve(false);

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLang;

    const prefix = speechLang.slice(0, 2).toLowerCase();
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (voice) utterance.voice = voice;

    // If the device finished loading its voices and has none for this language, tell the person.
    const missingVoice = voices.length > 0 && !voice;
    utterance.onend = () => resolve(!missingVoice);
    utterance.onerror = () => resolve(false);
    window.speechSynthesis.speak(utterance);
  });
}

// ---------- Conversation history ----------
function renderHistory() {
  els.historyBtn.textContent = `Conversation (${history.length})`;
  els.historyList.replaceChildren();

  history.forEach((entry) => {
    const item = document.createElement("li");
    item.className = "history-item";

    const original = document.createElement("div");
    original.className = "orig";
    original.textContent = `${findLang(entry.from).name}: ${entry.original}`;

    const translated = document.createElement("div");
    translated.className = "trans";
    translated.textContent = entry.translation;

    const replay = document.createElement("button");
    replay.type = "button";
    replay.className = "replay";
    replay.textContent = "Play again";
    replay.addEventListener("click", () => speak(entry.translation, findLang(entry.to).speech));

    item.append(original, translated, replay);
    els.historyList.appendChild(item);
  });
}

function openDrawer(open) {
  els.drawer.hidden = !open;
}

// ---------- Main voice flow ----------
const VOICE_ERRORS = {
  "not-allowed": "The microphone is blocked. Allow microphone access in your browser, then try again.",
  "service-not-allowed": "The microphone is blocked. Allow microphone access in your browser, then try again.",
  "no-speech": "I did not hear anything. Tap the mic and try again.",
  "audio-capture": "No microphone was found. Connect one and try again.",
  network: "Voice recognition needs an internet connection.",
  "not-supported": "This browser cannot listen. Open Bhasha in Google Chrome or Microsoft Edge.",
};

function handleVoiceError(code) {
  if (code === "aborted") return;
  voiceError = true;
  setState("idle", VOICE_ERRORS[code] || `The microphone had a problem (${code}). Tap to try again.`);
}

function startListening() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  voiceError = false;
  showEmergency(false);
  showNotice("");
  setCaption(els.heard, "", "Listening…");
  setCaption(els.said, "", PLACEHOLDER_SAID);
  setState("listening", "Listening… speak now");

  listener.start({
    lang: findLang(els.fromLang.value).speech,
    onInterim: (text) => setCaption(els.heard, text, "Listening…"),
    onError: handleVoiceError,
    onEnd: finishListening,
  });
}

function finishListening(text) {
  if (voiceError) return; // the error message is already on screen
  if (!text) {
    setCaption(els.heard, "", PLACEHOLDER_HEARD);
    setState("idle", "I did not catch that. Tap the mic and try again.");
    return;
  }
  translateAndSpeak(text);
}

async function translateAndSpeak(text) {
  const from = els.fromLang.value;
  const to = els.toLang.value;

  setCaption(els.heard, text, "");
  setState("working", "Translating…");

  try {
    const result = await BhashaAPI.translate(text, from, to);
    setCaption(els.said, result.translation, "");

    history.unshift({ from, to, original: text, translation: result.translation });
    renderHistory();
    if (result.emergency) showEmergency(true);

    setState("working", "Speaking…");
    const spoke = await speak(result.translation, findLang(to).speech);
    setState(
      "idle",
      spoke ? "Tap the mic to speak again" : "Done. This device has no voice for that language, so read the text above."
    );
  } catch (err) {
    setCaption(els.said, "", PLACEHOLDER_SAID);
    setState("idle", "Something went wrong. Tap the mic to try again.");
    showNotice(err.message, true);
  }
}

function onMicClick() {
  const state = document.body.dataset.state;
  if (state === "listening") listener.stop();
  else if (state === "idle") startListening();
}

// ---------- Setup ----------
function fillLanguageMenus() {
  [els.fromLang, els.toLang].forEach((select) => {
    select.replaceChildren();
    languages.forEach((lang) => {
      const option = document.createElement("option");
      option.value = lang.code;
      option.textContent = lang.name;
      select.appendChild(option);
    });
  });
  els.fromLang.value = readSetting("bhasha-from", "hi");
  els.toLang.value = readSetting("bhasha-to", "en");
}

function saveLanguages() {
  saveSetting("bhasha-from", els.fromLang.value);
  saveSetting("bhasha-to", els.toLang.value);
}

function swapLanguages() {
  const from = els.fromLang.value;
  els.fromLang.value = els.toLang.value;
  els.toLang.value = from;
  saveLanguages();
}

function bindEvents() {
  els.micBtn.addEventListener("click", onMicClick);
  els.swapBtn.addEventListener("click", swapLanguages);
  els.fromLang.addEventListener("change", saveLanguages);
  els.toLang.addEventListener("change", saveLanguages);

  els.historyBtn.addEventListener("click", () => openDrawer(true));
  els.closeBtn.addEventListener("click", () => openDrawer(false));
  els.clearBtn.addEventListener("click", () => {
    history = [];
    renderHistory();
    showEmergency(false);
    resetCaptions();
  });

  document.addEventListener("keydown", (event) => {
    if (event.code === "Escape") openDrawer(false);

    // Space bar works as the mic button (when no menu or button is focused).
    const tag = (event.target.tagName || "").toLowerCase();
    if (event.code === "Space" && tag !== "select" && tag !== "button") {
      event.preventDefault();
      onMicClick();
    }
  });
}

async function init() {
  loadSpline();
  bindEvents();
  resetCaptions();

  // Opening index.html by double-click cannot work: the page must come from the server.
  if (location.protocol === "file:") {
    languages = FALLBACK_LANGUAGES;
    fillLanguageMenus();
    showNotice("Open http://localhost:3000 in your browser. Do not open this file directly.", true);
    els.micBtn.disabled = true;
    return;
  }

  try {
    const status = await BhashaAPI.status();
    languages = status.languages;
    fillLanguageMenus();
    // Shows a "key not set" style message from the server when a key is missing.
    if (!status.keySet) showNotice(status.message);
  } catch (err) {
    languages = FALLBACK_LANGUAGES;
    fillLanguageMenus();
    showNotice("Cannot reach the Bhasha server. Start it (docker compose up --build), then refresh this page.", true);
  }

  if (!listener.supported) {
    showNotice(VOICE_ERRORS["not-supported"], true);
    els.micBtn.disabled = true;
  }

  // Some browsers load voices late; ask once so they are ready.
  if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
}

init();
