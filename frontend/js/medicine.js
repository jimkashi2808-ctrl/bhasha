// Medicine page: add a medicine with a photo, doctor verifies it, then it is locked.
const TIME_WORDS = { morning: "in the morning", afternoon: "in the afternoon", evening: "in the evening", night: "at night" };
let verifyId = null;

function summary(m) {
  const when = m.times.map((t) => TIME_WORDS[t]).join(" and ");
  const food = m.food === "any time" ? "" : `, ${m.food}`;
  return `Take ${m.dose || "one dose"} of ${m.name} ${when}${food}. ${m.note || ""}`.trim();
}

// Shrinks the photo so it uploads fast.
function photoToData(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 800 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

// Click the medicine photo: show the doctor's instructions and read them aloud in the patient's language.
async function openMedicine(m) {
  const text = summary(m);
  $("medImg").src = m.image || "";
  $("medImg").hidden = !m.image;
  $("medTitle").textContent = m.verified ? `${m.name} (verified by ${m.verifiedBy})` : `${m.name} (waiting for doctor)`;
  $("medText").textContent = text;
  $("medTrans").textContent = "";
  $("medDlg").showModal();

  let spoken = text;
  let code = "en";
  if (App.lang !== "en") {
    try {
      spoken = (await BhashaAPI.translate(text, "en", App.lang)).translation;
      code = App.lang;
      $("medTrans").textContent = spoken;
    } catch (err) { /* keep English */ }
  }
  $("medPlay").onclick = () => App.speak(spoken, code);
  App.speak(spoken, code);
}

function card(m) {
  const box = el("article", "card med");
  const thumb = el("button", "thumb", m.image ? "" : "Tap for instructions");
  thumb.type = "button";
  thumb.setAttribute("aria-label", `Hear instructions for ${m.name}`);
  if (m.image) thumb.style.backgroundImage = `url("${m.image}")`;
  thumb.addEventListener("click", () => openMedicine(m));

  const body = el("div", "body");
  body.append(el("strong", "", m.name), el("span", "muted", summary(m)));
  body.append(el("span", m.verified ? "badge" : "badge wait", m.verified ? `Verified by ${m.verifiedBy}. Locked.` : "Waiting for doctor"));

  if (!m.verified) {
    const row = el("div", "row");
    const verify = el("button", "btn primary", "Verify with doctor");
    verify.type = "button";
    verify.addEventListener("click", () => { verifyId = m.id; $("dErr").textContent = ""; $("verDlg").showModal(); });
    const del = el("button", "btn", "Delete");
    del.type = "button";
    del.addEventListener("click", async () => {
      try { await BhashaAPI.call("/medicines/" + m.id, "DELETE"); Med.show(); } catch (err) { $("medErr").textContent = err.message; }
    });
    row.append(verify, del);
    body.append(row);
  }
  box.append(thumb, body);
  return box;
}

const Med = {
  async show() {
    const signedIn = Boolean(App.user);
    $("medGate").hidden = signedIn;
    $("medApp").hidden = !signedIn;
    if (!signedIn) return;
    try {
      const list = await BhashaAPI.call("/medicines");
      $("medList").replaceChildren(...list.map(card));
    } catch (err) {
      $("medErr").textContent = err.message;
    }
  },
};

$("gateBtn").addEventListener("click", App.openLogin);
$("medClose").addEventListener("click", () => { speechSynthesis.cancel(); $("medDlg").close(); });
$("dClose").addEventListener("click", () => $("verDlg").close());

$("dOk").addEventListener("click", async () => {
  try {
    await BhashaAPI.call(`/medicines/${verifyId}/verify`, "POST", { doctorName: $("dName").value, doctorPin: $("dPin").value });
    $("dPin").value = "";
    $("verDlg").close();
    Med.show();
  } catch (err) {
    $("dErr").textContent = err.message;
  }
});

$("medForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("medErr").textContent = "";
  try {
    const file = $("mPhoto").files[0];
    await BhashaAPI.call("/medicines", "POST", {
      name: $("mName").value,
      dose: $("mDose").value,
      times: [...document.querySelectorAll("input[name=t]:checked")].map((c) => c.value),
      food: $("mFood").value,
      note: $("mNote").value,
      image: file ? await photoToData(file) : null,
    });
    $("medForm").reset();
    Med.show();
  } catch (err) {
    $("medErr").textContent = err.message;
  }
});
