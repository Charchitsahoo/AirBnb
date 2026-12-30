// Gives every listing that has no owner to one account that you choose:
//   node init/assign-owner.js you@example.com
// Listings that already have an owner are never changed. Without this, listings from
// before accounts existed can still be viewed, but nobody can edit or delete them.
const { connectDB, disconnectDB } = require("../config/db");
const Listing = require("../models/listing.js");
const User = require("../models/user.js");

const assignOwner = async (email) => {
    if (!email) throw new Error("Add the email of the new owner: node init/assign-owner.js you@example.com");
    await connectDB();

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) throw new Error("No account has that email. Register it on the website first.");

    const result = await Listing.updateMany({ owner: null }, { owner: user._id });
    console.log(`${result.modifiedCount} listings now belong to ${user.username}`);
};

assignOwner(process.argv[2])
  .catch((err) => {
    console.error("Could not assign the listings:", err.message);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
