const dns = require("dns");
const mongoose = require("mongoose");

// A mongodb+srv:// address (MongoDB Atlas) is found through a DNS SRV lookup,
// which Node performs itself with the DNS servers the system reports. Some
// Windows machines report 127.0.0.1, where a VPN, proxy or filtering tool
// once ran a DNS service that is no longer there, so every lookup is refused
// ("querySrv ECONNREFUSED") even though the browser and nslookup work fine.
//
// DNS_SERVERS overrides that for this process only, e.g. "8.8.8.8,1.1.1.1".
// Optional and off by default: a host whose DNS works (Render) leaves it unset.
function applyDnsOverride() {
  const servers = (process.env.DNS_SERVERS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (servers.length) dns.setServers(servers);
}

async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error("MONGO_URI is not set");
  }

  applyDnsOverride();

  mongoose.connection.on("disconnected", () => {
    console.warn("MongoDB disconnected");
  });

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}

module.exports = { connectDB };
