# Bhasha

**Just speak. Bhasha does the rest.**

Bhasha is a voice-only interpreter for Indian languages, built for the hackathon. A person taps one button, speaks in their own language, and the other person hears the translation spoken aloud. There is no typing. It is made for conversations such as a patient talking to a doctor.

## Run it (one command)

You need [Docker](https://www.docker.com/) installed.

```bash
docker compose up --build
```

Then open **http://localhost:3000** in **Google Chrome or Microsoft Edge** and allow the microphone.

The app starts without any keys or `.env` file.

## Optional key

`GOOGLE_TRANSLATE_API_KEY` gives better translations. Without it Bhasha uses a free translator for short sentences and shows a "key not set" message on screen.

```bash
# Mac/Linux
GOOGLE_TRANSLATE_API_KEY=your_key docker compose up --build
```

See `backend/.env.example` for all settings.

## How it works

1. The browser listens with the Web Speech API (speech to text).
2. The Node.js backend translates the sentence.
3. The browser speaks the translation (text to speech).
4. If an English sentence mentions words like "chest pain", a red emergency banner appears.

## 3D design

The home screen can show a Spline 3D scene. Paste your public Spline link into `SPLINE_SCENE_URL` at the top of `frontend/js/app.js`.

## Tech

Node.js, Express, plain HTML/CSS/JavaScript, Docker.

## About earlier work

The idea was first explored in an earlier prototype called MediVaani. All code in this repository was newly written during the hackathon.

## Limits

- Voice recognition needs an internet connection and works best in Chrome or Edge.
- Not every device has a voice for every Indian language. If none exists, the text is still shown.
- Bhasha is not medical advice.

## Demo login
Medicine page: sign up as a patient, then verify a medicine with doctor name 'Dr Demo' and PIN 1234.
