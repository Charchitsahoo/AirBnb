// Fills in the fields added in Phase 2 on listings saved before it: node init/migrate-phase-2.js
// It only touches fields that are missing (or the old broken default image), so it is safe to run twice.
const { connectDB, disconnectDB } = require("../config/db");
const { DEFAULT_CATEGORY, DEFAULT_IMAGE_URL } = require("../utils/listingOptions");
const initData = require("./data.js");
const Listing = require("../models/listing.js");

const missing = { $exists: false };

const migrate = async () => {
    await connectDB();
    // Listing.collection skips Mongoose, which would otherwise change updatedAt on every listing
    const listings = Listing.collection;

    // Sample listings get their real category, everything else gets the default
    await listings.bulkWrite(
        initData.data.map(({ title, category }) => ({
            updateMany: { filter: { title, category: missing }, update: { $set: { category } } },
        }))
    );
    await listings.updateMany({ category: missing }, { $set: { category: DEFAULT_CATEGORY } });

    // A MongoDB _id contains the time it was created
    await listings.updateMany({ createdAt: missing }, [{ $set: { createdAt: { $toDate: "$_id" } } }]);
    await listings.updateMany({ updatedAt: missing }, [{ $set: { updatedAt: "$createdAt" } }]);

    // The old default image was a search page, not an image
    await listings.updateMany(
        { "image.url": /^https:\/\/www\.bing\.com\/images\/search/ },
        { $set: { "image.url": DEFAULT_IMAGE_URL } }
    );

    console.log(`Migration finished: ${await listings.countDocuments()} listings are up to date`);
};

migrate()
  .catch((err) => {
    console.error("Migration failed:", err.message);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
