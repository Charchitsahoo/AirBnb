// Loads the sample listings: node init/index.js
// If the database already has listings, they are only replaced with: node init/index.js --force
// That also deletes their reviews.
const { connectDB, disconnectDB } = require("../config/db");
const initData = require("./data.js");
const Listing = require("../models/listing.js");
const Review = require("../models/review.js");

const initDB = async () => {
    await connectDB();

    const existing = await Listing.countDocuments();
    if (existing > 0 && !process.argv.includes("--force")) {
        console.log(`Nothing changed: the database already has ${existing} listings.`);
        console.log("To delete them and load the samples, run: node init/index.js --force");
        return;
    }

    await Listing.deleteMany({});
    await Review.deleteMany({});
    await Listing.insertMany(initData.data);
    console.log("Data was initialized");
};

initDB()
  .catch((err) => {
    console.error("Could not load the sample data:", err.message);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
