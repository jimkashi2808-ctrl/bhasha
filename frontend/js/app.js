// Bhasha: pages, sidebar, login, settings and the Speak page.

// Paste your Spline link (my.spline.design/...) between the quotes.
const SPLINE_SCENE_URL = "";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
const store = {
  get(key, fallback) { try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* ignore */ } },
};

const App = { lang: store.get("bhasha-lang", "hi"), user: null, languages: [] };
const listener = new VoiceListener();
const PAGES = ["home", "speak", "medicine", "settings"];
let voiceError = false;

const lang = (code) => App.languages.find((l) => l.code === code) || App.languages[0];

// ---------- Speaking text aloud ----------
App.speak = (text, code) => new Promise((resolve) => {
  if (!("speechSynthesis" in window)) return resolve(false);
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const speech = lang(code).speech;
  u.lang = speech;
  const voices = speechSynthesis.getVoices();
  const voice = voices.find((v) => v.lang.toLowerCase().startsWith(speech.slice(0, 2)));
  if (voice) u.voice = voice;
  u.onend = () => resolve(voices.length === 0 || Boolean(voice));
  u.onerror = () => resolve(false);
  speechSynthesis.speak(u);
});

// ---------- Pages and sidebar ----------
function route() {
  const name = location.hash.replace("#/", "") || "home";
  const page = PAGES.includes(name) ? name : "home";
  PAGES.forEach((p) => { $("page-" + p).hidden = p !== page; });
  document.querySelectorAll("#sidebar a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#/" + page));
  $("sidebar").classList.remove("open");
  window.scrollTo(0, 0);
  if (page === "medicine") Med.show();
}

function setUser(token, user) {
  BhashaAPI.token = token;
  App.user = user;
  try { sessionStorage.setItem("bhasha-auth", JSON.stringify({ token, user })); } catch (e) { /* ignore */ }
  $("who").textContent = user ? `Signed in: ${user.name}` : "Not signed in";
  $("authBtn").textContent = user ? "Log out" : "Log in";
  if (!location.hash.includes("medicine")) return;
  Med.show();
}

async function doAuth(kind) {
  try {
    const data = await BhashaAPI.call("/auth/" + kind, "POST", { name: $("aName").value, pin: $("aPin").value });
    $("authDlg").close();
    $("aPin").value = "";
    setUser(data.token, data.user);
  } catch (err) {
    $("aErr").textContent = err.message;
  }
}
App.openLogin = () => { $("aErr").textContent = ""; $("authDlg").showModal(); };

// ---------- Speak page ----------
const setText = (node, text, placeholder) => { node.textContent = text || placeholder; node.classList.toggle("muted", !text); };
function notice(msg) { $("notice").textContent = msg; $("notice").hidden = !msg; }
function setState(state, msg) {
  document.body.dataset.state = state;
  $("micBtn").setAttribute("aria-pressed", String(state === "listening"));
  if (msg) $("micStatus").textContent = msg;
}

const VOICE_ERRORS = {
  "not-allowed": "The microphone is blocked. Allow it in your browser and try again.",
  "no-speech": "I did not hear anything. Tap the mic and try again.",
  "audio-capture": "No microphone was found.",
  network: "Voice recognition needs an internet connection.",
  "not-supported": "Open Bhasha in Google Chrome or Microsoft Edge to use the microphone.",
};

function startListening() {
  speechSynthesis.cancel();
  voiceError = false;
  $("emergency").hidden = true;
  notice("");
  setText($("heard"), "", "Listening…");
  setText($("said"), "", "The translation appears here and is spoken aloud");
  setState("listening", "Listening… speak now");
  listener.start({
    lang: lang($("fromLang").value).speech,
    onInterim: (t) => setText($("heard"), t, "Listening…"),
    onError: (code) => {
      if (code === "aborted") return;
      voiceError = true;
      setState("idle", VOICE_ERRORS[code] || `Microphone problem (${code}).`);
    },
    onEnd: (text) => {
      if (voiceError) return;
      if (!text) return setState("idle", "I did not catch that. Tap the mic and try again.");
      translateAndSpeak(text);
    },
  });
}

async function translateAndSpeak(text) {
  const from = $("fromLang").value;
  const to = $("toLang").value;
  setText($("heard"), text, "");
  setState("working", "Translating…");
  try {
    const result = await BhashaAPI.translate(text, from, to);
    setText($("said"), result.translation, "");
    $("emergency").hidden = !result.emergency;
    setState("working", "Speaking…");
    const spoke = await App.speak(result.translation, to);
    setState("idle", spoke ? "Tap the mic to speak again" : "Done. This device has no voice for that language, so read the text.");
  } catch (err) {
    setState("idle", "Something went wrong. Tap the mic to try again.");
    notice(err.message);
  }
}

function onMic() {
  const state = document.body.dataset.state;
  if (state === "listening") listener.stop();
  else if (state === "idle") startListening();
}

// ---------- Setup ----------
function fillLanguages() {
  ["fromLang", "toLang", "setLang"].forEach((id) => {
    $(id).replaceChildren(...App.languages.map((l) => { const o = el("option", "", l.name); o.value = l.code; return o; }));
  });
  $("fromLang").value = App.lang;
  $("toLang").value = App.lang === "en" ? "hi" : "en";
  $("setLang").value = App.lang;
}

function bind() {
  window.addEventListener("hashchange", route);
  $("menuBtn").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  $("scrollBtn").addEventListener("click", () => $("options").scrollIntoView({ behavior: "smooth" }));
  $("micBtn").addEventListener("click", onMic);
  $("swapBtn").addEventListener("click", () => { const f = $("fromLang").value; $("fromLang").value = $("toLang").value; $("toLang").value = f; });
  $("setLang").addEventListener("change", () => { App.lang = $("setLang").value; store.set("bhasha-lang", App.lang); $("fromLang").value = App.lang; });
  $("authBtn").addEventListener("click", () => {
    if (App.user) { setUser(null, null); Med.show(); } else App.openLogin();
  });
  $("loginBtn").addEventListener("click", () => doAuth("login"));
  $("signupBtn").addEventListener("click", () => doAuth("register"));
  $("authClose").addEventListener("click", () => $("authDlg").close());
}

async function init() {
  if (SPLINE_SCENE_URL.trim()) $("heroFrame").src = SPLINE_SCENE_URL.trim();
  bind();
  try {
    const saved = JSON.parse(sessionStorage.getItem("bhasha-auth") || "null");
    if (saved) setUser(saved.token, saved.user);
  } catch (e) { /* ignore */ }

  if (location.protocol === "file:") {
    notice("Open http://localhost:3000 in your browser. Do not open this file directly.");
  }
  try {
    const status = await BhashaAPI.status();
    App.languages = status.languages;
    fillLanguages();
    if (!status.keySet) notice(status.message);
  } catch (err) {
    notice(err.message);
  }
  if (!listener.supported) { $("micBtn").disabled = true; notice(VOICE_ERRORS["not-supported"]); }
  route();
}

init();
