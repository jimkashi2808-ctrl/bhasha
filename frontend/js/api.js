// Small helpers that talk to the Bhasha backend.
const BhashaAPI = {
  async status() {
    const response = await fetch("/api/status");
    if (!response.ok) throw new Error("Server is not reachable.");
    return response.json();
  },

  async translate(text, from, to) {
    let response;
    try {
      response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, from, to }),
      });
    } catch (err) {
      throw new Error("Cannot reach the Bhasha server. Is it running?");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Translation failed.");
    return data;
  },
};
