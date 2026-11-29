// Talks to the Bhasha backend. The token is set after login.
const BhashaAPI = {
  token: null,

  async call(path, method = "GET", body) {
    let response;
    try {
      response = await fetch("/api" + path, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(this.token ? { Authorization: "Bearer " + this.token } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      throw new Error("Cannot reach the Bhasha server. Is it running?");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Something went wrong.");
    return data;
  },

  status() { return this.call("/status"); },
  translate(text, from, to) { return this.call("/translate", "POST", { text, from, to }); },
};
