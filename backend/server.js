// Bhasha backend: website files, translation API, login and medicine records.
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "8mb" })); // medicine photos arrive as small images
app.use("/api", require("./routes/api"));
app.use("/api", require("./routes/medicine"));
app.use("/media", express.static(path.join(__dirname, "data", "images")));
app.use(express.static(path.join(__dirname, "..", "frontend")));

app.use((req, res) => res.status(404).json({ error: "Not found" }));
app.use((err, req, res, next) => {
  console.error("Unexpected error:", err.message);
  res.status(500).json({ error: "Something went wrong on the server." });
});

app.listen(PORT, "0.0.0.0", () => console.log(`Bhasha is running on http://localhost:${PORT}`));
