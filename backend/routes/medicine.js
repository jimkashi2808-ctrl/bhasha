// Login + medicine records. Data is kept in backend/data (a simple JSON file + image files).
const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const router = express.Router();
const DIR = path.join(__dirname, "..", "data");
const IMG = path.join(DIR, "images");
const DB = path.join(DIR, "db.json");
const TIMES = ["morning", "afternoon", "evening", "night"];
const FOOD = ["before food", "after food", "with food", "any time"];

fs.mkdirSync(IMG, { recursive: true });
let db = { users: [], sessions: {}, medicines: [] };
try { db = JSON.parse(fs.readFileSync(DB, "utf8")); } catch (err) { /* first run */ }
const save = () => fs.writeFileSync(DB, JSON.stringify(db));

const hash = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString("hex");
const findUser = (name) => db.users.find((u) => u.name.toLowerCase() === String(name || "").trim().toLowerCase());
const pinOk = (u, pin) => Boolean(u) && crypto.timingSafeEqual(Buffer.from(hash(pin, u.salt)), Buffer.from(u.hash));

function addUser(name, pin, role) {
  const salt = crypto.randomBytes(8).toString("hex");
  const user = { id: crypto.randomUUID(), name, role, salt, hash: hash(pin, salt) };
  db.users.push(user);
  return user;
}

// Demo doctor so judges can test verification. Change the PIN with DEMO_DOCTOR_PIN.
if (!db.users.some((u) => u.role === "doctor")) {
  addUser("Dr Demo", process.env.DEMO_DOCTOR_PIN || "1234", "doctor");
  save();
}

function startSession(user, res) {
  const token = crypto.randomBytes(16).toString("hex");
  db.sessions[token] = user.id;
  save();
  res.json({ token, user: { name: user.name, role: user.role } });
}

function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  const user = db.users.find((u) => u.id === db.sessions[token]);
  if (!user) return res.status(401).json({ error: "Please log in first." });
  req.user = user;
  next();
}

// Only patients can sign up. Doctor accounts are created by the team, never by visitors.
router.post("/auth/register", (req, res) => {
  const { name, pin } = req.body || {};
  const clean = String(name || "").trim();
  if (clean.length < 2 || !/^\d{4,6}$/.test(String(pin))) {
    return res.status(400).json({ error: "Enter a name and a 4 to 6 digit PIN." });
  }
  if (findUser(clean)) return res.status(409).json({ error: "That name is already taken." });
  startSession(addUser(clean, pin, "patient"), res);
});

router.post("/auth/login", (req, res) => {
  const user = findUser((req.body || {}).name);
  if (!pinOk(user, (req.body || {}).pin)) return res.status(401).json({ error: "Wrong name or PIN." });
  startSession(user, res);
});

const publicMed = (m) => ({
  id: m.id, name: m.name, dose: m.dose, times: m.times, food: m.food, note: m.note,
  image: m.image ? "/media/" + m.image : null,
  verified: m.verified, verifiedBy: m.verifiedBy, verifiedAt: m.verifiedAt,
});

function ownMed(req, res) {
  const med = db.medicines.find((m) => m.id === req.params.id && m.owner === req.user.id);
  if (!med) res.status(404).json({ error: "Medicine not found." });
  return med;
}

router.get("/medicines", auth, (req, res) => {
  res.json(db.medicines.filter((m) => m.owner === req.user.id).map(publicMed));
});

router.post("/medicines", auth, (req, res) => {
  const b = req.body || {};
  const times = Array.isArray(b.times) ? b.times.filter((t) => TIMES.includes(t)) : [];
  if (!String(b.name || "").trim() || times.length === 0) {
    return res.status(400).json({ error: "Add the medicine name and at least one time of day." });
  }
  let image = null;
  const match = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(b.image || "");
  if (match) {
    image = crypto.randomUUID() + "." + (match[1] === "jpeg" ? "jpg" : match[1]);
    fs.writeFileSync(path.join(IMG, image), Buffer.from(match[2], "base64"));
  }
  const med = {
    id: crypto.randomUUID(), owner: req.user.id,
    name: String(b.name).trim().slice(0, 80), dose: String(b.dose || "").trim().slice(0, 60),
    times, food: FOOD.includes(b.food) ? b.food : "any time",
    note: String(b.note || "").trim().slice(0, 200), image, verified: false,
  };
  db.medicines.push(med);
  save();
  res.status(201).json(publicMed(med));
});

// The doctor types their own name and PIN. After this the record is locked for good.
router.post("/medicines/:id/verify", auth, (req, res) => {
  const med = ownMed(req, res);
  if (!med) return;
  if (med.verified) return res.status(409).json({ error: "Already verified." });
  const doctor = findUser((req.body || {}).doctorName);
  if (!doctor || doctor.role !== "doctor" || !pinOk(doctor, (req.body || {}).doctorPin)) {
    return res.status(403).json({ error: "Doctor name or PIN is wrong." });
  }
  med.verified = true;
  med.verifiedBy = doctor.name;
  med.verifiedAt = new Date().toISOString();
  save();
  res.json(publicMed(med));
});

router.delete("/medicines/:id", auth, (req, res) => {
  const med = ownMed(req, res);
  if (!med) return;
  if (med.verified) return res.status(403).json({ error: "A doctor has verified this. It can no longer be changed." });
  db.medicines = db.medicines.filter((m) => m !== med);
  save();
  res.json({ ok: true });
});

module.exports = router;
