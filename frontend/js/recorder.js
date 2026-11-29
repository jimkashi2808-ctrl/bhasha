// Listens to the microphone and turns speech into text (browser Web Speech API).
class VoiceListener {
  constructor() {
    this.Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.supported = Boolean(this.Recognition);
    this.recognition = null;
  }

  // options: { lang, onInterim(text), onError(code), onEnd(finalText) }
  start({ lang, onInterim, onError, onEnd }) {
    if (!this.supported) {
      onError("not-supported");
      onEnd("");
      return;
    }

    const recognition = new this.Recognition();
    recognition.lang = lang;
    recognition.interimResults = true; // show words while the person is still speaking
    recognition.continuous = false; // stop after one sentence
    recognition.maxAlternatives = 1;

    let finalText = "";

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += piece;
        else interim += piece;
      }
      onInterim(finalText + interim);
    };

    recognition.onerror = (event) => onError(event.error);
    recognition.onend = () => {
      this.recognition = null;
      onEnd(finalText.trim());
    };

    this.recognition = recognition;
    try {
      recognition.start();
    } catch (err) {
      this.recognition = null;
      onError("start-failed");
      onEnd("");
    }
  }

  stop() {
    if (this.recognition) this.recognition.stop();
  }
}
