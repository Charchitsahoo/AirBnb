// Chooses who can be a host. Nobody can do this on the website.
//   node init/set-host.js                             lists the hosts
//   node init/set-host.js friend@example.com          makes this account a host
//   node init/set-host.js friend@example.com --remove makes it a guest again
const { connectDB, disconnectDB } = require("../config/db");
const Booking = require("../models/booking");
const Listing = require("../models/listing");
const User = require("../models/user");

async function listHosts() {
  const hosts = await User.find({ accountType: "host" }).sort({ username: 1 });
  console.log(hosts.length > 0 ? "Hosts:" : "There are no hosts yet.");
  for (const host of hosts) console.log(`  ${host.username} (${host.email})`);
}

async function setHost(email, accountType) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) throw new Error("No account has that email. The person has to register on the website first.");

  // Without a host's account, nobody could look after these any more
  if (accountType === "guest") {
    const [listings, bookings] = await Promise.all([
      Listing.countDocuments({ owner: user._id }),
      Booking.countDocuments({ host: user._id, status: { $in: ["pending", "confirmed"] } }),
    ]);
    if (listings > 0 || bookings > 0) {
      throw new Error(`${user.username} still has ${listings} listings and ${bookings} open bookings.`);
    }
  }

  await User.updateOne({ _id: user._id }, { accountType });
  console.log(`${user.username} is now a ${accountType}.`);
}

async function run([email, option]) {
  if (option && option !== "--remove") throw new Error(`Unknown option: ${option}`);
  await connectDB();
  if (email) await setHost(email, option ? "guest" : "host");
  else await listHosts();
}

run(process.argv.slice(2))
  .catch((err) => {
    console.error("Nothing was changed:", err.message);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
