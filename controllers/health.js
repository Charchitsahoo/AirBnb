const mongoose = require("mongoose");

const CONNECTED = 1;

// GET /health: Render asks this every few seconds. It says nothing about the settings.
function health(req, res) {
  const isConnected = mongoose.connection.readyState === CONNECTED;
  res
    .status(isConnected ? 200 : 503)
    .set("Cache-Control", "no-store")
    .json({ status: isConnected ? "ok" : "unavailable", database: isConnected ? "connected" : "disconnected" });
}

module.exports = health;
