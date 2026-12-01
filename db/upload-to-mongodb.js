const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");

require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";
const MONGODB_DB = process.env.MONGODB_DB || "vglopixs";
const DATA_FILE = path.join(__dirname, "..", "database.json");
const COLLECTIONS = ["users", "profiles", "plans", "titles", "subscriptions", "watchlist", "devices", "thankYouEmails"];

function readDatabase() {
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function toMongoId(record) {
  const output = { ...record };
  if (output.id) output._id = output.id;
  return output;
}

async function replaceCollection(db, name, records) {
  const collection = db.collection(name);
  await collection.deleteMany({});
  if (records.length) await collection.insertMany(records.map(toMongoId), { ordered: false });
  console.log(`${name}: ${records.length} records uploaded`);
}

async function main() {
  const database = readDatabase();
  const client = new MongoClient(MONGODB_URI);
  await client.connect();

  try {
    const db = client.db(MONGODB_DB);

    for (const collection of COLLECTIONS) {
      await replaceCollection(db, collection, database[collection] || []);
    }

    await db.collection("settings").replaceOne(
      { _id: "settings" },
      { _id: "settings", ...(database.settings || {}) },
      { upsert: true }
    );
    console.log(`settings: uploaded`);
    console.log(`MongoDB upload complete: ${MONGODB_DB}`);
  } finally {
    await client.close();
  }
}

main().catch(error => {
  console.error("MongoDB upload failed:", error.message);
  process.exitCode = 1;
});
