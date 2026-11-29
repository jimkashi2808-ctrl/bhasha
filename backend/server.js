// Bhasha backend: serves the frontend and a small translation API.
require("dotenv").config(); // works even when there is no .env file

const express = require("express");
const cors = require("cors");
const path = require("path");
const apiRoutes = require("./routes/api");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "100kb" }));

// API first, then the website files.
app.use("/api", apiRoutes);
app.use(express.static(path.join(__dirname, "..", "frontend")));

// Anything else: a clear "not found" message.
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Last safety net so one bad request never crashes the server.
app.use((err, req, res, next) => {
  console.error("Unexpected error:", err.message);
  res.status(500).json({ error: "Something went wrong on the server." });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Bhasha is running on http://localhost:${PORT}`);
});
