/**
 * Employee Daily Tool Installation Tracker — API server.
 */
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { initSchema } = require("./db");
const publicRoutes = require("./routes/public");
const adminRoutes = require("./routes/admin");

// Make sure the schema exists even if init-db was not run.
initSchema();

const app = express();
const PORT = process.env.PORT || 4000;

const origins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim());

app.use(cors({ origin: origins }));
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.use("/api", publicRoutes);
app.use("/api/admin", adminRoutes);

// Fallback error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || "Server error" });
});

app.listen(PORT, () => {
  console.log(`✅ API server running at http://localhost:${PORT}`);
});
