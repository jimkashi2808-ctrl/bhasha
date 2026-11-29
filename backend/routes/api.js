// All API routes for Bhasha live here.
const express = require("express");
const {
  LANGUAGES,
  MAX_TEXT_LENGTH,
  translate,
  detectEmergency,
  getProviderInfo,
} = require("../services/translator");

const router = express.Router();

// Quick check that the server is alive (used by Docker or judges).
router.get("/health", (req, res) => {
  res.json({ ok: true, app: "Bhasha" });
});

// Tells the frontend which languages exist and which translator is active.
router.get("/status", (req, res) => {
  res.json({
    app: "Bhasha",
    languages: LANGUAGES,
    maxTextLength: MAX_TEXT_LENGTH,
    ...getProviderInfo(),
  });
});

// Translate one spoken sentence.
router.post("/translate", async (req, res) => {
  const { text, from, to } = req.body || {};
  const codes = LANGUAGES.map((lang) => lang.code);

  if (typeof text !== "string" || text.trim() === "") {
    return res.status(400).json({ error: "No speech text was received." });
  }
  if (!codes.includes(from) || !codes.includes(to)) {
    return res.status(400).json({ error: "Unsupported language." });
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return res.status(400).json({
      error: `Please speak in shorter sentences (under ${MAX_TEXT_LENGTH} characters).`,
    });
  }

  try {
    const cleanText = text.trim();
    const result = await translate(cleanText, from, to);

    // Emergency words are checked on the English side of the conversation.
    let englishText = "";
    if (from === "en") englishText = cleanText;
    else if (to === "en") englishText = result.translation;

    res.json({
      translation: result.translation,
      provider: result.provider,
      emergency: detectEmergency(englishText),
    });
  } catch (err) {
    console.error("Translate failed:", err.message);
    res.status(502).json({
      error: "Translation service is not reachable right now. Please try again.",
    });
  }
});

module.exports = router;
