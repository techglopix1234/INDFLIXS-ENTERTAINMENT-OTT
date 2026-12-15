const express = require("express");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const path = require("path");

try {
  require("dotenv").config();
} catch {
  /* dotenv is optional in deployed environments */
}

let nodemailer = null;
try {
  nodemailer = require("nodemailer");
} catch {
  nodemailer = null;
}

let MongoClient = null;
try {
  ({ MongoClient } = require("mongodb"));
} catch {
  MongoClient = null;
}

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || "";
const MONGODB_DB = process.env.MONGODB_DB || "indflixs";
const MONGO_COLLECTIONS = ["users", "profiles", "plans", "titles", "subscriptions", "watchlist", "continueWatching", "watchedVideos", "likes", "devices", "thankYouEmails"];
let mongoClientPromise = null;
let mongoSeedPromise = null;
const requestBuckets = new Map();

const DATA_FILE = path.join(__dirname, "database.json");
const DATA_BACKUP = path.join(__dirname, "database.json.bak");
const DATA_TEMP = path.join(__dirname, "database.json.tmp");
const UPLOAD_DIR = path.join(__dirname, "uploads");
const PHYSICAL_MOVIES_DIR = path.join(__dirname, "movies data");
const VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".m4v", ".mov"]);
const POSTER_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const PHYSICAL_TITLE_OVERRIDES = [
  { match: "", title: "", poster: "" },
];

function getPhysicalOverride(video) {
  const normalized = video.toLowerCase();
  return PHYSICAL_TITLE_OVERRIDES.find(item => normalized.includes(item.match.toLowerCase()));
}


function toWebPath(filePath) {
  return path.relative(__dirname, filePath).split(path.sep).join("/");
}

function cleanPhysicalTitle(fileName) {
  let name = path.basename(fileName);
  while (path.extname(name)) name = path.basename(name, path.extname(name));

  const cleaned = name
    .replace(/^YTDown_YouTube_/i, "")
    .replace(/_Media_[a-z0-9-]+/ig, "")
    .replace(/\bMedia\b/ig, "")
    .replace(/\bMV5[A-Z0-9@._-]+\b/ig, "")
    .replace(/\bV1\b|\bFMjpg\b|\bUX\d+\b/ig, "")
    .replace(/\b\d{3,4}p\b/ig, "")
    .replace(/[_-]+/g, " ")
    .replace(/[^a-z0-9, ]+/ig, " ")
    .replace(/\b(full|length|movie|official|video|hd|superhit|youtube|poster|cards?|new|film|2026)\b/ig, "")
    .replace(/\s+/g, " ")
    .trim();

  return cleaned.replace(/\b\w/g, letter => letter.toUpperCase()) || "INDFLIXS Movie";
}

function titleTokens(title) {
  return cleanPhysicalTitle(title).toLowerCase().split(/\s+/).filter(token => token.length > 3);
}

function scorePosterForVideo(video, poster) {
  const videoTokens = titleTokens(video);
  const posterTokens = titleTokens(poster);
  return posterTokens.reduce((score, token) => score + (videoTokens.some(videoToken => videoToken.includes(token) || token.includes(videoToken)) ? 1 : 0), 0);
}

function findBestPoster(video, posters, usedPosters, fallbackIndex) {
  let best = null;
  let bestScore = 0;
  posters.forEach(poster => {
    if (usedPosters.has(poster)) return;
    const score = scorePosterForVideo(video, poster);
    if (score > bestScore) {
      best = poster;
      bestScore = score;
    }
  });

  const selected = best || posters.find(poster => !usedPosters.has(poster)) || posters[fallbackIndex] || posters[0];
  if (selected) usedPosters.add(selected);
  return selected;
}

function isUsefulPhysicalTitle(title) {
  return title && title !== "INDFLIXS Movie" && !/^Media\b/i.test(title) && !/^[a-z0-9]{7,}$/i.test(title.replace(/\s+/g, ""));
}

function listFilesDeep(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(dir, entry.name);
    return entry.isDirectory() ? listFilesDeep(fullPath) : [fullPath];
  });
}

function getPhysicalTitles() {
  return [];
}

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-z0-9.\-_]/gi, "-").toLowerCase();
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024
  }
});

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use(cors({ origin: true, credentials: false }));
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(UPLOAD_DIR));
app.use(express.static(__dirname));

