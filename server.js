// Entry point: connects to the database, then starts the web server.
const app = require("./app");
const { PORT, NODE_ENV } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");

async function startServer() {
  try {
    await connectDB();
  } catch (err) {
    console.error("Could not connect to MongoDB:", err.message);
    process.exit(1);
  }

  const server = app.listen(PORT, (err) => {
    if (err) {
      console.error("Could not start the server:", err.message);
      process.exit(1);
    }
    console.log(`Server is listening on http://localhost:${PORT} (${NODE_ENV})`);
  });

  // Ctrl+C or a stop request from the host: finish open requests, then close the database
  const shutDown = () => {
    console.log("Shutting down...");
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.once("SIGINT", shutDown);
  process.once("SIGTERM", shutDown);
}

startServer();
