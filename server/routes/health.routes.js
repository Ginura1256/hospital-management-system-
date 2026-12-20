const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];

router.get("/", (_req, res) => {
  res.json({
    success: true,
    status: "ok",
    db: DB_STATES[mongoose.connection.readyState] ?? "unknown",
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