function rateLimit({ windowMs, max }) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${req.ip || req.socket.remoteAddress || "unknown"}:${req.path}`;
    const current = requestBuckets.get(key);
    const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + windowMs } : current;
    bucket.count += 1;
    requestBuckets.set(key, bucket);
    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(Math.max(0, max - bucket.count)));
    if (bucket.count > max) {
      res.setHeader("Retry-After", String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({ error: "Too many attempts. Please try again later." });
    }
    next();
  };
}

const loginRateLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 10 });

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function validateAccountInput(req, res, next) {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim();
  if (!name || name.length > 80) return res.status(400).json({ error: "A valid name is required." });
  if (!isValidEmail(email) || email.length > 160) return res.status(400).json({ error: "A valid email is required." });
  next();
}

function defaultDatabase() {
  return {
    users: [],
    profiles: [
      { id: "profile_guest", email: "guest@indflixs.local", name: "Guest", avatar: "Happy", isKids: false, createdAt: new Date().toISOString() },
      { id: "profile_kids", email: "guest@indflixs.local", name: "Kids", avatar: "Star", isKids: true, createdAt: new Date().toISOString() }
    ],
    plans: [
      { id: "plan_1_month", name: "1 Month", price: 79, durationDays: 30, devices: 1 },
      { id: "plan_3_months", name: "3 Months", price: 249, durationDays: 90, devices: 2 },
      { id: "plan_1_year", name: "1 Year", price: 799, durationDays: 365, devices: 4 }
    ],
    titles: [],
    subscriptions: [],
    watchlist: [],
        continueWatching: [],
    watchedVideos: [],
    likes: [],
settings: {
      compactMode: false,
      parentalLock: false,
      language: "English",
      helpCenterEnabled: true
    },
    devices: [
      { id: "device_current", name: "Chrome Browser on Windows", type: "browser", lastUsed: "Today", current: true },
      { id: "device_mobile", name: "Mobile Phone", type: "mobile", lastUsed: "11 Days Ago", current: false },
      { id: "device_web", name: "Web Browser", type: "browser", lastUsed: "Today", current: false }
    ]
  };
}

function normalizeDatabase(db) {
  const def = defaultDatabase();
  if (!db || typeof db !== "object") return def;

  const out = { ...def, ...db };
  out.users = Array.isArray(db.users) ? db.users : def.users;
  out.profiles = Array.isArray(db.profiles) ? db.profiles : def.profiles;
  out.plans = Array.isArray(db.plans) && db.plans.length ? db.plans : def.plans;
  out.titles = Array.isArray(db.titles) ? db.titles : def.titles;
  out.subscriptions = Array.isArray(db.subscriptions) ? db.subscriptions : def.subscriptions;
  out.watchlist = Array.isArray(db.watchlist) ? db.watchlist : def.watchlist;
    out.continueWatching = Array.isArray(db.continueWatching) ? db.continueWatching : def.continueWatching;
  out.watchedVideos = Array.isArray(db.watchedVideos) ? db.watchedVideos : def.watchedVideos;
  out.likes = Array.isArray(db.likes) ? db.likes : def.likes;
out.devices = Array.isArray(db.devices) ? db.devices : def.devices;
  out.thankYouEmails = Array.isArray(db.thankYouEmails) ? db.thankYouEmails : [];
  out.settings = { ...def.settings, ...(typeof db.settings === "object" && db.settings ? db.settings : {}) };
  return out;
}

function cleanText(value, fallback = "") {
  const text = value == null ? "" : String(value);
  const trimmed = text.trim();
  return trimmed || fallback;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isMongoEnabled() {
  return Boolean(MONGODB_URI && MongoClient);
}

async function getMongoDb() {
  if (!isMongoEnabled()) return null;
  if (!mongoClientPromise) {
    mongoClientPromise = new MongoClient(MONGODB_URI).connect();
  }
  const client = await mongoClientPromise;
  return client.db(MONGODB_DB);
}

function toMongoId(record) {
  if (!record || typeof record !== "object") return record;
  const out = { ...record };
  if (out.id) out._id = out.id;
  return out;
}

function fromMongoId(record) {
  if (!record || typeof record !== "object") return record;
  const { _id, ...out } = record;
  if (!out.id && _id) out.id = String(_id);
  return out;
}

async function seedMongoDb(db) {
  const seed = defaultDatabase();
  await Promise.all(MONGO_COLLECTIONS.map(async collectionName => {
    const collection = db.collection(collectionName);
    const hasData = await collection.findOne();
    if (hasData) return;
    const records = seed[collectionName] || [];
    if (records.length) await collection.insertMany(records.map(toMongoId), { ordered: false });
  }));

  const settings = db.collection("settings");
  const hasSettings = await settings.findOne({ _id: "settings" });
  if (!hasSettings) await settings.insertOne({ _id: "settings", ...seed.settings });
}

async function readDbAsync() {
  const mongoDb = await getMongoDb();
  if (!mongoDb) return readDb();

  if (!mongoSeedPromise) mongoSeedPromise = seedMongoDb(mongoDb);
  await mongoSeedPromise;

  const database = {};
  await Promise.all(MONGO_COLLECTIONS.map(async collectionName => {
    database[collectionName] = (await mongoDb.collection(collectionName).find({}).toArray()).map(fromMongoId);
  }));
  const settings = await mongoDb.collection("settings").findOne({ _id: "settings" });
  database.settings = settings ? fromMongoId(settings) : {};
  delete database.settings.id;

  return normalizeDatabase(database);
}

async function writeDbAsync(database) {
  const normalized = normalizeDatabase(database);
  const mongoDb = await getMongoDb();
  if (!mongoDb) {
    writeDb(normalized);
    return;
  }

  await Promise.all(MONGO_COLLECTIONS.map(async collectionName => {
    const collection = mongoDb.collection(collectionName);
    await collection.deleteMany({});
    const records = normalized[collectionName] || [];
    if (records.length) await collection.insertMany(records.map(toMongoId), { ordered: false });
  }));
  await mongoDb.collection("settings").replaceOne(
    { _id: "settings" },
    { _id: "settings", ...normalized.settings },
    { upsert: true }
  );
}

function parseDbJson(raw, label) {
  if (raw == null || raw === "") return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    console.error(`INDFLIXS: Invalid JSON in ${label}:`, error.message);
    return null;
  }
}

function readDb() {
  if (!fs.existsSync(DATA_FILE)) {
    const seed = defaultDatabase();
    writeDb(seed);
    return seed;
  }

  const raw = fs.readFileSync(DATA_FILE, "utf8");
  let db = parseDbJson(raw, "database.json");

  if (!db && fs.existsSync(DATA_BACKUP)) {
    const bakRaw = fs.readFileSync(DATA_BACKUP, "utf8");
    db = parseDbJson(bakRaw, "database.json.bak");
    if (db) {
      console.warn("INDFLIXS: Restored database from database.json.bak");
      writeDb(normalizeDatabase(db));
      return normalizeDatabase(db);
    }
  }

  if (!db) {
    const brokenName = path.join(__dirname, `database.broken-${Date.now()}.json`);
    try {
      fs.renameSync(DATA_FILE, brokenName);
      console.error(`INDFLIXS: Unreadable database.json moved to ${path.basename(brokenName)} â€” open it in an editor to recover data if needed.`);
    } catch (error) {
      console.error("INDFLIXS: Could not quarantine broken database.json:", error.message);
    }
    const seed = defaultDatabase();
    writeDb(seed);
    return seed;
  }

  return normalizeDatabase(db);
}

function writeDb(database) {
  const payload = JSON.stringify(database, null, 2);
  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, "utf8");
      if (parseDbJson(raw, "database.json (pre-write backup)")) {
        fs.copyFileSync(DATA_FILE, DATA_BACKUP);
      }
    } catch (error) {
      console.warn("INDFLIXS: Pre-write backup skipped:", error.message);
    }
  }
  fs.writeFileSync(DATA_TEMP, payload, "utf8");
  try {
    fs.renameSync(DATA_TEMP, DATA_FILE);
  } catch (error) {
    if (error.code === "EPERM" || error.code === "EEXIST") {
      fs.copyFileSync(DATA_TEMP, DATA_FILE);
      try {
        fs.unlinkSync(DATA_TEMP);
      } catch (_) {
        /* ignore */
      }
    } else {
      throw error;
    }
  }
}

function buildLoginMail(user) {
  const name = cleanText(user.name, "User");
  const safeName = escapeHtml(name);
  const subject = "Congratulations from INDFLIXS";
  const message = `Congratulations ${name}! You have successfully logged in to INDFLIXS. Welcome to your premium OTT streaming space.`;
  const html = `
    <div style="font-family:Arial,sans-serif;background:#05070d;color:#f8fafc;padding:24px">
      <div style="max-width:560px;margin:auto;border:1px solid #f5d565;border-radius:10px;padding:24px;background:#10131f">
        <h1 style="color:#f5d565;margin:0 0 12px">Congratulations, ${safeName}!</h1>
        <p style="font-size:16px;line-height:1.6;margin:0 0 12px">You have successfully logged in to <strong>INDFLIXS</strong>.</p>
        <p style="font-size:15px;line-height:1.6;margin:0">Enjoy movies, series, short zone, romance streams, kids shows, and upcoming premium content.</p>
      </div>
    </div>
  `;

  return { subject, message, html };
}

async function deliverLoginMail(record) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const fromConfig = process.env.SMTP_FROM || user;
  const fromAddress = fromConfig
    ? (String(fromConfig).match(/<([^<>]+)>/)?.[1] || String(fromConfig)).trim()
    : "";
  const from = fromAddress ? "INDFLIXS <" + fromAddress + ">" : "";

  if (!nodemailer) {
    return { status: "queued-nodemailer-missing", detail: "Install nodemailer to send real email." };
  }

  if (!host || !from) {
    return { status: "queued-smtp-config-needed", detail: "Set SMTP_HOST and SMTP_FROM or SMTP_USER." };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user && pass ? { user, pass } : undefined
  });

  const info = await transporter.sendMail({
    from,
    to: record.email,
    subject: record.subject,
    text: record.message,
    html: record.html
  });

  return { status: "sent", providerMessageId: info.messageId };
}

async function saveLoginUser(database, body) {
  const email = cleanText(body.email);
  const now = new Date().toISOString();
  const existing = database.users.find(user => user.email === email);

  if (existing) {
    existing.name = cleanText(body.name, existing.name || "User");
    existing.phone = cleanText(body.phone, existing.phone || "");
    existing.lastLoginAt = now;
    return existing;
  }

  const user = {
    id: `user_${Date.now()}`,
    name: cleanText(body.name, "User"),
    email,
    phone: cleanText(body.phone),
    lastLoginAt: now,
    createdAt: now
  };
  database.users.push(user);
  return user;
}

async function createLoginMailRecord(body) {
  const mailCopy = buildLoginMail(body);
  const record = {
    id: `mail_${Date.now()}`,
    name: cleanText(body.name, "User"),
    email: cleanText(body.email),
    phone: cleanText(body.phone),
    subject: mailCopy.subject,
    message: mailCopy.message,
    html: mailCopy.html,
    status: "queued",
    createdAt: new Date().toISOString()
  };

  try {
    const delivery = await deliverLoginMail(record);
    record.status = delivery.status;
    record.providerMessageId = delivery.providerMessageId || "";
    record.deliveryNote = delivery.detail || "";
  } catch (error) {
    record.status = "queued-send-failed";
    record.deliveryNote = error.message;
  }

  return record;
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

app.get("/api/health", asyncRoute(async (req, res) => {
  res.json({
    ok: true,
    app: "INDFLIXS",
    database: isMongoEnabled() ? "mongodb" : "json-file",
    mail: nodemailer ? "nodemailer-ready" : "nodemailer-missing",
    time: new Date().toISOString()
  });
}));

app.get("/api/physical-titles", (req, res) => {
  res.json(getPhysicalTitles());
});

app.get("/api/titles", asyncRoute(async (req, res) => {
  const database = await readDbAsync();
  res.json(database.titles.map(title => ({
    ...title,
    title: String(title.title || ""),
    description: String(title.description || ""),
    desc: String(title.desc || title.description || "")
  })));
}));

function getPlaybackMetadata(body) {
  const metadata = {};
  const mediaPath = value => typeof value === "string" ? value.trim() : "";
  const qualities = Object.entries(body.qualities || {})
    .filter(([quality, src]) => /^[0-9]{3,4}p$/i.test(quality) && mediaPath(src))
    .map(([quality, src]) => [quality, mediaPath(src)]);
  if (qualities.length) metadata.qualities = Object.fromEntries(qualities);
  if (Array.isArray(body.captions)) {
    const captions = body.captions.filter(track => mediaPath(track?.src) && typeof track.language === "string")
      .map(track => ({ src: mediaPath(track.src), language: track.language.trim(), label: String(track.label || track.language).trim() }))
      .filter(track => /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(track.language));
    if (captions.length) metadata.captions = captions;
  }
  const start = Math.max(0, Number(body.introStart) || 0);
  const end = Number(body.introEnd);
  if (Number.isFinite(end) && end > start) {
    metadata.introStart = start;
    metadata.introEnd = end;
  }
  const seriesId = typeof body.seriesId === "string" ? body.seriesId.trim() : "";
  const season = Number(body.season || 1);
  const episode = Number(body.episode);
  if (seriesId && Number.isInteger(season) && season > 0 && Number.isInteger(episode) && episode > 0) {
    Object.assign(metadata, { seriesId, season, episode });
  }
  return metadata;
}

app.post("/api/titles", asyncRoute(async (req, res) => {
  const database = await readDbAsync();
  const title = {
    id: `title_${Date.now()}`,
    title: String(req.body.title || "").trim(),
    type: req.body.type || "movies",
    category: req.body.category || req.body.type || "movies",
    description: req.body.description || "",
    posterUrl: req.body.posterUrl || "",
    trailerUrl: req.body.trailerUrl || "",
    videoUrl: req.body.videoUrl || "",
    ...getPlaybackMetadata(req.body),
    isPremium: Boolean(req.body.isPremium),
    createdAt: new Date().toISOString()
  };
  database.titles.push(title);
  await writeDbAsync(database);
  res.status(201).json(title);
}));

app.post("/api/upload", upload.fields([{ name: "poster", maxCount: 1 }, { name: "video", maxCount: 1 }]), (req, res) => {
  const poster = req.files.poster?.[0];
  const video = req.files.video?.[0];
  res.status(201).json({
    posterUrl: poster ? `/uploads/${poster.filename}` : "",
    videoUrl: video ? `/uploads/${video.filename}` : ""
  });
});

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      error: error.code === "LIMIT_FILE_SIZE"
        ? "Upload is too large. Keep each file under 500 MB."
        : error.message
    });
  }

  next(error);
});

app.get("/api/plans", asyncRoute(async (req, res) => {
  res.json((await readDbAsync()).plans);
}));

app.get("/api/profiles", asyncRoute(async (req, res) => {
  res.json((await readDbAsync()).profiles || []);
}));

app.post("/api/profiles", validateAccountInput, asyncRoute(async (req, res) => {
  const database = await readDbAsync();
  database.profiles = database.profiles || [];
  const profile = {
    id: req.body.id || `profile_${Date.now()}`,
    email: req.body.email,
    name: req.body.name || "User",
    avatar: req.body.avatar || "Happy",
    isKids: Boolean(req.body.isKids),
    createdAt: new Date().toISOString()
  };
  database.profiles.push(profile);
  await writeDbAsync(database);
  res.status(201).json(profile);
}));

function stateEmail(value) {
  return cleanText(value).toLowerCase();
}

function ownedByEmail(record, email) {
  if (!email) return false;
  return stateEmail(record?.userEmail || record?.email) === email || String(record?.id || "").startsWith(`${email}::`);
}

function ownedByMember(record, email, ownerKey) {
  if (!ownedByEmail(record, email)) return false;
  if (!ownerKey) return true;
  const recordOwnerKey = stateEmail(record?.ownerKey);
  return recordOwnerKey ? recordOwnerKey === ownerKey : false;
}

app.get("/api/member-state", asyncRoute(async (req, res) => {
  const email = stateEmail(req.query.email);
  const ownerKey = stateEmail(req.query.ownerKey);
  if (!email) return res.status(400).json({ error: "Email is required." });
  const database = await readDbAsync();
  const owns = record => ownedByMember(record, email, ownerKey);
  res.json({
    watchlist: (database.watchlist || []).filter(owns),
    continueWatching: (database.continueWatching || []).filter(owns),
    watchedVideos: (database.watchedVideos || []).filter(owns),
    likes: (database.likes || []).filter(record => typeof record === "string" ? false : owns(record))
  });
}));

app.put("/api/member-state", asyncRoute(async (req, res) => {
  const email = stateEmail(req.body.email || req.query.email);
  const ownerKey = stateEmail(req.body.ownerKey || req.query.ownerKey);
  if (!email) return res.status(400).json({ error: "Email is required." });
  const database = await readDbAsync();
  const markOwner = record => ({
    ...(record || {}),
    userEmail: email,
    profileId: cleanText(record?.profileId || req.body.profileId),
    profileName: cleanText(record?.profileName || req.body.profileName),
    ownerKey: cleanText(record?.ownerKey || ownerKey)
  });
  const keepOtherOwner = record => !ownedByMember(record, email, ownerKey);

  database.watchlist = [
    ...(database.watchlist || []).filter(keepOtherOwner),
    ...(Array.isArray(req.body.watchlist) ? req.body.watchlist.map(markOwner) : [])
  ];
  database.continueWatching = [
    ...(database.continueWatching || []).filter(keepOtherOwner),
    ...(Array.isArray(req.body.continueWatching) ? req.body.continueWatching.map(markOwner) : [])
  ];
  database.watchedVideos = [
    ...(database.watchedVideos || []).filter(keepOtherOwner),
    ...(Array.isArray(req.body.watchedVideos) ? req.body.watchedVideos.map(markOwner) : [])
  ];
  database.likes = [
    ...(database.likes || []).filter(record => !(typeof record === "object" && ownedByEmail(record, email))),
    ...(Array.isArray(req.body.likes) ? req.body.likes.map(value => typeof value === "string" ? { title: value, userEmail: email } : markOwner(value)) : [])
  ];

  await writeDbAsync(database);
  res.json({ ok: true });
}));
app.get("/api/settings", asyncRoute(async (req, res) => {
  res.json((await readDbAsync()).settings || {});
}));

app.get("/api/devices", asyncRoute(async (req, res) => {
  res.json((await readDbAsync()).devices || []);
}));

app.post("/api/users", loginRateLimit, validateAccountInput, asyncRoute(async (req, res) => {
  const database = await readDbAsync();
  const user = await saveLoginUser(database, req.body);
  await writeDbAsync(database);
  res.status(201).json(user);
}));

app.post("/api/login", loginRateLimit, validateAccountInput, asyncRoute(async (req, res) => {
  const database = await readDbAsync();
  database.thankYouEmails = database.thankYouEmails || [];

  const user = await saveLoginUser(database, req.body);
  const mail = await createLoginMailRecord(user);
  database.thankYouEmails.push(mail);

  await writeDbAsync(database);
  console.log(`Login saved for ${user.email}; mail ${mail.status}`);
  res.status(mail.status === "sent" ? 200 : 202).json({ ok: true, user, mail });
}));

app.post("/api/thank-you-email", loginRateLimit, validateAccountInput, asyncRoute(async (req, res) => {
  const database = await readDbAsync();
  database.thankYouEmails = database.thankYouEmails || [];
  const record = await createLoginMailRecord(req.body);

  database.thankYouEmails.push(record);
  await writeDbAsync(database);
  console.log(`Login mail ${record.status} for ${record.email}`);
  res.status(record.status === "sent" ? 200 : 202).json({ ok: true, mail: record });
}));

app.post("/api/subscriptions", asyncRoute(async (req, res) => {
  const database = await readDbAsync();
  const record = {
    id: `sub_${Date.now()}`,
    userEmail: req.body.userEmail,
    planId: req.body.planId,
    status: "active",
    startedAt: new Date().toISOString()
  };
  database.subscriptions.push(record);
  await writeDbAsync(database);
  res.status(201).json(record);
}));

app.use((error, req, res, next) => {
  console.error("INDFLIXS API error:", error.message);
  res.status(500).json({ error: "Server error. Check backend logs." });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`INDFLIXS backend running at http://localhost:${PORT}`);
  });
}

module.exports = app;





