// Translation logic. Works with NO keys (free fallback) and gets better with a key.

const LANGUAGES = [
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

const MAX_TEXT_LENGTH = 450; // the free fallback accepts about 500 characters
const REQUEST_TIMEOUT_MS = 10000;

// Words that may mean a medical emergency (checked in English only).
const EMERGENCY_PATTERNS = [
  /chest (pain|tightness|pressure)/i,
  /(can't|cannot|can not|difficulty|trouble) breath/i,
  /short(ness)? of breath/i,
  /heavy bleeding|bleeding (a lot|heavily|won't stop)/i,
  /unconscious|passed out|fainted/i,
  /seizure|fits|convulsion/i,
  /stroke|face (is )?droop|slurred speech/i,
  /poison|overdose/i,
  /heart attack/i,
];

function getKey() {
  return (process.env.GOOGLE_TRANSLATE_API_KEY || "").trim();
}

function getProviderInfo() {
  if (getKey()) {
    return {
      provider: "google",
      keySet: true,
      message: "Using Google Translate.",
    };
  }
  return {
    provider: "free",
    keySet: false,
    message:
      "GOOGLE_TRANSLATE_API_KEY is not set. Using the free translator (short sentences, lower quality).",
  };
}

// fetch() with a time limit so a slow service never freezes the app.
async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// The free service sometimes returns things like &#39; instead of '.
function decodeEntities(text) {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

async function translateWithGoogle(text, from, to) {
  const url = `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(getKey())}`;
  const response = await fetchWithTimeout(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ q: text, source: from, target: to, format: "text" }),
  });
  if (!response.ok) throw new Error(`Google Translate error ${response.status}`);
  const data = await response.json();
  const translated = data?.data?.translations?.[0]?.translatedText;
  if (!translated) throw new Error("Google Translate returned nothing");
  return decodeEntities(translated);
}

async function translateWithFreeService(text, from, to) {
  const url =
    "https://api.mymemory.translated.net/get?q=" +
    encodeURIComponent(text) +
    `&langpair=${from}|${to}`;
  const response = await fetchWithTimeout(url);
  if (!response.ok) throw new Error(`Free translator error ${response.status}`);
  const data = await response.json();
  const translated = data?.responseData?.translatedText;
  if (Number(data?.responseStatus) !== 200 || !translated) {
    throw new Error("Free translator returned no result");
  }
  return decodeEntities(translated);
}

async function translate(text, from, to) {
  if (from === to) return { translation: text, provider: "none" };

  if (getKey()) {
    return { translation: await translateWithGoogle(text, from, to), provider: "google" };
  }
  return { translation: await translateWithFreeService(text, from, to), provider: "free" };
}

function detectEmergency(englishText) {
  if (!englishText) return false;
  return EMERGENCY_PATTERNS.some((pattern) => pattern.test(englishText));
}

module.exports = {
  LANGUAGES,
  MAX_TEXT_LENGTH,
  translate,
  detectEmergency,
  getProviderInfo,
};
