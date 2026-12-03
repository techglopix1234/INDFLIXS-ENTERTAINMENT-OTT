let currentUser = null;
let currentProfileId = "";
let currentPlan = "Free";
let pendingPlan = null;
let selectedPaymentPlan = null;
let toastTimer = null;
let currentVideo = null;
let currentVideoSrc = "";
let pendingPanelView = null;
let profileSelectionRequired = false;
let managingProfilesFromWatching = false;
let addingProfileFromWatching = false;
let pendingLogin = null;
let generatedOtp = "";
let otpResendTimer = null;
let otpResendRemaining = 0;
const OTP_RESEND_SECONDS = 30;
const HERO_SLIDE_INTERVAL = 7000;
let heroSlideIndex = 0;

let heroSlideTimer = null;
let heroSlideChangeToken = 0;
let selectedAvatar = "Default Glow Smile";
let controlsTimer = null;
let playerClickTimer = null;
let profileViewStack = [];
let addingProfile = false;
let editingProfileName = null;
let editingProfileId = null;
let suppressNavHistory = false;
let appInitialized = false;
let playbackSpeedIndex = 2;
const playbackSpeeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
let captionsOn = false;
let currentCaptionMode = "off";
let currentCaptionTrack = null;
let currentQuality = "auto";
let lastContinueSaveAt = 0;
let nextAutoplayTimer = null;
let memberStateSyncTimer = null;
let memberStateHydrating = false;
const continueWatchingKey = "vglopixsContinueWatching";
const qualityOptions = ["480p", "720p", "1080p", "4k"];
const qualityLabels = { auto: "Auto", "480p": "480p", "720p": "720p", "1080p": "1080p", "4k": "4K" };

const newLogoVideoUrl = "";
const newLogoImageUrl = "indflixs-logo.png";
const logoVideoPosterUrl = newLogoImageUrl;
const trailerId = newLogoVideoUrl;
const demoVideoUrl = newLogoVideoUrl;
const dbKey = "vglopixsMemberDatabase";
const dbBackupKey = "vglopixsMemberDatabase.bak";
const uploadsKey = "vglopixsUploadedTitles";
const currentLoginKey = "vglopixsCurrentLogin";

function storageGet(key, fallback = null) {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function storageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function isPhoneViewport() {
  const width = Math.min(window.innerWidth || 1024, screen.width || 1024);
  return width <= 760 || window.matchMedia?.("(hover: none), (pointer: coarse)")?.matches;
}

function hydrateHeroVideo() {
  const heroVideo = document.querySelector(".hero-video");
  const source = heroVideo?.querySelector("source[data-src]");
  const connection = navigator.connection || navigator.webkitConnection || navigator.mozConnection;
  if (!heroVideo || !source || connection?.saveData) return;
  let scrollTimer = null;
  let scrolling = false;
  let scrollFrame = null;
  let previewVideos = [];

  const cachePreviewVideos = () => {
    previewVideos = Array.from(document.querySelectorAll(".card-preview-video"));
  };

  const heroIsVisible = () => {
    const rect = heroVideo.getBoundingClientRect();
    return window.scrollY < 80 && rect.bottom > 0 && rect.top < window.innerHeight * 0.92;
  };

  const startVideo = () => {
    if (isPhoneViewport() && (scrolling || !heroIsVisible())) return;
    if (!source.src) {
      source.src = source.dataset.src;
      heroVideo.load();
    }
    heroVideo.muted = true;
    heroVideo.playsInline = true;
    heroVideo.play().catch(() => {});
  };

  if (isPhoneViewport()) {
    cachePreviewVideos();
    window.addEventListener("scroll", () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = null;
        scrolling = true;
        document.documentElement.classList.add("is-phone-scrolling");
        heroVideo.pause();
        previewVideos.forEach(video => {
          video.pause();
        });
      });
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        scrolling = false;
        document.documentElement.classList.remove("is-phone-scrolling");
        if (window.scrollY < 80) startVideo();
      }, 1800);
    }, { passive: true });

    window.addEventListener("touchstart", () => {
      scrolling = true;
      document.documentElement.classList.add("is-phone-scrolling");
      heroVideo.pause();
    }, { passive: true });

    window.addEventListener("touchend", () => {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        scrolling = false;
        document.documentElement.classList.remove("is-phone-scrolling");
        if (window.scrollY < 80) startVideo();
      }, 1800);
    }, { passive: true });
  }

  if ("requestIdleCallback" in window) {
    requestIdleCallback(startVideo, { timeout: isPhoneViewport() ? 1400 : 1200 });
  } else {
    setTimeout(startVideo, isPhoneViewport() ? 1100 : 600);
  }
}

function markMobileRuntime() {
  document.documentElement.classList.toggle("is-phone-runtime", isPhoneViewport());
}

window.addEventListener("error", event => {
  console.error("INDFLIXS runtime error:", event.error || event.message);
  document.body?.classList.remove("catalog-loading");
});

window.addEventListener("unhandledrejection", event => {
  console.error("INDFLIXS async error:", event.reason);
  document.body?.classList.remove("catalog-loading");
});

const INDFLIXS_SECTION_DATABASE = [
  { id: "movies", label: "Movies", rail: "movies", type: "movies", source: "logical" },
  { id: "webseries", label: "Webseries", rail: "series", type: "series", source: "logical" },

  { id: "popular-picks", label: "Popular Picks", rail: "popular-picks", type: "mixed", source: "logical" },
  { id: "action", label: "Action", rail: "action", type: "action", source: "logical" },
  { id: "thriller", label: "Thriller", rail: "thriller", type: "thriller", source: "logical" },
  { id: "drama", label: "Drama", rail: "drama", type: "drama", source: "logical" },
  { id: "romance", label: "Romance", rail: "romance", type: "romance", source: "logical" },
  { id: "children", label: "Children", rail: "kids", type: "kids", source: "logical" },
  { id: "biography", label: "Biography", rail: "biography", type: "biography", source: "logical" },
  { id: "live-show", label: "Live Show", rail: "live", type: "live", source: "logical" },
];

const INDFLIXS_PHYSICAL_MOVIE_RAW = [];

function normalizePhysicalMovie(item) {
  return {
    title: item.title,
    type: item.type || "movies",
    rail: item.rail || "movies",
    language: item.language || "Original",
    premium: Boolean(item.premium),
    desc: item.desc || `${item.language || "Physical"} movie from movies data folder`,
      img: item.poster || item.img || newLogoImageUrl,
    video: item.video,
    duration: item.duration || "Full Movie",
    year: item.year || "2026",
    likes: item.likes || 0,
    views: item.views || 0,
    download: item.download || "Physical Movie HD",
    source: item.source || "physical"
  };
}

window.INDFLIXS_DATABASE = {
  sections: INDFLIXS_SECTION_DATABASE,
  physicalMovies: INDFLIXS_PHYSICAL_MOVIE_RAW,
  getPhysicalMovies() {
    return INDFLIXS_PHYSICAL_MOVIE_RAW.map(normalizePhysicalMovie);
  },
  normalizePhysicalMovie
};

function syncRailLabelsFromDatabase() {
  for (const sec of INDFLIXS_SECTION_DATABASE) {
    if (!sec?.id || !sec.label) continue;
    if (!/^[a-z0-9-]+$/i.test(sec.id)) continue;
    const heading = document.querySelector(`section#${sec.id} .rail-heading > h2`);
    if (heading) heading.textContent = sec.label;
  }
}

function safeTitle(item) {
  return item?.title?.trim() || "INDFLIXS Original";
}

function getTitleLanguage(item) {
  if (item?.language) return item.language;
  const text = `${item?.title || ""} ${item?.desc || ""}`.toLowerCase();
  const languages = [
    "Bhojpuri", "Bengali","English", "Gujarati", "Hindi",
    "Kannada", "Malayalam","Marathi","Punjabi","Tamil", "Telugu", 
  ];
  return languages.find(language => text.includes(language.toLowerCase())) || "";
}

function matchesLanguage(item, language) {
  return getTitleLanguage(item).toLowerCase() === String(language || "").toLowerCase();
}

function mergeTitles(newItems) {
  const existing = new Map(titles.map((item, index) => [safeTitle(item).toLowerCase(), { item, index }]));
  const fresh = (newItems || []).filter(item => {
    const key = safeTitle(item).toLowerCase();
    const current = existing.get(key);
    if (current) {
      titles[current.index] = { ...current.item, ...item };
      return false;
    }
    existing.set(key, { item, index: titles.length });
    return true;
  });
  if (fresh.length) titles = [...fresh, ...titles];
  return fresh.length;
}

let titles = [
    { title: "INDFLIXS Spotlight", type: "movies", rail: "movies", premium: false, desc: "OTT app teaser - featured logo video", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 18400, views: 252000, download: "Logo Video HD" },
    { title: "INDFLIXS", type: "movies", rail: "movies", premium: false, desc: "Action drama - English", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 18400, views: 252000, download: "Trailer HD" },
    { title: "INDFLIXS", type: "movies", rail: "movies", premium: true, desc: "Action drama - English", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 21400, views: 415000, download: "Episode HD" },
    { title: "INDFLIXS", type: "movies", rail: "movies", premium: false, desc: "Epic drama - English", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 31200, views: 620000, download: "Movie HD" },
    { title: "INDFLIXS", type: "movies", rail: "movies", premium: false, desc: "Sci-fi action - English", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 40800, views: 770000, download: "Movie HD" },
    { title: "INDFLIXS", type: "series", rail: "series", premium: false, desc: "Survival action - Hindi", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 27800, views: 512000, download: "Episode HD" },
    { title: "INDFLIXS", type: "series", rail: "series", premium: false, desc: "Drama series - 10 episodes", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 62400, views: 980000, download: "Episode HD" },
    { title: "INDFLIXS", type: "series", rail: "series", premium: true, desc: "Tech thriller - 6 episodes", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 46100, views: 840000, download: "Episode HD" },
    { title: "INDFLIXS", type: "series", rail: "series", premium: false, desc: "Family comedy - Hindi", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 33900, views: 690000, download: "Episode HD" },
    { title: "INDFLIXS", type: "short-zone", rail: "short-zone", premium: false, desc: "Now streaming short zone - mystery", img: newLogoImageUrl, video: newLogoVideoUrl, duration: "7m", year: "2026", likes: 18400, views: 326000, download: "Short Zone HD" },
    { title: "INDFLIXS", type: "short-zone", rail: "short-zone", premium: false, desc: "Now streaming short zone - crime", img: newLogoImageUrl, video: newLogoVideoUrl, duration: "9m", year: "2026", likes: 21400, views: 412000, download: "Short Zone HD" },
    { title: "INDFLIXS", type: "short-zone", rail: "short-zone", premium: true, desc: "Now streaming short zone - romance", img: newLogoImageUrl, video: newLogoVideoUrl, duration: "6m", year: "2026", likes: 29600, views: 501000, download: "Short Zone HD" },
    { title: "INDFLIXS", type: "short-zone", rail: "short-zone", premium: false, desc: "Now streaming short zone - comedy", img: newLogoImageUrl, video: newLogoVideoUrl, duration: "8m", year: "2026", likes: 16200, views: 287000, download: "Short Zone HD" },
    { title: "INDFLIXS", type: "short-zone", rail: "short-zone", premium: false, desc: "Now streaming short zone - thriller", img: newLogoImageUrl, video: newLogoVideoUrl, duration: "5m", year: "2026", likes: 25100, views: 459000, download: "Short Zone HD" },
    { title: "INDFLIXS", type: "romance", rail: "romance", premium: true, desc: "Romance stream - Hindi", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 71200, views: 1210000, download: "Movie HD" },
    { title: "INDFLIXS", type: "romance", rail: "romance", premium: false, desc: "Romantic drama - Marathi", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 24700, views: 430000, download: "Movie HD" },
    { title: "INDFLIXS", type: "romance", rail: "romance", premium: true, desc: "Modern romance - Hindi", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 53600, views: 930000, download: "Movie HD" },
    { title: "INDFLIXS", type: "kids", rail: "kids", premium: false, desc: "Kids adventure - Hindi", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 19200, views: 380000, download: "Episode HD" },
    { title: "INDFLIXS", type: "kids", rail: "kids", premium: false, desc: "Animated sci-fi - English", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 23100, views: 460000, download: "Episode HD" },
    { title: "INDFLIXS", type: "kids", rail: "kids", premium: true, desc: "Family learning - English", img: newLogoImageUrl, video: newLogoVideoUrl, likes: 16800, views: 310000, download: "Episode HD" }
];

const avatars = [
  { name: "Default Glow Smile", image: "avtar/Gemini_Generated_Image_oaqmkhoaqmkhoaqm2.PNG", color: "#f6c95a" },
  { name: "Dipak 2.0", image: "avtar/dipak2.0.png", color: "#ff3d8b" },
  { name: "Neon Girl Headphones", image: "avtar/neon-girl-headphones.png", color: "#32d9ff" },
  { name: "City Girl Glasses", image: "avtar/city-girl-glasses.png", color: "#f59b4b" },
  { name: "Neon Boy Jacket", image: "avtar/neon-boy-jacket.png", color: "#7c5cff" },
  { name: "Arkaja", image: "avtar/arkaja.png", color: "#ff8bd8" },
  { name: "Pooki Male", image: "avtar/pooki male.png", color: "#3ddcff" },
  { name: "Pookie", image: "avtar/pookie.png", color: "#ff9ccc" },
  { name: "Men Avatar 1", image: "avtar/men avatar 1.png", color: "#f5d565" },
  { name: "Men Avatar 2", image: "avtar/men avatar 2.png", color: "#32d9ff" },
  { name: "Women Avatar 1", image: "avtar/women avatar1.png", color: "#ff3d8b" },
  { name: "Women Avatar 2", image: "avtar/women avatar2.png", color: "#7c5cff" },
  { name: "Kid Avatar 1", image: "avtar/kid_1.png", color: "#30d7d8" },
  { name: "Kid Avatar 2", image: "avtar/kids2.png", color: "#2e8cff" },
  { name: "Kid Avatar 3", image: "avtar/kids_3.png", color: "#c9a7ff" },
  { name: "Kid Avatar 4", image: "avtar/kids_4.png", color: "#ff8ed8" },
  { name: "Kid Avatar 5", image: "avtar/kids_5.png", color: "#f2a5ff" },
  { name: "Adult Avatar 5", image: "avtar/adult 5.png", color: "#4fdcff" },
  { name: "Adult Avatar 6", image: "avtar/adult6.png", color: "#ff8bd8" },
  { name: "Adult Avatar 7", image: "avtar/adult 7.png", color: "#7c5cff" }
];

const MAX_NORMAL_PROFILES = 5;
const KIDS_PROFILE_NAME = "Kids";
const DEFAULT_PROFILE_AVATAR = "Default Glow Smile";
const KIDS_PROFILE_AVATAR = DEFAULT_PROFILE_AVATAR;
const DEFAULT_AVATAR_IMAGE = "avtar/Gemini_Generated_Image_oaqmkhoaqmkhoaqm2.PNG";

function avatarImageMarkup(avatar, className = "avatar-image") {
  if (!avatar?.image) return "";
  const src = String(avatar.image).replace(/"/g, "&quot;");
  const alt = String(avatar.name || DEFAULT_PROFILE_AVATAR).replace(/"/g, "&quot;");
  return `<img class="${className}" src="${src}" alt="${alt}" onerror="this.onerror=null;this.src='${DEFAULT_AVATAR_IMAGE}'">`;
}


function getStoredUploads() {
  return [];
}

function mapApiTitle(item) {
  const rail = item.rail || item.type || (item.category === "blockbuster" ? "movies" : item.category) || "movies";
  return {
    title: item.title || "Uploaded Title",
    type: item.type || item.category || "movies",
    rail,
    premium: Boolean(item.isPremium),
    desc: item.description || "Uploaded from INDFLIXS Studio",

    img: item.img || item.posterUrl || newLogoImageUrl,
    video: item.video || item.videoUrl || item.trailerUrl || demoVideoUrl,
    likes: 0,
    views: 0,
    download: "Uploaded Video"
  };
}

function emptyMemberDatabase() {
  return { loginMembers: [], subscriptionMembers: [], profiles: [], watchlist: [], watchedVideos: [], likes: [], settings: {}, devices: [], continueWatching: [] };
}

function normalizeMemberDatabase(parsed) {
  return {
    loginMembers: parsed.loginMembers || [],
    subscriptionMembers: parsed.subscriptionMembers || [],
    profiles: parsed.profiles || [],
    watchlist: parsed.watchlist || [],
    watchedVideos: parsed.watchedVideos || [],
    likes: parsed.likes || [],
    settings: parsed.settings || {},
    devices: parsed.devices || [],
    continueWatching: parsed.continueWatching || []
  };
}

function getDatabase() {
  const tryParse = raw => {
    if (!raw) return null;
    try {
      return normalizeMemberDatabase(JSON.parse(raw));
    } catch {
      return null;
    }
  };

  let parsed = tryParse(storageGet(dbKey));
  if (parsed) return parsed;

  const fromBackup = tryParse(storageGet(dbBackupKey));
  if (fromBackup) {
    storageSet(dbKey, storageGet(dbBackupKey, ""));
    return fromBackup;
  }

  return emptyMemberDatabase();
}

function saveDatabase(database) {
  const prev = storageGet(dbKey);
  if (prev) storageSet(dbBackupKey, prev);
  storageSet(dbKey, JSON.stringify(database));
  queueMemberStateSync();
}

function getCurrentMemberEmail() {
  return String(currentUser?.email || "").trim().toLowerCase();
}

function normalizeOwnerPart(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, "-");
}

function escapeHtmlAttr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getCurrentProfileId() {
  if (!currentUser) return "guest";
  return currentUser.activeProfileId || currentProfileId || "";
}

function getCurrentProfileName() {
  return currentUser?.activeProfileName || currentUser?.name || "Guest";
}

function formatUserName(value) {
  const name = String(value || "Guest").trim().toLowerCase();
  return name ? `${name.charAt(0).toUpperCase()}${name.slice(1)}` : "Guest";
}

function getCurrentOwnerKey() {
  const email = getCurrentMemberEmail();
  if (!email) return "";
  return `${email}::${getCurrentProfileId()}`;
}

function withCurrentMemberOwner(record) {
  const email = getCurrentMemberEmail();
  if (!email || !record || typeof record !== "object") return record;
  return {
    ...record,
    userEmail: email,
    profileId: getCurrentProfileId(),
    profileName: getCurrentProfileName(),
    ownerKey: getCurrentOwnerKey()
  };
}

function recordBelongsToCurrentUser(record) {
  const email = getCurrentMemberEmail();
  if (!email) return false;
  const ownerKey = getCurrentOwnerKey();
  const recordOwnerKey = String(record?.ownerKey || "").trim().toLowerCase();
  if (recordOwnerKey) return recordOwnerKey === ownerKey;
  const owner = String(record?.userEmail || record?.email || "").trim().toLowerCase();
  if (owner && owner !== email) return false;
  const profileId = String(record?.profileId || "").trim();
  if (profileId) return profileId === getCurrentProfileId();
  const profileName = String(record?.profileName || "").trim().toLowerCase();
  if (profileName) return profileName === getCurrentProfileName().trim().toLowerCase();
  const id = String(record?.id || "").toLowerCase();
  return id.startsWith(`${ownerKey.toLowerCase()}::`);
}

function getMemberStatePayload() {
  const database = getDatabase();
  return {
    email: getCurrentMemberEmail(),
    ownerKey: getCurrentOwnerKey(),
    profileId: getCurrentProfileId(),
    profileName: getCurrentProfileName(),
    watchlist: (database.watchlist || []).filter(recordBelongsToCurrentUser).map(withCurrentMemberOwner),
    continueWatching: (database.continueWatching || []).filter(recordBelongsToCurrentUser).map(withCurrentMemberOwner),
    watchedVideos: (database.watchedVideos || []).filter(recordBelongsToCurrentUser).map(withCurrentMemberOwner),
    likes: (database.likes || []).slice()
  };
}

function queueMemberStateSync() {
  if (memberStateHydrating || !getCurrentMemberEmail() || location.protocol === "file:") return;
  clearTimeout(memberStateSyncTimer);
  memberStateSyncTimer = setTimeout(() => {
    const payload = getMemberStatePayload();
    if (!payload.email) return;
    fetch("/api/member-state", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).catch(() => {});
  }, 650);
}

function mergeRecordsById(localItems, remoteItems, identityFn) {
  const map = new Map();
  [...(localItems || []), ...(remoteItems || [])].filter(Boolean).forEach(item => {
    const key = identityFn(item);
    if (!key) return;
    map.set(key, { ...item, ...withCurrentMemberOwner(item) });
  });
  return Array.from(map.values());
}

async function loadMemberStateFromBackend(user = currentUser) {
  const email = String(user?.email || "").trim().toLowerCase();
  if (!email || location.protocol === "file:") return;
  memberStateHydrating = true;
  try {
    const response = await fetch(`/api/member-state?email=${encodeURIComponent(email)}&ownerKey=${encodeURIComponent(getCurrentOwnerKey())}`);
    if (!response.ok) return;
    const remote = await response.json();
    const database = getDatabase();
    const keepOther = record => !recordBelongsToCurrentUser(record);
    const localWatchlist = (database.watchlist || []).filter(recordBelongsToCurrentUser);
    const localContinue = (database.continueWatching || []).filter(recordBelongsToCurrentUser);
    const localWatched = (database.watchedVideos || []).filter(recordBelongsToCurrentUser);

    database.watchlist = [
      ...(database.watchlist || []).filter(keepOther),
      ...mergeRecordsById(localWatchlist, remote.watchlist || [], getWatchlistIdentity)
    ];
    database.continueWatching = [
      ...(database.continueWatching || []).filter(keepOther),
      ...mergeRecordsById(localContinue, remote.continueWatching || [], record => record.id || getHistoryIdentity(record))
    ];
    database.watchedVideos = [
      ...(database.watchedVideos || []).filter(keepOther),
      ...mergeRecordsById(localWatched, remote.watchedVideos || [], record => record.id || getHistoryIdentity(record))
    ];
    const remoteLikes = (remote.likes || []).map(item => typeof item === "string" ? item : item?.title).filter(Boolean);
    database.likes = Array.from(new Set([...(database.likes || []), ...remoteLikes]));
    saveDatabase(database);
    renderRows();
    renderWatchlist();
    renderContinueWatching();
  } catch {
    // Backend sync is optional; local state remains available offline.
  } finally {
    memberStateHydrating = false;
    queueMemberStateSync();
  }
}

function upsertLoginMember(user) {
  const database = getDatabase();
  const existing = database.loginMembers.find(member => member.email === user.email);
  if (existing) {
    existing.name = user.name;
    existing.phone = user.phone || existing.phone || "";
  } else {
    database.loginMembers.push({
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      joined: new Date().toISOString().slice(0, 10)
    });
  }
  saveDatabase(database);
}

function upsertProfile(profile) {
  const database = getDatabase();
  const email = currentUser?.email || profile.email || "guest";
  const existing = profile.forceNew
    ? null
    : database.profiles.find(item => item.email === email && (item.id === profile.id || item.name === profile.name));
  const record = {
    id: profile.id || existing?.id || `profile_${Date.now()}`,
    email,
    name: profile.name,
    avatar: profile.avatar || selectedAvatar,
    isKids: profile.isKids ?? existing?.isKids,
    updatedAt: new Date().toISOString()
  };

  if (existing) {
    Object.assign(existing, record);
  } else {
    database.profiles.push(record);
  }

  saveDatabase(database);
}

function upsertSubscriptionMember(user, planName, price) {
  const database = getDatabase();
  const existing = database.subscriptionMembers.find(member => member.email === user.email);
  const record = {
    name: user.name,
    email: user.email,
    plan: planName,
    price,
    status: "Active",
    updatedAt: new Date().toISOString()
  };

  if (existing) {
    Object.assign(existing, record);
  } else {
    database.subscriptionMembers.push(record);
  }

  saveDatabase(database);
}

let hoverPreviewTimer = null;

function makeCard(item) {
  item = normalizeLogoMediaItem(item) || item;
  const database = getDatabase();
  const posterSrc = resolvePosterImage(item);
  const logoCardClass = posterSrc === logoVideoPosterUrl ? " logo-poster-card" : "";
  const duration = item.duration ? `<span class="duration-pill">${item.duration}</span>` : "";
  const language = item.language ? `<span class="card-lang-pill">${item.language}</span>` : "";
  const previewSrc = resolveVideoSrc(item.video);
  const previewAttrs = `data-src="${previewSrc}" preload="none"`;
  const meta = [item.year || "2026", item.premium ? "Premium" : "Free", item.duration || item.download || "HD"]
    .filter(Boolean)
    .join(" &bull; ");
  const watchlistItem = {
    catalogIndex: getCatalogIndex(item),
    title: safeTitle(item),
    type: item.type,
    rail: item.rail,
    language: item.language,
    premium: Boolean(item.premium),
    desc: item.desc,
    img: posterSrc,
    video: item.video,
    duration: item.duration,
    year: item.year,
    likes: item.likes,
    views: item.views,
    download: item.download
  };
  const key = encodeURIComponent(JSON.stringify(watchlistItem)).replace(/'/g, "%27");
  const watchlistKey = encodeURIComponent(JSON.stringify(watchlistItem)).replace(/'/g, "%27");
  const inWatchlist = isWatchlistItemAdded(watchlistItem, database.watchlist);
  return `
    <article class="poster-card poster-intro-card modern-video-card${logoCardClass}" onmouseenter="previewCardVideo(this)" onmouseleave="stopCardVideo(this)" onclick="handlePosterCardClick(event, '${key}')" ondblclick="event.stopPropagation(); playTrailerRecordByKey('${key}', true)" title="Tap to watch">
      <span class="card-play-ring" aria-hidden="true"></span>
      <img class="poster-image" src="${posterSrc}" alt="${safeTitle(item)}" loading="lazy" decoding="async" fetchpriority="low">
      <video class="card-preview-video" ${previewAttrs} muted loop playsinline></video>
      <div class="card-info">
        <div class="card-top-row">
          <span class="badge ${item.premium ? "" : "free"}">${item.premium ? "Premium" : "Free"}</span>
          ${language}
          ${duration}
        </div>
        <h3>${safeTitle(item)}</h3>
        <p>${item.desc}</p>
      </div>
      <div class="card-hover-panel">
        <div class="card-hover-actions">
          <button class="card-watch-btn" type="button" onclick="event.stopPropagation(); playTrailerRecordByKey('${key}', true)"><span aria-hidden="true">&#9654;</span> Watch</button>
          <button class="card-add-btn ${inWatchlist ? "is-added" : ""}" type="button" onclick="event.stopPropagation(); toggleWatchlistByKey('${watchlistKey}')" aria-label="${inWatchlist ? "Remove from My List" : "Add to My List"}">${inWatchlist ? "&#10003;" : "+"}</button>
        </div>
        <h3>${safeTitle(item)}</h3>
        <div class="card-hover-meta">${meta}</div>
        <p>${item.desc}</p>
      </div>
    </article>
  `;
}

function makeWatchlistPoster(item) {
  return makeCard(item);
}

function resolvePosterImage(item) {
  const current = item?.img || "";
  const video = item?.video || "";
  if (/logo/i.test(current) || isLogoVideoSource(video)) return newLogoImageUrl;
  const genericPoster = !current
    || current === newLogoImageUrl
    || current.includes("ChatGPT Image May")
    || current.includes("uploads/thumbnails/");
  if (!genericPoster) return current;
  return current || newLogoImageUrl;
}

function isLogoVideoSource(video) {
  const clean = String(video || "").replace(/\\/g, "/").trim();
  return /(?:^|\/)[^/]*logo[^/]*\.mp4$/i.test(clean);
}

function normalizeLogoMediaItem(item) {
  if (!item) return item;
  const normalized = { ...item };
  if (isLogoVideoSource(normalized.video) || !normalized.video) {
    normalized.video = newLogoVideoUrl;
  }
  normalized.img = resolvePosterImage(normalized) || logoVideoPosterUrl;
  return normalized;
}

function makeWatchedPoster(record) {
  const percent = Math.max(3, Math.min(100, Math.round((record.percent || 0) * 100)));
  const continueId = encodeURIComponent(record.id || "").replace(/'/g, "%27");
  return makeCard(record)
    .replace(
      'class="poster-card poster-intro-card modern-video-card"',
      'class="poster-card poster-intro-card modern-video-card watched-video-card"'
    )
    .replace(
      "</article>",
      `<button class="watched-remove-btn" type="button" onclick="event.stopPropagation(); removeContinueWatching('${continueId}')" aria-label="Remove ${escapeHtmlAttr(record.title || "video")} from Continue Watching" title="Remove from Continue Watching">&times;</button><span class="watch-progress-line" aria-hidden="true"><i style="width: ${percent}%"></i></span></article>`
    );
}

function previewCardVideo(card) {
  clearTimeout(hoverPreviewTimer);
  hoverPreviewTimer = setTimeout(() => {
    const video = card?.querySelector(".card-preview-video");
    if (!video) return;
    if (!video.getAttribute("src") && video.dataset.src) {
      video.src = video.dataset.src;
      video.load();
    }
    video.currentTime = 0;
    video.play().catch(() => {});
  }, 320);
}

function stopCardVideo(card) {
  clearTimeout(hoverPreviewTimer);
  hoverPreviewTimer = null;
  const video = card?.querySelector(".card-preview-video");
  if (!video) return;
  video.pause();
  video.currentTime = 0;
}

function handlePosterCardClick(event, key) {
  event.stopPropagation();
  if (event.target?.closest?.("button")) return;
  playTrailerRecordByKey(key, true);
}

const POSTER_ROW_IDS = ["moviesRow", "webseriesRow", "popularPicksRow", "actionRow", "thrillerRow", "dramaRow", "romanceRow", "childrenRow", "biographyRow", "liveShowRow", "watchlistGrid", "watchedListGrid"];

function getPosterRowParent(row) {
  if (!row) return null;
  if (row.id === "watchlistGrid" || row.id === "watchedListGrid") {
    return row.closest("#myListSection") || document.getElementById("myListSection");
  }
  return row.closest(".rail");
}

function getProfileRecommendationScore(item) {
  const database = getDatabase();
  const profileRecords = [
    ...(database.watchlist || []),
    ...(database.continueWatching || []),
    ...(database.watchedVideos || [])
  ].filter(recordBelongsToCurrentUser);
  if (!profileRecords.length) return 0;
  return profileRecords.reduce((score, record) => {
    const sameRail = record.rail && item.rail && record.rail === item.rail;
    const sameType = record.type && item.type && record.type === item.type;
    return score + (sameRail ? 3 : 0) + (sameType ? 1 : 0);
  }, 0);
}

function updateRecommendationLabels() {
  const heading = document.querySelector("#trending .rail-heading h3");
  if (!heading) return;
  if (hasActiveProfile()) {
    heading.textContent = `Recommendations for ${getCurrentProfileName()}`;
  } else {
    heading.textContent = "Trending Now";
  }
}

function shuffleDoubleBill() {
  renderDoubleBill();
}

function renderDoubleBill() {
  const container = document.getElementById("doubleBillPair");
  if (!container || titles.length < 2) return;

  const identity = item => [safeTitle(item), item.type || "", item.rail || "", item.img || "", item.desc || ""].join("|");
  const isShort = item => /short/i.test(String(item.type || "") + " " + String(item.rail || ""));
  const isFeature = item => !isShort(item) && (/movie|film/i.test(String(item.type || "")) || /^(movies|romance)$/i.test(String(item.rail || "")));
  const ranked = [...titles].sort((a, b) => (Number(b.views) - Number(a.views)) || (Number(b.likes) - Number(a.likes)));
  const shortPool = ranked.filter(isShort).slice(0, 10);
  const featurePool = ranked.filter(isFeature).slice(0, 10);
  const pairs = [];

  if (shortPool.length && featurePool.length) {
    shortPool.forEach(shortTitle => {
      featurePool.forEach(featureTitle => pairs.push({
        first: shortTitle,
        second: featureTitle,
        firstLabel: "OPENING SHORT",
        secondLabel: "FEATURE PICK"
      }));
    });
  } else {
    const fallback = ranked.slice(0, 12);
    for (let firstIndex = 0; firstIndex < fallback.length; firstIndex += 1) {
      for (let secondIndex = firstIndex + 1; secondIndex < fallback.length; secondIndex += 1) {
        pairs.push({
          first: fallback[firstIndex],
          second: fallback[secondIndex],
          firstLabel: "FIRST PICK",
          secondLabel: "NEXT PICK"
        });
      }
    }
  }

  if (!pairs.length) return;
  const previous = container.dataset.lastPair || "";
  const freshPairs = pairs.filter(pair => identity(pair.first) + "||" + identity(pair.second) !== previous);
  const availablePairs = freshPairs.length ? freshPairs : pairs;
  const pair = availablePairs[Math.floor(Math.random() * availablePairs.length)];
  container.dataset.lastPair = identity(pair.first) + "||" + identity(pair.second);

  const makeFeatureCard = (item, label, index) => {
    const key = encodeURIComponent(JSON.stringify(item)).replace(/'/g, "%27");
    const poster = escapeHtmlAttr(resolvePosterImage(item) || newLogoImageUrl);
    const title = escapeHtmlAttr(safeTitle(item));
    const description = escapeHtmlAttr(item.desc || "A pick from the INDFLIXS library.");
    return '<article class="double-bill-card">' +
      '<img class="double-bill-poster" src="' + poster + '" alt="" loading="lazy" decoding="async">' +
      '<div class="double-bill-shade" aria-hidden="true"></div>' +
      '<div class="double-bill-card-copy">' +
        '<div class="double-bill-card-meta"><span>' + label + '</span><span>0' + index + '</span></div>' +
        '<h3>' + title + '</h3>' +
        '<p>' + description + '</p>' +
          '<button class="double-bill-watch" type="button" data-item-key="' + key + '">Watch this pick <span aria-hidden="true">&#9654;</span></button>' +
      '</div>' +
    '</article>';
  };

  container.innerHTML =
    makeFeatureCard(pair.first, pair.firstLabel, 1) +
    '<div class="double-bill-connector" aria-hidden="true"><span>THEN</span></div>' +
    makeFeatureCard(pair.second, pair.secondLabel, 2);
  container.querySelectorAll(".double-bill-watch").forEach(button => {
    button.addEventListener("click", () => playTrailerRecordByKey(button.dataset.itemKey, true));
  });

}
function renderRows() {
  renderDoubleBill();

  const movies = titles.filter(item => item.rail === "movies");
  const webseries = titles.filter(item => item.rail === "series");

  const popularPicks = [...titles]
    .sort((a, b) => (Number(b.views) - Number(a.views)) || (Number(b.likes) - Number(a.likes)))
    .slice(0, 10);
  const action = titles.filter(item => /action/i.test(`${item.genre || ""} ${item.desc || ""}`));
  const thriller = titles.filter(item => /thriller|mystery|crime/i.test(`${item.genre || ""} ${item.desc || ""}`));
  const drama = titles.filter(item => /drama/i.test(`${item.genre || ""} ${item.desc || ""}`));
  const romance = titles.filter(item => item.rail === "romance");
  const children = titles.filter(item => item.rail === "kids");
  const logoVideos = titles.filter(item => isLogoVideoSource(item.video));
  const biography = logoVideos.slice(0, 2);
  const liveShow = logoVideos.slice(2, 4);

  const rows = {
    moviesRow: movies,
    webseriesRow: webseries,

    popularPicksRow: popularPicks,
    actionRow: action,
    thrillerRow: thriller,
    dramaRow: drama,
    romanceRow: romance,
    childrenRow: children,
    biographyRow: biography,
    liveShowRow: liveShow
  };

  Object.entries(rows).forEach(([id, items]) => {
    const row = document.getElementById(id);
    if (row) row.innerHTML = items.map(item => makeCard(item)).join("");
  });
  mountPosterRowArrows();
}

function scrollPosterRow(rowId, direction) {
  const row = document.getElementById(rowId);
  if (!row) return;
  row.scrollBy({ left: direction * Math.max(260, row.clientWidth * 0.82), behavior: "smooth" });
  setTimeout(() => updatePosterRowArrows(row), 360);
}

function updatePosterRowArrows(row) {
  if (!row) return;
  const rail = getPosterRowParent(row);
  if (!rail) return;
  const canScroll = row.scrollWidth > row.clientWidth + 4;
  const prev = rail.querySelector(`.rail-scroll-arrow.prev[data-row="${row.id}"]`);
  const next = rail.querySelector(`.rail-scroll-arrow.next[data-row="${row.id}"]`);
  const hasScrollableRow = [...rail.querySelectorAll(".rail-scroll-arrow.next")]
    .some(arrow => arrow.dataset.row === row.id ? canScroll : !arrow.classList.contains("hidden"));
  rail.classList.toggle("has-row-arrows", hasScrollableRow);
  const arrowTop = `${row.offsetTop + (row.clientHeight / 2)}px`;
  [prev, next].forEach(arrow => {
    if (!arrow) return;
    arrow.style.top = arrowTop;
    arrow.style.bottom = "auto";
  });
  if (prev) prev.classList.toggle("hidden", !canScroll || row.scrollLeft <= 2);
  if (next) next.classList.toggle("hidden", !canScroll || row.scrollLeft + row.clientWidth >= row.scrollWidth - 2);
}

function mountPosterRowArrows() {
  POSTER_ROW_IDS.forEach(rowId => {
    const row = document.getElementById(rowId);
    const rail = getPosterRowParent(row);
    if (!row || !rail) return;
    const canScroll = row.scrollWidth > row.clientWidth + 4;
    if (!rail.querySelector(`.rail-scroll-arrow.prev[data-row="${rowId}"]`)) {
      rail.insertAdjacentHTML("beforeend", `
        <button class="rail-scroll-arrow prev hidden" type="button" data-row="${rowId}" onclick="scrollPosterRow('${rowId}', -1)" aria-label="Back posters">&#8249;</button>
        <button class="rail-scroll-arrow next hidden" type="button" data-row="${rowId}" onclick="scrollPosterRow('${rowId}', 1)" aria-label="Forward posters">&#8250;</button>
      `);
      row.addEventListener("scroll", () => updatePosterRowArrows(row), { passive: true });
    }
    if (!canScroll) {
      rail.querySelectorAll(`.rail-scroll-arrow[data-row="${rowId}"]`).forEach(arrow => arrow.classList.add("hidden"));
      const hasScrollableRow = [...rail.querySelectorAll(".rail-scroll-arrow.next")]
        .some(arrow => !arrow.classList.contains("hidden"));
      rail.classList.toggle("has-row-arrows", hasScrollableRow);
      return;
    }
    requestAnimationFrame(() => updatePosterRowArrows(row));
  });
}

function normalizeSearchText(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

function getSearchText(item) {
  return normalizeSearchText([
    safeTitle(item),
    item.type,
    item.rail,
    item.language,
    item.desc,
    item.genre,
    item.actor,
    item.cast,
    item.year
  ].filter(Boolean).join(" "));
}

function getSearchTerms() {
  const words = new Set();
  titles.forEach(item => {
    [safeTitle(item), item.type, item.rail, item.language, item.desc, item.genre, item.actor, item.cast]
      .filter(Boolean)
      .join(" ")
      .split(/[^a-z0-9]+/i)
      .filter(word => word.length > 2)
      .forEach(word => words.add(word.toLowerCase()));
  });
  ["action", "romance", "comedy", "thriller", "drama", "hindi", "marathi", "english", "actor", "kids", "series", "movie"].forEach(word => words.add(word));
  return [...words];
}

function typoDistance(a, b) {
  a = normalizeSearchText(a);
  b = normalizeSearchText(b);
  if (!a || !b) return 99;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[a.length][b.length];
}

function getCorrectedQuery(query) {
  const clean = normalizeSearchText(query);
  if (!clean || clean.length < 3) return clean;
  const terms = getSearchTerms();
  const best = terms
    .map(term => ({ term, score: typoDistance(clean, term) }))
    .filter(item => item.score <= Math.max(1, Math.floor(clean.length / 3)))
    .sort((a, b) => a.score - b.score || a.term.length - b.term.length)[0];
  return best?.term || clean;
}

function getSearchResults(query) {
  const clean = normalizeSearchText(query);
  if (!clean) return { results: [], corrected: "" };
  let results = titles.filter(item => getSearchText(item).includes(clean));
  const corrected = results.length ? clean : getCorrectedQuery(clean);
  if (!results.length && corrected && corrected !== clean) {
    results = titles.filter(item => getSearchText(item).includes(corrected));
  }
  return { results, corrected };
}

function renderSearchSuggestions(query) {
  const box = document.getElementById("searchSuggestions");
  if (!box) return;
  const clean = normalizeSearchText(query);
  if (!clean) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  const titleMatches = titles
    .filter(item => getSearchText(item).includes(clean))
    .slice(0, 5)
    .map(item => safeTitle(item));
  const termMatches = getSearchTerms().filter(term => term.includes(clean)).slice(0, 5);
  const suggestions = [...new Set([...titleMatches, ...termMatches])].slice(0, 6);
  box.classList.toggle("hidden", suggestions.length === 0);
  box.innerHTML = suggestions.map(value => `<button type="button" onclick="applySearchSuggestion('${String(value).replace(/'/g, "\\'")}')">${value}</button>`).join("");
}

function applySearchSuggestion(value) {
  const input = document.getElementById("searchInput");
  if (!input) return;
  input.value = value;
  searchTitles(true);
  input.focus();
}

function openSearchBox(focusInput = true, trigger = document.querySelector(".search-action")) {
  closeSectionMenu();
  closeLanguageMenuNow();
  const input = document.getElementById("searchInput");
  const searchWrap = document.querySelector(".hero-search");
  if (trigger && searchWrap) {
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(320, Math.max(240, window.innerWidth - 24));
    const centeredLeft = rect.left + (rect.width / 2) - (width / 2) + 24;
    const left = Math.min(Math.max(12, centeredLeft), Math.max(12, window.innerWidth - width - 12));
    searchWrap.style.setProperty("--search-pop-left", `${Math.round(left)}px`);
    searchWrap.style.setProperty("--search-pop-top", `${Math.round(rect.bottom + 8)}px`);
    searchWrap.style.setProperty("--search-pop-width", `${Math.round(width)}px`);
  }
  searchWrap?.classList.add("search-open");
  document.body.classList.add("search-active");
  trigger?.classList.add("is-search-open");
  if (focusInput) input?.focus();
}

function closeSearchBox() {
  const searchWrap = document.querySelector(".hero-search");
  const searchButton = document.querySelector(".search-action");
  searchWrap?.classList.remove("search-open");
  searchButton?.classList.remove("is-search-open");
  searchButton?.style.removeProperty("--search-icon-shift");
  document.body.classList.remove("search-active");
  document.getElementById("searchSuggestions")?.classList.add("hidden");
}

function runSearchFromInput() {
  const input = document.getElementById("searchInput");
  if (!input) return;
  openSearchBox(false);
  searchTitles(true);
}

function searchTitles(revealResults = false) {
  const input = document.getElementById("searchInput");
  if (!input) return;
  const query = input.value.trim();
  const section = document.getElementById("searchResults");
  const grid = document.getElementById("searchGrid");
  const count = document.getElementById("resultCount");
  if (!section || !grid || !count) return;

  renderSearchSuggestions(query);

  if (!query) {
    section.classList.add("hidden");
    grid.innerHTML = "";
    count.textContent = "";
    document.getElementById("searchSuggestions")?.classList.add("hidden");
    return;
  }

  const { results, corrected } = getSearchResults(query);
  const clean = normalizeSearchText(query);

  section.classList.remove("hidden");
  count.textContent = corrected && corrected !== clean
    ? `${results.length} found - corrected to "${corrected}"`
    : `${results.length} found`;
  grid.innerHTML = results.length
    ? results.map(item => makeCard(item)).join("")
    : "<p>No titles found.</p>";

  if (revealResults || document.body.classList.contains("search-active")) {
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

let activeVoiceRecognition = null;

function stopVoiceSearch() {
  if (!activeVoiceRecognition) return;
  try {
    activeVoiceRecognition.stop();
  } catch {}
}

function startVoiceSearch() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const input = document.getElementById("searchInput");
  const voiceButton = document.querySelector(".voice-search-btn");
  if (!input) return;
  openSearchBox();

  if (!window.isSecureContext && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
    showToast("Open this site on localhost or HTTPS to use microphone search.");
    input.focus();
    return;
  }

  if (!SpeechRecognition) {
    input.focus();
    showToast("Voice search is not supported in this browser. Type your search.");
    return;
  }

  if (activeVoiceRecognition) {
    stopVoiceSearch();
    return;
  }

  const recognition = new SpeechRecognition();
  activeVoiceRecognition = recognition;
  recognition.lang = navigator.language || "en-IN";
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.onstart = () => {
    openSearchBox();
    voiceButton?.classList.add("is-listening");
    voiceButton?.setAttribute("aria-pressed", "true");
    input.focus();
    showToast("Listening...");
  };
  recognition.onend = () => {
    if (activeVoiceRecognition === recognition) activeVoiceRecognition = null;
    voiceButton?.classList.remove("is-listening");
    voiceButton?.setAttribute("aria-pressed", "false");
  };
  recognition.onresult = event => {
    const results = Array.from(event.results || []);
    const transcript = results
      .map(result => result?.[0]?.transcript || "")
      .join(" ")
      .trim();
    if (!transcript) {
      showToast("No speech detected. Try again.");
      return;
    }
    input.value = transcript;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    if (results.some(result => result?.isFinal)) runSearchFromInput();
  };
  recognition.onnomatch = () => showToast("No speech matched. Try again.");
  recognition.onerror = event => {
    if (activeVoiceRecognition === recognition) activeVoiceRecognition = null;
    voiceButton?.classList.remove("is-listening");
    voiceButton?.setAttribute("aria-pressed", "false");
    input.focus();
    showToast(event.error === "not-allowed" ? "Please allow microphone access." : "Voice search failed. Type your search.");
  };
  try {
    recognition.start();
  } catch (error) {
    if (activeVoiceRecognition === recognition) activeVoiceRecognition = null;
    voiceButton?.classList.remove("is-listening");
    voiceButton?.setAttribute("aria-pressed", "false");
    input.focus();
    showToast(error?.name === "NotAllowedError" ? "Please allow microphone access." : "Voice search could not start.");
  }
}

function wireSearchControls() {
  const input = document.getElementById("searchInput");
  const voiceButton = document.querySelector(".voice-search-btn");
  const searchButton = document.querySelector(".search-action");

  window.searchTitles = searchTitles;
  window.startVoiceSearch = startVoiceSearch;
  window.focusSearch = focusSearch;
  window.applySearchSuggestion = applySearchSuggestion;

  input?.removeAttribute("oninput");
  voiceButton?.removeAttribute("onclick");
  searchButton?.removeAttribute("onclick");

  if (voiceButton) {
    voiceButton.setAttribute("onclick", "startVoiceSearch()");
    voiceButton.onclick = event => {
      event.preventDefault();
      event.stopPropagation();
      startVoiceSearch();
    };
  }

  if (!input?.dataset.searchWired) {
    input?.addEventListener("input", () => searchTitles(false));
    input?.addEventListener("keydown", event => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      runSearchFromInput();
    });
    if (input) input.dataset.searchWired = "true";
  }

  if (voiceButton && !voiceButton.dataset.searchWired) {
    voiceButton.setAttribute("aria-pressed", "false");
    voiceButton.dataset.searchWired = "true";
  }

  if (searchButton && !searchButton.dataset.searchWired) {
    searchButton.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      focusSearch(event);
    });
    searchButton.dataset.searchWired = "true";
  }
}

document.addEventListener("DOMContentLoaded", wireSearchControls);

function filterBy(type) {
  closeProfile();
  closeLanguageMenuNow();
  closeLogin();
  closePlayer();
  const section = document.getElementById("searchResults");
  const grid = document.getElementById("searchGrid");
  const count = document.getElementById("resultCount");
  if (!section || !grid || !count) return;
  const results = type === "all"
    ? titles
    : type === "premium"
      ? titles.filter(item => item.premium)
      : titles.filter(item => item.type === type);

  section.classList.remove("hidden");
  count.textContent = `${results.length} found`;
  grid.innerHTML = results.map(item => makeCard(item)).join("");
  section.scrollIntoView({ behavior: "smooth", block: "start" });
}

function playTrailer(titleOrItem, autoStart = false) {
  const item = typeof titleOrItem === "string"
    ? titles.find(entry => safeTitle(entry) === titleOrItem)
    : titleOrItem;
  const videoFrame = document.getElementById("videoFrame");
  const playerModal = document.getElementById("playerModal");
  if (!videoFrame || !playerModal) return;
  const src = resolveVideoSrc(item?.video);
  currentVideo = item || null;
  currentVideoSrc = src;
  const playerCard = document.querySelector(".indflixs-player-card");
  if (playerCard) {
    playerCard.style.setProperty("--player-backdrop", `url("${resolvePosterImage(item) || logoVideoPosterUrl}")`);
    playerCard.classList.add("poster-visible");
  }
  playerModal.classList.remove("hidden");
  document.body?.classList.add("player-open");
  clearNextAutoplay();
  videoFrame.controls = false;
  videoFrame.muted = false;
  videoFrame.volume = Math.max(0.2, Math.min(1, Number(storageGet("vglopixsPlayerVolume", "1")) || 1));
  videoFrame.poster = resolvePosterImage(item) || newLogoImageUrl;
  videoFrame.dataset.restoredContinue = "no";
  videoFrame.dataset.qualitySrc = "";
  videoFrame.src = src;
  videoFrame.load();
  videoFrame.pause();
  setupGeneratedCaptions(item);
  updateQualityControl("auto");
  setPlayerQuality("auto", { silent: true });
  showPlayerPoster(item);
  renderVideoDetails(item);
  updatePlayerClock();
  updateMuteButton();
  setPlayerPlayingState(false);
  if (autoStart) startCurrentVideo();
  else showPlayerControls(true);
}

function playTrailerByKey(key, autoStart = false) {
  playTrailer(decodeURIComponent(key), autoStart);
}

function playTrailerRecordByKey(key, autoStart = false) {
  try {
    const item = JSON.parse(decodeURIComponent(key));
    const matched = getCatalogItem(item);
    playTrailer(matched || item, autoStart);
  } catch {
    playTrailerByKey(key, autoStart);
  }
}

function closePlayer() {
  const playerModal = document.getElementById("playerModal");
  const videoFrame = document.getElementById("videoFrame");
  playerModal?.classList.add("hidden");
  document.body?.classList.remove("player-open");
  document.body?.classList.remove("player-landscape");
  screen.orientation?.unlock?.();
  saveContinueWatching(true);
  if (videoFrame) {
    videoFrame.pause();
    videoFrame.src = "";
    videoFrame.poster = "";
    videoFrame.controls = false;
  }
  clearNextAutoplay();
  document.querySelector(".indflixs-player-card")?.classList.remove("poster-visible", "is-playing", "controls-visible");
  document.getElementById("playerPosterOverlay")?.classList.remove("hidden");
  document.getElementById("skipIntroBtn")?.classList.add("hidden");
  clearTimeout(controlsTimer);
  clearTimeout(playerClickTimer);
  playerClickTimer = null;
  currentVideo = null;
  currentVideoSrc = "";
}

function createWatchlistEntry(item) {
  const normalizedItem = normalizeLogoMediaItem(item) || item;
  return {
    id: `watch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    userEmail: getCurrentMemberEmail(),
    profileId: getCurrentProfileId(),
    profileName: getCurrentProfileName(),
    ownerKey: getCurrentOwnerKey(),
    title: safeTitle(normalizedItem),
    type: normalizedItem.type,
    rail: normalizedItem.rail,
    language: normalizedItem.language,
    premium: Boolean(normalizedItem.premium),
    desc: normalizedItem.desc,
    img: resolvePosterImage(normalizedItem),
    video: normalizedItem.video,
    duration: normalizedItem.duration,
    year: normalizedItem.year,
    likes: normalizedItem.likes,
    views: normalizedItem.views,
    download: normalizedItem.download
  };
}

function getWatchlistIdentity(item) {
  if (!item) return "";
  return [
    safeTitle(item),
    item.type || "",
    item.rail || "",
    item.img || "",
    item.video || "",
    item.desc || ""
  ].join("||");
}

function isWatchlistItemAdded(item, watchlist) {
  const identity = getWatchlistIdentity(item);
  return (watchlist || []).filter(recordBelongsToCurrentUser).some(entry => {
    if (typeof entry === "string") return false;
    return getWatchlistIdentity(entry) === identity;
  });
}

function addToWatchlist(titleOrItem, options = {}) {
  const item = typeof titleOrItem === "string"
    ? titles.find(entry => safeTitle(entry) === titleOrItem) || { title: titleOrItem }
    : titleOrItem;
  const database = getDatabase();
  if (isWatchlistItemAdded(item, database.watchlist)) {
    if (!options.silent) showToast(`${safeTitle(item)} is already in My List`);
    renderRows();
    renderWatchlist();
    return;
  }
  database.watchlist.push(createWatchlistEntry(item));
  saveDatabase(database);
  if (!options.silent) showToast(`${safeTitle(item)} added to My List`);
  if (currentVideo && safeTitle(currentVideo) === safeTitle(item)) renderVideoDetails(currentVideo);
  renderRows();
  renderWatchlist();
}

function addToWatchlistOnWatch(item = currentVideo) {
  if (!item) return;
  addToWatchlist(item, { silent: true });
}

function removeFromWatchlist(item) {
  const database = getDatabase();
  const title = safeTitle(item);
  const identity = getWatchlistIdentity(item);
  database.watchlist = database.watchlist.filter(entry => {
    if (!recordBelongsToCurrentUser(entry)) return true;
    if (typeof entry === "string") return entry !== title;
    return getWatchlistIdentity(entry) !== identity;
  });
  saveDatabase(database);
  showToast(`${title} removed from My List`);
  if (currentVideo && safeTitle(currentVideo) === title) renderVideoDetails(currentVideo);
  renderRows();
  renderWatchlist();
}

function toggleWatchlistByKey(key) {
  const decoded = decodeURIComponent(key);
  let item;
  try {
    item = JSON.parse(decoded);
  } catch {
    item = titles.find(entry => safeTitle(entry) === decoded) || { title: decoded };
  }
  const title = safeTitle(item);
  if (isWatchlistItemAdded(item, getDatabase().watchlist)) {
    removeFromWatchlist(item);
    return;
  }
  addToWatchlist(item);
}

function watchlistEntryToItem(entry) {
  if (typeof entry === "string") return titles.find(item => safeTitle(item) === entry);
  if (!entry) return null;
  return normalizeLogoMediaItem({
    ...entry,
    title: entry.title || "INDFLIXS Original",
    img: entry.img || logoVideoPosterUrl,
    video: entry.video || demoVideoUrl,
    desc: entry.desc || "Added to My List"
  });
}

function isInWatchlist(title, watchlist) {
  return (watchlist || []).some(entry => typeof entry === "string" ? entry === title : entry?.title === title);
}
function formatCount(value) {
  return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value || 0);
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function resolveVideoSrc(videoSource) {
  const source = videoSource || trailerId;
  return source.includes("/") || source.endsWith(".mp4") || source.startsWith("blob:")
    ? source
    : demoVideoUrl;
}

function getCurrentUserKey() {
  return getCurrentOwnerKey() || getCurrentMemberEmail() || currentUser?.name || "guest";
}

function getCatalogIndex(item) {
  const directIndex = titles.indexOf(item);
  if (directIndex >= 0) return directIndex;
  return titles.findIndex(entry => getHistoryIdentity(entry, { ignoreCatalogIndex: true }) === getHistoryIdentity(item, { ignoreCatalogIndex: true }));
}

function getCatalogItem(item) {
  const index = Number(item?.catalogIndex);
  if (Number.isInteger(index) && titles[index]) return titles[index];
  return titles.find(entry => getHistoryIdentity(entry, { ignoreCatalogIndex: true }) === getHistoryIdentity(item, { ignoreCatalogIndex: true }));
}

function getContinueId(item = currentVideo) {
  return item ? `${getCurrentUserKey()}::${getHistoryIdentity(item)}` : "";
}

function getHistoryIdentity(item, options = {}) {
  if (!item) return "";
  return [
    options.ignoreCatalogIndex ? "" : Number.isInteger(Number(item.catalogIndex)) ? Number(item.catalogIndex) : getCatalogIndex(item),
    safeTitle(item),
    item.type || "",
    item.rail || "",
    item.img || "",
    item.video || "",
    item.desc || ""
  ].join("||");
}

function findContinueRecord(item = currentVideo) {
  const database = getDatabase();
  const id = getContinueId(item);
  return (database.continueWatching || []).filter(recordBelongsToCurrentUser).find(record => record.id === id);
}
function saveWatchedVideo(item = currentVideo) {
  if (!item) return;
  item = normalizeLogoMediaItem(item) || item;
  const videoFrame = document.getElementById("videoFrame");
  const duration = Number.isFinite(videoFrame?.duration) && videoFrame.duration > 0 ? videoFrame.duration : 0;
  const time = Number.isFinite(videoFrame?.currentTime) ? videoFrame.currentTime : 0;
  const percent = duration > 0 ? Math.min(1, Math.max(0, time / duration)) : 0;
  const id = getContinueId(item);
  const database = getDatabase();
  database.watchedVideos = (database.watchedVideos || []).filter(record => record.id !== id);
  database.watchedVideos.unshift({
    id,
    catalogIndex: getCatalogIndex(item),
    title: safeTitle(item),
    userEmail: getCurrentMemberEmail(),
    profileId: getCurrentProfileId(),
    profileName: getCurrentProfileName(),
    ownerKey: getCurrentOwnerKey(),
    img: resolvePosterImage(item) || item.img || newLogoImageUrl,
    desc: item.desc || "",
    type: item.type || "movies",
    rail: item.rail || "",
    video: item.video || demoVideoUrl,
    time,
    duration,
    percent,
    updatedAt: new Date().toISOString()
  });
  saveDatabase(database);
  renderWatchedList();
}

function getQualityCandidate(src, quality) {
  if (!src || quality === "auto" || src.startsWith("blob:")) return src;
  if (currentVideo?.qualities && currentVideo.qualities[quality]) return currentVideo.qualities[quality];
  return src;
}

function chooseAutoQuality() {
  const connection = navigator.connection || navigator.webkitConnection || navigator.mozConnection;
  const downlink = Number(connection?.downlink || 0);
  const width = Math.max(window.innerWidth || 0, screen.width || 0);
  if (downlink >= 20 && width >= 1800) return "4k";
  if (downlink >= 8 || width >= 1280) return "1080p";
  if (downlink >= 3 || width >= 900) return "720p";
  return "480p";
}

function updateQualityControl(value = currentQuality) {
  const select = document.getElementById("qualitySelect");
  if (select) select.value = value;
}

function setPlayerQuality(value, options = {}) {
  const videoFrame = document.getElementById("videoFrame");
  if (!videoFrame || !currentVideoSrc) return;
  const requested = value || "auto";
  const selected = requested === "auto" ? chooseAutoQuality() : requested;
  const nextSrc = getQualityCandidate(currentVideoSrc, selected);
  const wasPlaying = !videoFrame.paused;
  const keepTime = Number.isFinite(videoFrame.currentTime) ? videoFrame.currentTime : 0;
  currentQuality = requested;
  updateQualityControl(requested);
  if (videoFrame.dataset.qualitySrc !== nextSrc) {
    videoFrame.dataset.qualitySrc = nextSrc;
    videoFrame.src = nextSrc;
    videoFrame.load();
    videoFrame.addEventListener("loadedmetadata", () => {
      if (keepTime > 0 && Number.isFinite(videoFrame.duration)) {
        videoFrame.currentTime = Math.min(keepTime, Math.max(0, videoFrame.duration - 2));
      }
      if (wasPlaying) videoFrame.play().catch(() => {});
    }, { once: true });
    videoFrame.addEventListener("error", () => {
      if (videoFrame.src !== currentVideoSrc) {
        videoFrame.src = currentVideoSrc;
        videoFrame.load();
        if (wasPlaying) videoFrame.play().catch(() => {});
        showToast("Selected quality file is not available. Playing original video.");
      }
    }, { once: true });
  }
  if (!options.silent) updatePlaybackSetting("Quality", requested === "auto" ? `Auto - ${qualityLabels[selected]}` : qualityLabels[requested]);
}

function saveContinueWatching(force = false) {
  const videoFrame = document.getElementById("videoFrame");
  if (!currentVideo || !videoFrame || !Number.isFinite(videoFrame.duration) || videoFrame.duration <= 0) return;
  const normalizedCurrentVideo = normalizeLogoMediaItem(currentVideo) || currentVideo;
  const now = Date.now();
  if (!force && now - lastContinueSaveAt < 5000) return;
  lastContinueSaveAt = now;

  saveWatchedVideo(normalizedCurrentVideo);
  const database = getDatabase();
  const id = getContinueId(normalizedCurrentVideo);
  const percent = videoFrame.currentTime / videoFrame.duration;
  const minContinueTime = Math.min(8, Math.max(1.5, videoFrame.duration * 0.15));
  database.continueWatching = (database.continueWatching || []).filter(record => record.id !== id);
  if (videoFrame.currentTime >= minContinueTime && percent < 0.95) {
    database.continueWatching.unshift({
      id,
      catalogIndex: getCatalogIndex(normalizedCurrentVideo),
      title: safeTitle(normalizedCurrentVideo),
      userEmail: getCurrentMemberEmail(),
      profileId: getCurrentProfileId(),
      profileName: getCurrentProfileName(),
      ownerKey: getCurrentOwnerKey(),
      img: resolvePosterImage(normalizedCurrentVideo) || newLogoImageUrl,
      desc: normalizedCurrentVideo.desc || "",
      type: normalizedCurrentVideo.type || "movies",
      rail: normalizedCurrentVideo.rail || "",
      video: normalizedCurrentVideo.video || demoVideoUrl,
      time: videoFrame.currentTime,
      duration: videoFrame.duration,
      percent,
      updatedAt: new Date().toISOString()
    });
  }
  saveDatabase(database);
  storageSet(continueWatchingKey, JSON.stringify(database.continueWatching));
  renderContinueWatching();
  renderWatchedList();
}

function restoreContinuePosition() {
  const videoFrame = document.getElementById("videoFrame");
  const record = findContinueRecord(currentVideo);
  if (!videoFrame || !record || videoFrame.dataset.restoredContinue === "yes") return;
  const minContinueTime = Number.isFinite(videoFrame.duration)
    ? Math.min(8, Math.max(1.5, videoFrame.duration * 0.15))
    : 1.5;
  if (record.time >= minContinueTime && Number.isFinite(videoFrame.duration) && record.time < videoFrame.duration - 1) {
    videoFrame.currentTime = record.time;
    showToast(`Continuing from ${formatPlayerTime(record.time)}`);
  }
  videoFrame.dataset.restoredContinue = "yes";
}

function getIntroEnd() {
  const videoFrame = document.getElementById("videoFrame");
  const configured = Number(currentVideo?.introEnd || currentVideo?.skipIntroAt || 90);
  if (!videoFrame || !Number.isFinite(videoFrame.duration) || videoFrame.duration <= 0) return configured;
  return Math.min(configured, Math.max(8, videoFrame.duration * 0.12));
}

function updateSkipIntroVisibility() {
  const videoFrame = document.getElementById("videoFrame");
  const button = document.getElementById("skipIntroBtn");
  if (!videoFrame || !button || !currentVideo) return;
  const introEnd = getIntroEnd();
  button.classList.toggle("hidden", videoFrame.paused || videoFrame.currentTime <= 1 || videoFrame.currentTime >= introEnd);
}

function skipIntro() {
  const videoFrame = document.getElementById("videoFrame");
  if (!videoFrame) return;
  videoFrame.currentTime = Math.min(getIntroEnd(), Math.max(0, (videoFrame.duration || getIntroEnd()) - 2));
  updatePlayerClock();
  updateSkipIntroVisibility();
  showToast("Intro skipped");
}

function clearNextAutoplay() {
  clearTimeout(nextAutoplayTimer);
  nextAutoplayTimer = null;
  document.getElementById("nextEpisodePrompt")?.classList.add("hidden");
}

function renderVideoDetails(item) {
  const database = getDatabase();
  const title = safeTitle(item || {});
  const inList = item ? isWatchlistItemAdded(item, database.watchlist) : false;
  const liked = item ? database.likes.includes(title) : false;
  const calculatedLikes = (item?.likes || 0) + (liked ? 1 : 0);
  const mini = document.getElementById("videoMiniTitle");
  if (mini) {
    const sub = (item?.desc || "").split(".")[0].trim();
    mini.innerHTML = sub
      ? `<span class="gx-sub">${sub}</span><strong>${title || "Video"}</strong>`
      : `<strong>${title || "Video"}</strong>`;
  } else {
    setText("videoMiniTitle", title || "Video");
  }
  setText("videoLikes", `${formatCount(calculatedLikes)} Likes`);
  setText("videoViews", `${formatCount(item?.views)} Views`);
  const listStatus = document.getElementById("videoListStatus");
  if (listStatus) listStatus.innerHTML = inList ? "&#10003;" : "&#10022;";
  document.getElementById("likeButton")?.classList.toggle("liked", liked);
  updatePlayButton();
}

function showPlayerPoster(item) {
  const overlay = document.getElementById("playerPosterOverlay");
  const image = document.getElementById("playerPosterImage");
  const playerCard = document.querySelector(".indflixs-player-card");
  if (image) {
    image.src = resolvePosterImage(item) || item?.img || newLogoImageUrl;
    image.alt = `${safeTitle(item || {})} poster`;
  }
  overlay?.classList.remove("hidden");
  playerCard?.classList.add("poster-visible");
}

function setPlayerPlayingState(isPlaying) {
  const playerCard = document.querySelector(".indflixs-player-card");
  if (!playerCard) return;
  playerCard.classList.toggle("is-playing", Boolean(isPlaying));
  playerCard.classList.toggle("is-paused", !isPlaying);
  if (isPlaying) {
    playerCard.classList.remove("poster-visible");
    document.getElementById("playerPosterOverlay")?.classList.add("hidden");
  }
}

function startCurrentVideo() {
  const videoFrame = document.getElementById("videoFrame");
  if (!videoFrame || !currentVideoSrc) return;
  if (!videoFrame.src) {
    videoFrame.src = currentVideoSrc;
    videoFrame.load();
  }
  setPlayerPlayingState(true);
  videoFrame.muted = false;
  videoFrame.defaultMuted = false;
  if (videoFrame.volume === 0) videoFrame.volume = Math.max(0.35, Number(storageGet("vglopixsPlayerVolume", "1")) || 1);
  saveWatchedVideo(currentVideo);
  videoFrame.play().catch(() => {});
  showPlayerControls(true);
}

function toggleLike() {
  if (!currentVideo) return;
  const database = getDatabase();
  const title = safeTitle(currentVideo);
  const index = database.likes.indexOf(title);

  if (index >= 0) {
    database.likes.splice(index, 1);
    showToast("Like removed");
  } else {
    database.likes.push(title);
    showToast("Liked");
  }

  saveDatabase(database);
  renderVideoDetails(currentVideo);
}

function updatePlaybackSetting(name, value) {
  showToast(`${name}: ${value}`);
}

function formatPlayerTime(value) {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function updatePlayerClock() {
  const videoFrame = document.getElementById("videoFrame");
  const progress = document.getElementById("playerProgress");
  if (!videoFrame) return;

  setText("playerCurrentTime", formatPlayerTime(videoFrame.currentTime));
  setText("playerDuration", formatPlayerTime(videoFrame.duration));
  const remaining = Number.isFinite(videoFrame.duration)
    ? Math.max(0, videoFrame.duration - videoFrame.currentTime)
    : 0;
  setText("playerRemaining", `-${formatPlayerTime(remaining)}`);

  if (progress && Number.isFinite(videoFrame.duration) && videoFrame.duration > 0) {
    const progressValue = Math.round((videoFrame.currentTime / videoFrame.duration) * Number(progress.max || 1000));
    progress.value = progressValue;
    progress.style.setProperty("--played", `${Math.max(0, Math.min(100, (progressValue / Number(progress.max || 1000)) * 100))}%`);
  } else if (progress) {
    progress.style.setProperty("--played", "0%");
  }
  updateSkipIntroVisibility();
  saveContinueWatching(false);
}

function seekPlayer(value) {
  const videoFrame = document.getElementById("videoFrame");
  const progress = document.getElementById("playerProgress");
  if (!videoFrame || !progress || !Number.isFinite(videoFrame.duration) || videoFrame.duration <= 0) return;
  videoFrame.currentTime = (Number(value) / Number(progress.max || 1000)) * videoFrame.duration;
  updatePlayerClock();
  showPlayerControls(true);
}

function skipPlayer(seconds) {
  const videoFrame = document.getElementById("videoFrame");
  if (!videoFrame) return;
  const duration = Number.isFinite(videoFrame.duration) ? videoFrame.duration : videoFrame.currentTime + seconds;
  videoFrame.currentTime = Math.max(0, Math.min(duration, videoFrame.currentTime + seconds));
  updatePlayerClock();
  showPlayerControls(true);
}

function changeVolume(value) {
  const videoFrame = document.getElementById("videoFrame");
  if (!videoFrame) return;
  videoFrame.volume = Number(value);
  storageSet("vglopixsPlayerVolume", String(videoFrame.volume));
  videoFrame.muted = videoFrame.volume === 0;
  updateMuteButton();
  showPlayerControls(true);
}

function updateMuteButton() {
  const videoFrame = document.getElementById("videoFrame");
  const muteButton = document.getElementById("playerMuteButton");
  if (!videoFrame || !muteButton) return;
  const muted = videoFrame.muted || videoFrame.volume === 0;
  const label = muted ? "Unmute" : "Mute";
  muteButton.classList.toggle("is-muted", muted);
  muteButton.setAttribute("aria-label", label);
  muteButton.setAttribute("title", label);
  muteButton.dataset.tooltip = label;
  muteButton.innerHTML = '<span class="sound-icon-new" aria-hidden="true"><span class="sound-speaker"></span><span class="sound-wave sound-wave-one"></span><span class="sound-wave sound-wave-two"></span><span class="sound-slash"></span></span>';
}

function toggleMute() {
  const videoFrame = document.getElementById("videoFrame");
  if (!videoFrame) return;
  videoFrame.muted = !videoFrame.muted;
  if (!videoFrame.muted && videoFrame.volume === 0) videoFrame.volume = 1;
  storageSet("vglopixsPlayerVolume", String(videoFrame.volume));
  updateMuteButton();
  showPlayerControls(true);
}

function setPlaybackSpeed(value, { announce = true } = {}) {
  const videoFrame = document.getElementById("videoFrame");
  const rate = Number(value);
  if (!Number.isFinite(rate) || rate <= 0) return;
  if (videoFrame) videoFrame.playbackRate = rate;
  const idx = playbackSpeeds.indexOf(rate);
  if (idx >= 0) playbackSpeedIndex = idx;
  const speedBtn = document.getElementById("speedToggleBtn");
  if (speedBtn) {
    speedBtn.textContent = `${rate}x`;
    speedBtn.setAttribute("aria-label", `Playback speed ${rate}x`);
    speedBtn.setAttribute("title", `Playback speed ${rate}x`);
    speedBtn.dataset.tooltip = `Playback speed ${rate}x`;
  }
  const speedSelect = document.getElementById("playerSpeedSelect");
  if (speedSelect) {
    const label = `Playback speed ${rate}x`;
    speedSelect.value = String(rate);
    speedSelect.setAttribute("title", label);
    speedSelect.dataset.tooltip = label;
  }
  storageSet("vglopixsPlaybackSpeed", String(rate));
  if (announce) updatePlaybackSetting("Speed", `${rate}x`);
}

function setupGeneratedCaptions(item) {
  const videoFrame = document.getElementById("videoFrame");
  if (!videoFrame || !window.VTTCue) return;
  for (const track of videoFrame.textTracks || []) track.mode = "hidden";
  currentCaptionTrack = videoFrame.addTextTrack("subtitles", "INDFLIXS Captions", currentCaptionMode === "off" ? "en" : currentCaptionMode);
  const title = safeTitle(item || {});
  const lines = {
    en: [`${title} is now playing.`, "Presented by INDFLIXS.", "Enjoy the next scene."],
    hi: [`${title} ab chal raha hai.`, "INDFLIXS ki taraf se.", "Agla scene enjoy kijiye."],
    mr: [`${title} ??? ???? ???.`, "INDFLIXS ???? ????.", "????? ??? ???."]
  };
  (lines[currentCaptionMode] || lines.en).forEach((text, index) => {
    try {
      currentCaptionTrack.addCue(new VTTCue(index * 7, index * 7 + 5, text));
    } catch {
      /* Some browsers reject dynamic cues before metadata; captions still stay optional. */
    }
  });
  currentCaptionTrack.mode = currentCaptionMode === "off" ? "hidden" : "showing";
}

function setCaptionMode(mode) {
  currentCaptionMode = mode || "off";
  captionsOn = currentCaptionMode !== "off";
  const videoFrame = document.getElementById("videoFrame");
  if (videoFrame) {
    for (const track of videoFrame.textTracks || []) track.mode = "hidden";
  }
  if (captionsOn) setupGeneratedCaptions(currentVideo);
  if (currentCaptionTrack) currentCaptionTrack.mode = captionsOn ? "showing" : "hidden";
  const select = document.getElementById("subtitleSelect");
  if (select) select.value = currentCaptionMode;
  showToast(captionsOn ? `Subtitles: ${currentCaptionMode.toUpperCase()}` : "Subtitles off");
}

function reportCurrentVideo() {
  showToast("Thanks. Report sent to INDFLIXS support.");
}

function closePlayerSettings() {
  document.getElementById("playerSettingsPanel")?.classList.add("hidden");
}

function togglePlayerSettings(event) {
  event?.stopPropagation?.();
  const panel = document.getElementById("playerSettingsPanel");
  if (!panel) return;
  panel.classList.toggle("hidden");
  showPlayerControls(true);
}

function playNextTitle(silent = false) {
  if (!currentVideo) {
    if (!silent) showToast("No video playing.");
    return;
  }
  const sameRail = titles.filter(item => (item.rail || item.type) === (currentVideo.rail || currentVideo.type));
  const list = sameRail.length > 1 ? sameRail : titles;
  const key = safeTitle(currentVideo).toLowerCase();
  const idx = list.findIndex(item => safeTitle(item).toLowerCase() === key);
  if (idx < 0 || idx >= list.length - 1) {
    if (!silent) showToast("No next episode in this row.");
    return;
  }
  playTrailer(safeTitle(list[idx + 1]), true);
}

function handleVideoEnded() {
  saveContinueWatching(true);
  showPlayerControls(true);
  const prompt = document.getElementById("nextEpisodePrompt");
  prompt?.classList.remove("hidden");
  nextAutoplayTimer = setTimeout(() => playNextTitle(true), 2500);
}

function updatePlayButton() {
  const videoFrame = document.getElementById("videoFrame");
  const buttons = [
    document.getElementById("playerPlayButton"),
    document.getElementById("playerCenterPlayButton")
  ].filter(Boolean);
  if (!videoFrame || !buttons.length) return;
  const icon = videoFrame.paused ? "&#9658;" : "&#10073;&#10073;";
  const label = videoFrame.paused ? "Play" : "Pause";
  buttons.forEach(button => {
    button.innerHTML = icon;
    button.setAttribute("aria-label", label);
    button.setAttribute("title", label);
    button.dataset.tooltip = label;
  });
}

function togglePlayerPlayback() {
  const videoFrame = document.getElementById("videoFrame");
  if (!videoFrame) return;
  if (videoFrame.paused) {
    startCurrentVideo();
  } else {
    videoFrame.pause();
  }
  updatePlayButton();
  showPlayerControls(true);
}

async function togglePlayerFullscreen() {
  const target = document.querySelector(".player-visual") || document.getElementById("videoFrame");
  if (!target) return;
  if (document.fullscreenElement) {
    document.body?.classList.remove("player-landscape");
    screen.orientation?.unlock?.();
    await document.exitFullscreen?.();
  } else {
    document.body?.classList.add("player-landscape");
    await target.requestFullscreen?.();
    await screen.orientation?.lock?.("landscape").catch(() => {});
  }
  showPlayerControls(true);
}

function handlePlayerDoubleClick(event) {
  if (event?.target?.closest?.("button, input, select, label")) return;
  event?.preventDefault?.();
  event?.stopPropagation?.();
  clearTimeout(playerClickTimer);
  playerClickTimer = null;
  togglePlayerFullscreen();
}

function hidePlayerControls() {
  const playerCard = document.querySelector(".indflixs-player-card");
  const videoFrame = document.getElementById("videoFrame");
  if (!playerCard || !videoFrame || videoFrame.paused) return;
  closePlayerSettings();
  playerCard.classList.remove("controls-visible");
  playerCard.classList.add("controls-hidden");
}

function showPlayerControls(hold = false) {
  const playerCard = document.querySelector(".indflixs-player-card");
  const videoFrame = document.getElementById("videoFrame");
  if (!playerCard || !videoFrame) return;
  playerCard.classList.add("controls-visible");
  playerCard.classList.remove("controls-hidden");
  videoFrame.controls = false;
  clearTimeout(controlsTimer);
  if (!hold && !videoFrame.paused) controlsTimer = setTimeout(hidePlayerControls, 1900);
}

function markPlayerMovement() {
  showPlayerControls(false);
}

function wirePlayerControls() {
  const playerCard = document.querySelector(".indflixs-player-card");
  const videoFrame = document.getElementById("videoFrame");
  if (!playerCard || !videoFrame) return;

  videoFrame.addEventListener("play", () => {
    setPlayerPlayingState(true);
    updatePlayButton();
    showPlayerControls(false);
  });
  videoFrame.addEventListener("pause", () => {
    setPlayerPlayingState(false);
    updatePlayButton();
    showPlayerControls();
  });
  videoFrame.addEventListener("click", () => {
    clearTimeout(playerClickTimer);
    playerClickTimer = setTimeout(() => {
      togglePlayerPlayback();
      playerClickTimer = null;
    }, 220);
  });
  videoFrame.addEventListener("dblclick", handlePlayerDoubleClick);
  playerCard.addEventListener("dblclick", handlePlayerDoubleClick);
  playerCard.addEventListener("mouseenter", markPlayerMovement);
  playerCard.addEventListener("mousemove", markPlayerMovement);
  playerCard.addEventListener("touchstart", markPlayerMovement, { passive: true });
  playerCard.addEventListener("click", event => {
    if (!event.target.closest(".player-settings-wrap")) closePlayerSettings();
  });
  videoFrame.addEventListener("loadedmetadata", () => {
    restoreContinuePosition();
    updatePlayerClock();
    updateSkipIntroVisibility();
  });
  videoFrame.addEventListener("timeupdate", updatePlayerClock);
  videoFrame.addEventListener("volumechange", updateMuteButton);
  videoFrame.addEventListener("ended", handleVideoEnded);
  const savedRate = Number(storageGet("vglopixsPlaybackSpeed", "1") || "1");
  if (Number.isFinite(savedRate)) setPlaybackSpeed(savedRate, { announce: false });
}

function rememberProfileStep(view) {
  const panel = document.getElementById("profilePanel");
  if (!panel || panel.classList.contains("hidden")) return;
  if (!profileViewStack.length && view !== "home") profileViewStack = ["home"];
  if (profileViewStack[profileViewStack.length - 1] === view) return;
  profileViewStack.push(view);
  try {
    history.pushState({ vglopixsProfileView: view }, "", location.href);
  } catch {
    // Browser history may be unavailable in some local preview modes.
  }
}

function applyProfileStep(view) {
  const panel = document.getElementById("profilePanel");
  panel?.classList.toggle("help-split", view === "help");
  document.getElementById("subscribeSection")?.classList.add("hidden");
  document.getElementById("helpSettingsSection")?.classList.add("hidden");
  document.getElementById("avatarSection")?.classList.add("hidden");
  document.getElementById("footerPageSection")?.classList.add("hidden");
  document.getElementById("profileEditForm")?.classList.add("hidden");
  setProfileEditMode(false);
  document.getElementById("mySpaceHome")?.classList.remove("hidden");
  setMyListMode(false);

  if (view === "plans") {
    document.getElementById("mySpaceHome")?.classList.add("hidden");
    document.getElementById("subscribeSection")?.classList.remove("hidden");
  } else if (view === "help") {
    document.getElementById("helpSettingsSection")?.classList.remove("hidden");
    renderSettings();
  } else if (view === "avatar") {
    document.getElementById("mySpaceHome")?.classList.add("hidden");
    document.getElementById("avatarSection")?.classList.remove("hidden");
  } else if (view === "footer") {
    document.getElementById("mySpaceHome")?.classList.add("hidden");
    document.getElementById("footerPageSection")?.classList.remove("hidden");
  } else if (view === "edit") {
    document.getElementById("profileEditForm")?.classList.remove("hidden");
    setProfileEditMode(true);
    renderEditProfiles();
  } else if (view === "myList") {
    setMyListMode(true);
  renderWatchlist();
  renderWatchedList();
  }
}

function hideSpaceSections() {
  document.getElementById("profilePanel")?.classList.remove("help-split");
  document.getElementById("subscribeSection")?.classList.add("hidden");
  document.getElementById("helpSettingsSection")?.classList.add("hidden");
  document.getElementById("avatarSection")?.classList.add("hidden");
  document.getElementById("footerPageSection")?.classList.add("hidden");
  document.getElementById("profileEditForm")?.classList.add("hidden");
  setProfileEditMode(false);
  document.getElementById("mySpaceHome")?.classList.remove("hidden");
  setMyListMode(false);
}

function openSubscribePlans() {
  document.getElementById("profilePanel")?.classList.remove("help-split");
  document.getElementById("mySpaceHome")?.classList.add("hidden");
  document.getElementById("helpSettingsSection")?.classList.add("hidden");
  document.getElementById("avatarSection")?.classList.add("hidden");
  document.getElementById("footerPageSection")?.classList.add("hidden");
  document.getElementById("profileEditForm")?.classList.add("hidden");
  setProfileEditMode(false);
  document.getElementById("subscribeSection")?.classList.remove("hidden");
  rememberProfileStep("plans");
}

function openBuyPlans() {
  if (!currentUser) {
    pendingPanelView = "plans";
    showToast("Login first to buy a plan.");
    openLogin();
    return;
  }

  document.getElementById("profilePanel")?.classList.remove("hidden");
  document.body.classList.add("profile-open");
  openSubscribePlans();
}

function openHelpSettings() {
  const settingsSection = document.getElementById("helpSettingsSection");
  if (settingsSection && !settingsSection.classList.contains("hidden")) {
    backToMySpace();
    return;
  }
  document.getElementById("profilePanel")?.classList.add("help-split");
  document.getElementById("mySpaceHome")?.classList.remove("hidden");
  document.getElementById("subscribeSection")?.classList.add("hidden");
  document.getElementById("avatarSection")?.classList.add("hidden");
  document.getElementById("footerPageSection")?.classList.add("hidden");
  document.getElementById("profileEditForm")?.classList.add("hidden");
  setProfileEditMode(false);
  document.getElementById("helpSettingsSection")?.classList.remove("hidden");
  renderSettings();
  rememberProfileStep("help");
}

function backFromSettingsClick(event) {
  const settingsSection = document.getElementById("helpSettingsSection");
  if (!settingsSection || settingsSection.classList.contains("hidden")) return;
  if (event?.target?.closest?.(".settings-item, .settings-logout, .settings-account-row button, a, input, select, textarea")) return;
  backToMySpace();
}

function showAvatarPicker(isAdd = false) {
  addingProfile = isAdd;
  if (isAdd) editingProfileName = null;
  document.getElementById("profilePanel")?.classList.remove("help-split");
  document.getElementById("mySpaceHome")?.classList.add("hidden");
  document.getElementById("helpSettingsSection")?.classList.add("hidden");
  document.getElementById("footerPageSection")?.classList.add("hidden");
  document.getElementById("avatarSection")?.classList.remove("hidden");
  const normalCount = getCurrentProfiles().filter(profile => !profile.isKids).length;
  const nextNumber = Math.min(normalCount + 1, MAX_NORMAL_PROFILES);
  const avatarNameInput = document.getElementById("avatarNameInput");
  if (avatarNameInput) {
    avatarNameInput.value = isAdd
      ? `Profile ${nextNumber}`
      : (editingProfileName || currentUser?.name || "");
  }
  updateAvatarPageActions();
  renderAvatars();
  updateAvatarPreview();
  rememberProfileStep("avatar");
}

function updateAvatarPageActions() {
  const showDelete = !addingProfile && Boolean(editingProfileName);
  document.getElementById("avatarBackBtn")?.classList.toggle("hidden", showDelete);
  document.getElementById("avatarDeleteBtn")?.classList.toggle("hidden", !showDelete);
}

function backToMySpace() {
  hideSpaceSections();
  profileViewStack = ["home"];
  editingProfileName = null;
  editingProfileId = null;
  updateProfile();
}

function returnToProfileHomeFromLeftPane(event) {
  event?.preventDefault();
  const currentView = getActiveProfileView();
  if (currentView === "help" || currentView === "edit") {
    backToMySpace();
  }
}

function renderAvatars() {
  const grid = document.getElementById("avatarGrid");
  const label = document.getElementById("avatarLabel");
  if (!grid) return;

  if (label) label.textContent = selectedAvatar;
  grid.innerHTML = avatars.map(avatar => `
    <button class="avatar-option ${avatar.name === selectedAvatar ? "active" : ""}" type="button" onclick="selectAvatar('${avatar.name}')" style="--avatar-color: ${avatar.color}">
      <span class="avatar-symbol ${avatar.image ? "avatar-photo-wrap" : ""}" style="color: ${avatar.color}">${avatar.image ? avatarImageMarkup(avatar) : avatar.symbol}</span>
      <small>${avatar.name}</small>
    </button>
  `).join("");
  requestAnimationFrame(() => {
    grid.querySelector(".avatar-option.active")?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  });
}

function selectAvatar(name) {
  selectedAvatar = name;
  storageSet("vglopixsAvatar", name);
  renderAvatars();
  updateAvatarCircle();
  updateAvatarPreview();
  showToast(`${name} avatar selected`);
}

function shiftAvatar(direction) {
  const index = avatars.findIndex(avatar => avatar.name === selectedAvatar);
  const nextIndex = (index + direction + avatars.length) % avatars.length;
  selectAvatar(avatars[nextIndex].name);
}

function getSelectedAvatar() {
  return avatars.find(avatar => avatar.name === selectedAvatar) || avatars[0];
}

function getLoginProfileName() {
  return currentUser?.loginName || currentUser?.name || "Guest";
}

function getCurrentProfiles() {
  const database = getDatabase();
  const email = currentUser?.email || "guest";
  const userProfiles = database.profiles.filter(profile => profile.email === email);
  const baseName = getLoginProfileName();
  const baseAvatar = userProfiles.find(profile => !profile.isKids)?.avatar || DEFAULT_PROFILE_AVATAR;
  let normalProfiles = userProfiles.filter(profile => !profile.isKids && profile.name !== KIDS_PROFILE_NAME).slice(0, MAX_NORMAL_PROFILES);
  let kidsProfile = userProfiles.find(profile => profile.isKids);

  if (!normalProfiles.length) {
    const normalProfile = {
      id: `profile_normal_${Date.now()}`,
      email,
      name: baseName,
      avatar: baseAvatar,
      isKids: false,
      createdAt: new Date().toISOString()
    };
    database.profiles.push(normalProfile);
    normalProfiles = [normalProfile];
  }

  if (!kidsProfile) {
    kidsProfile = {
      id: `profile_kids_${Date.now()}`,
      email,
      name: KIDS_PROFILE_NAME,
      avatar: KIDS_PROFILE_AVATAR,
      isKids: true,
      createdAt: new Date().toISOString()
    };
    database.profiles.push(kidsProfile);
  }

  normalProfiles.forEach(profile => { profile.isKids = false; });
  kidsProfile.name = KIDS_PROFILE_NAME;
  kidsProfile.isKids = true;
  const allowedIds = new Set([...normalProfiles.map(profile => profile.id), kidsProfile.id]);
  database.profiles = database.profiles.filter(profile => profile.email !== email || allowedIds.has(profile.id));
  saveDatabase(database);
  return [...normalProfiles, kidsProfile];
}

function ensureCurrentProfileRecord() {
  if (!currentUser) return;
  const database = getDatabase();
  const email = currentUser.email || "guest";
  const name = currentUser.name || "Guest";
  const exists = database.profiles.some(profile => profile.email === email && profile.name === name);
  if (!exists) upsertProfile({ name, avatar: selectedAvatar });
}

function avatarMarkup(avatarName, label) {
  const avatar = avatars.find(item => item.name === avatarName) || getSelectedAvatar();
  return `
    <span class="avatar-wrap ${avatar.image ? "has-avatar-image" : ""}" style="--avatar-color: ${avatar.color}" aria-hidden="true">
      <span>${avatar.image ? avatarImageMarkup(avatar) : (label || "G").slice(0, 1)}</span>
    </span>
  `;
}

function renderProfileCards() {
  const row = document.getElementById("profilesRow");
  if (!row) return;
  const profiles = getCurrentProfiles();
  const activeId = getCurrentProfileId();
  const cards = profiles.map(profile => {
    const idAttr = escapeHtmlAttr(profile.id || "");
    const nameAttr = escapeHtmlAttr(profile.name || "Guest");
    const dashboardName = profile.isKids ? "Children" : (profile.name || "Guest");
    const avatarAttr = escapeHtmlAttr(profile.avatar || selectedAvatar);
    const selected = activeId && profile.id === activeId;
    return `
      <button class="profile-bubble ${selected ? "active is-selected" : ""}" type="button" data-profile-id="${idAttr}" data-profile-name="${nameAttr}" data-profile-avatar="${avatarAttr}" onclick="handleProfileBubbleClick(event, this.dataset.profileName, this.dataset.profileAvatar, this.dataset.profileId)" aria-pressed="${selected ? "true" : "false"}">
        <span class="profile-avatar-shell">
          ${avatarMarkup(profile.avatar || selectedAvatar, dashboardName)}
          <span class="profile-selected-tick" aria-hidden="true">&#10003;</span>
        </span>
        <span class="profile-name-line">
          <strong>${dashboardName}</strong>
          <span class="profile-name-edit-icon" role="button" tabindex="0" data-profile-id="${idAttr}" data-profile-name="${nameAttr}" data-profile-avatar="${avatarAttr}" aria-label="Edit ${nameAttr} profile" onpointerdown="event.stopPropagation()" onclick="editProfileAvatarFromIcon(event, this.dataset.profileName, this.dataset.profileAvatar, this.dataset.profileId)" onkeydown="if(event.key === 'Enter' || event.key === ' '){ editProfileAvatarFromIcon(event, this.dataset.profileName, this.dataset.profileAvatar, this.dataset.profileId); }"></span>
        </span>
      </button>
    `;
  });

  const normalCount = profiles.filter(profile => !profile.isKids).length;
  if (normalCount < MAX_NORMAL_PROFILES) {
    cards.push(`
      <button class="profile-bubble add-profile-bubble" type="button" onclick="showAvatarPicker(true)" aria-label="Add profile">
        <span class="add-profile-plus" aria-hidden="true">+</span>
        <span class="profile-name-line"><strong>Add Profile</strong></span>
      </button>
    `);
  }

  row.innerHTML = cards.join("");
}

function editProfileAvatarFromIcon(event, name, avatarName, profileId = null) {
  event?.preventDefault?.();
  event?.stopPropagation?.();
  event?.stopImmediatePropagation?.();
  openProfileAvatar(name, avatarName, profileId);
}

document.addEventListener("click", (event) => {
  const editIcon = event.target.closest?.(".profile-name-edit-icon");
  if (!editIcon) return;
  const name = editIcon.dataset.profileName || "Guest";
  const avatarName = editIcon.dataset.profileAvatar || selectedAvatar;
  const profileId = editIcon.dataset.profileId || null;
  editProfileAvatarFromIcon(event, name, avatarName, profileId);
}, true);

function handleProfileBubbleClick(event, name, avatarName, profileId = "") {
  if (event?.target?.closest?.(".profile-name-edit-icon")) {
    editProfileAvatarFromIcon(event, name, avatarName, profileId);
    return;
  }
  return;
}

function setProfileEditMode(isEditing) {
  document.querySelector(".profile-section-profiles")?.classList.toggle("is-editing-profiles", isEditing);
}

function renderEditProfiles() {
  const list = document.getElementById("editProfilesList");
  if (!list) return;
  list.innerHTML = getCurrentProfiles().map(profile => {
    const nameArg = JSON.stringify(profile.name || "Guest");
    const avatarArg = JSON.stringify(profile.avatar || selectedAvatar);
    return `
      <button class="edit-profile-preview" type="button" onclick="returnToProfileHomeFromLeftPane(event)" aria-label="Back to profile home">
        ${avatarMarkup(profile.avatar || selectedAvatar, profile.name || "Guest")}
        <strong>${profile.name || "Guest"}</strong>
      </button>
    `;
  }).join("");
}

function openProfileAvatar(name, avatarName, profileId = null) {
  const email = currentUser?.email || "guest";
  const database = getDatabase();
  const editingProfile = database.profiles.find(profile => profile.email === email && (profile.id === profileId || profile.name === name));
  editingProfileId = editingProfile?.id || null;
  editingProfileName = name || currentUser?.name || "Guest";
  selectedAvatar = avatarName || selectedAvatar;
  storageSet("vglopixsAvatar", selectedAvatar);
  showAvatarPicker(false);
}

function deleteEditingProfile() {
  if (addingProfile || !editingProfileName || !currentUser) return;
  const email = currentUser.email || "guest";
  const name = editingProfileName;
  if (!confirm(`Delete profile "${name}"?`)) return;

  const database = getDatabase();
  database.profiles = database.profiles.filter(
    profile => !(profile.email === email && profile.name === name)
  );
  saveDatabase(database);

  const remaining = database.profiles.filter(profile => profile.email === email);
  const nextNormalProfile = remaining.find(profile => !profile.isKids);
  if (currentUser.name === name) {
    currentUser.name = nextNormalProfile?.name || getLoginProfileName();
    selectedAvatar = nextNormalProfile?.avatar || selectedAvatar;
    storageSet("vglopixsAvatar", selectedAvatar);
  }

  editingProfileName = null;
  editingProfileId = null;
  backToMySpace();
  updateProfile();
  showToast("Profile deleted");
}

function updateAvatarCircle() {
  renderProfileCards();
  renderEditProfiles();
}

function updateEditProfilePreview() {
  renderEditProfiles();
}

function updateAvatarPreview() {
  const avatar = getSelectedAvatar();
  const circle = document.getElementById("avatarPreviewCircle");
  const symbol = document.getElementById("avatarPreviewSymbol");
  if (!circle || !symbol) return;

  circle.style.setProperty("--avatar-color", avatar.color);
  symbol.innerHTML = avatar.image ? `<img class="avatar-image" src="${avatar.image}" alt="${avatar.name}">` : avatar.symbol;
  symbol.style.color = avatar.color;
  circle.classList.toggle("has-avatar-image", Boolean(avatar.image));
}

function saveAvatarProfile() {
  const profiles = getCurrentProfiles();
  const normalCount = profiles.filter(profile => !profile.isKids).length;
  const name = formatUserName(document.getElementById("avatarNameInput")?.value.trim() || `Profile ${Math.min(normalCount + 1, MAX_NORMAL_PROFILES)}`);
  if (addingProfile && normalCount >= MAX_NORMAL_PROFILES) {
    showToast("Only 5 normal profiles can be added");
    return;
  }
  if (addingProfile) ensureCurrentProfileRecord();
  const database = getDatabase();
  const email = currentUser?.email || "guest";
  const editingProfile = !addingProfile
    ? database.profiles.find(profile => profile.email === email && (profile.id === editingProfileId || profile.name === editingProfileName))
    : null;
  if (currentUser && !editingProfile?.isKids) currentUser.name = name;
  const wasAddingProfile = addingProfile;
  const wasAddingFromWatching = addingProfileFromWatching;
  const savedProfileId = addingProfile ? `profile_${Date.now()}` : editingProfile?.id;
  upsertProfile({
    id: savedProfileId,
    name,
    avatar: selectedAvatar,
    isKids: editingProfile?.isKids,
    forceNew: addingProfile
  });
  addingProfile = false;
  addingProfileFromWatching = false;
  editingProfileName = null;
  editingProfileId = null;
  if (wasAddingProfile && wasAddingFromWatching) {
    activateViewingProfile({ id: savedProfileId, name, avatar: selectedAvatar });
    managingProfilesFromWatching = false;
    profileSelectionRequired = false;
    updateProfile();
    closeProfile();
    scrollHome();
    showToast("Profile saved");
    return;
  }
  updateProfile();
  if (managingProfilesFromWatching) {
    closeProfile();
    profileSelectionRequired = true;
    openWatchingGate();
  } else {
    backToMySpace();
  }
  showToast("Profile saved");
}

function openProfileEditor() {
  hideSpaceSections();
  document.getElementById("profileEditForm")?.classList.remove("hidden");
  setProfileEditMode(true);
  const editNameInput = document.getElementById("editNameInput");
  const editEmailInput = document.getElementById("editEmailInput");
  if (editNameInput) editNameInput.value = currentUser?.name || "";
  if (editEmailInput) editEmailInput.value = currentUser?.email || "";
  updateEditProfilePreview();
  rememberProfileStep("edit");
}

function getFooterPageCopy(title) {
  const page = Array.from(document.querySelectorAll("#footerPageContent [data-footer-title]"))
    .find(item => item.dataset.footerTitle === title);
  return page?.textContent?.trim() || "This INDFLIXS page will open here.";
}

function openFooterPage(title) {
  document.getElementById("profilePanel")?.classList.remove("help-split");
  document.getElementById("mySpaceHome")?.classList.add("hidden");
  document.getElementById("subscribeSection")?.classList.add("hidden");
  document.getElementById("helpSettingsSection")?.classList.add("hidden");
  document.getElementById("avatarSection")?.classList.add("hidden");
  document.getElementById("profileEditForm")?.classList.add("hidden");
  setProfileEditMode(false);
  setText("footerPageTitle", title);
  setText("footerPageCopy", getFooterPageCopy(title));
  document.getElementById("footerLeadershipBlock")?.classList.toggle("hidden", title !== "About Us");
  document.getElementById("footerPageSection")?.classList.remove("hidden");
  rememberProfileStep("footer");
}

function openSocialLink(platform) {
  const links = {
    Facebook: "https://www.facebook.com/",
    Twitter: "https://twitter.com/",
    Instagram: "https://www.instagram.com/",
    YouTube: "https://www.youtube.com/"
  };
  window.open(links[platform] || "https://www.google.com/search?q=V+INDFLIXS", "_blank", "noopener,noreferrer");
}

function saveProfileEdit(event) {
  event.preventDefault();
  const editNameInput = document.getElementById("editNameInput");
  const editEmailInput = document.getElementById("editEmailInput");
  currentUser = {
    ...(currentUser || {}),
    name: formatUserName(editNameInput?.value.trim() || currentUser?.name || "User"),
    loginName: formatUserName(currentUser?.loginName || editNameInput?.value.trim() || currentUser?.name || "User"),
    email: editEmailInput?.value.trim() || currentUser?.email || "",
    activeProfileId: currentUser?.activeProfileId || currentProfileId || "",
    activeProfileName: currentUser?.activeProfileName || ""
  };
  persistCurrentLogin();
  upsertLoginMember(currentUser);
  updateProfile();
  document.getElementById("profileEditForm")?.classList.add("hidden");
  setProfileEditMode(false);
  showToast("Profile updated");
}

function renderWatchlist() {
  const database = getDatabase();
  const grid = document.getElementById("watchlistGrid");
  const count = document.getElementById("watchlistCount");
  const profileLabel = document.getElementById("myListProfileName");
  const title = document.getElementById("myListTitle");
  const watchedTitle = document.getElementById("watchedListTitle");
  const profileName = formatUserName(getCurrentProfileName());
  if (!grid || !count) return;
  if (title) title.textContent = `${profileName}'s List`;
  if (watchedTitle) watchedTitle.textContent = `Continue Watching for ${profileName}`;
  if (profileLabel) profileLabel.textContent = `Only ${profileName}'s saved titles`;

  const items = (database.watchlist || [])
    .filter(recordBelongsToCurrentUser)
    .map(watchlistEntryToItem)
    .filter(Boolean);

  count.textContent = `${items.length} ${items.length === 1 ? "title" : "titles"}`;
  grid.innerHTML = items.length
    ? items.map(item => makeWatchlistPoster(item)).join("")
    : '<p class="empty-state">No titles added yet.</p>';
  mountPosterRowArrows();
  renderWatchedList();
}

function renderWatchedList() {
  const grid = document.getElementById("watchedListGrid");
  const count = document.getElementById("watchedListCount");
  if (!grid || !count) return;

  const database = getDatabase();
  const seen = new Set();
  const items = (database.continueWatching || [])
    .filter(recordBelongsToCurrentUser)
    .filter(record => {
      if (seen.has(record.id)) return false;
      seen.add(record.id);
      return true;
    });

  count.textContent = `${items.length} ${items.length === 1 ? "video" : "videos"}`;
  grid.innerHTML = items.length
    ? items.map(record => makeWatchedPoster(record)).join("")
    : '<p class="empty-state">Watch a video and it will appear here.</p>';
  mountPosterRowArrows();
}

function setMyListMode(enabled) {
  document.getElementById("mySpaceHome")?.classList.toggle("my-list-mode", enabled);
  document.getElementById("myListSection")?.classList.toggle("hidden", !enabled);
}

function openMyList() {
  if (!hasActiveProfile()) {
    pendingPanelView = "myList";
    if (requireProfileSelection("Login first to open My List.")) return;
  } else {
    pendingPanelView = null;
  }

  document.getElementById("profilePanel")?.classList.remove("hidden");
  document.body.classList.add("profile-open");
  hideSpaceSections();
  setMyListMode(true);
  renderWatchlist();
  renderWatchedList();
  profileViewStack = ["myList"];
  try {
    history.pushState({ vglopixsProfileView: "myList" }, "", location.href);
  } catch {
    // Browser history may be unavailable in some local preview modes.
  }
}

function renderContinueWatching() {
  const grid = document.getElementById("continueGrid");
  const heading = document.getElementById("continueHeading");
  if (!grid || !heading) return;

  const database = getDatabase();
  const items = (database.continueWatching || [])
    .filter(recordBelongsToCurrentUser)
    .slice(0, 6);

  heading.textContent = `Continue Watching for ${formatUserName(getCurrentProfileName() || "You")}`;
  grid.innerHTML = items.length ? items.map(record => {
    const item = watchlistEntryToItem(record) || record;
    const key = encodeURIComponent(JSON.stringify(item)).replace(/'/g, "%27");
    const continueId = encodeURIComponent(record.id || "").replace(/'/g, "%27");
    const percent = Math.max(3, Math.min(100, Math.round((record.percent || 0) * 100)));
    return `
      <article class="continue-card" onclick="playTrailerRecordByKey('${key}', true)" ondblclick="playTrailerRecordByKey('${key}', true)">
        <button class="continue-remove-btn" type="button" onclick="event.stopPropagation(); removeContinueWatching('${continueId}')" aria-label="Remove ${escapeHtmlAttr(record.title || "video")} from Continue Watching" title="Remove from Continue Watching">&times;</button>
        <img src="${resolvePosterImage(item) || record.img || newLogoImageUrl}" alt="${record.title}" loading="lazy">
        <div>
          <strong>${record.title}</strong>
          <span>${formatPlayerTime(record.time || 0)} watched</span>
          <span class="continue-progress"><i style="width: ${percent}%"></i></span>
        </div>
      </article>
    `;
  }).join("") : "<p class=\"empty-state\">Start a video and it will appear here.</p>";
}

function removeContinueWatching(encodedId) {
  const id = decodeURIComponent(encodedId || "");
  const database = getDatabase();
  database.continueWatching = (database.continueWatching || []).filter(record => {
    return !recordBelongsToCurrentUser(record) || record.id !== id;
  });
  saveDatabase(database);
  storageSet(continueWatchingKey, JSON.stringify(database.continueWatching));
  renderContinueWatching();
  renderWatchedList();
  showToast("Removed from Continue Watching");
}

function renderSettings() {
  setText("settingsEmail", currentUser?.email || "Login required");
  const toggle = document.getElementById("parentalLockToggle");
  if (toggle) toggle.checked = storageGet("vglopixsParentalLock") === "on";
  const list = document.getElementById("deviceList");
  if (!list) return;

  list.innerHTML = [
    { icon: "&#9647;", title: "Mobile Phone", used: "Last used : 11 Days Ago" },
    { icon: "&#9645;", title: "Web Browser", used: "Last used : Today" }
  ].map(device => `
    <div class="device-card slim">
      <span class="device-icon">${device.icon}</span>
      <div><strong>${device.title}</strong><small>${device.used}</small></div>
      <button class="secondary-btn" type="button" onclick="showToast('Device logged out')">Log Out</button>
    </div>
  `).join("");
}

function showSettingsDetail(type, button) {
  document.querySelectorAll(".settings-item").forEach(item => item.classList.remove("active"));
  button?.classList.add("active");
  document.getElementById("parentalLockPanel")?.classList.toggle("hidden", type !== "parental");
  document.getElementById("helpCenterPanel")?.classList.toggle("hidden", type !== "help");
}

function toggleParentalLock(enabled) {
  storageSet("vglopixsParentalLock", enabled ? "on" : "off");
  showToast(`Parental Lock ${enabled ? "On" : "Off"}`);
}

async function loadPhysicalDatabaseTitles() {
  return;
}
async function loadBackendTitles() {
  if (location.protocol === "file:") return;
  try {
    const response = await fetch("/api/titles");
    if (!response.ok) return;
    const apiTitles = (await response.json()).map(mapApiTitle);
    mergeTitles(apiTitles);
    renderRows();
  } catch {
    // Static hosting is expected to miss backend APIs.
  }
}

function showPlans(planId, button) {
  document.querySelectorAll(".premium-plans .tab-btn").forEach(btn => {
    btn.classList.remove("active");
  });
  button?.classList.add("active");

  document.querySelectorAll(".premium-plans .plan-group").forEach(group => {
    group.classList.remove("active");
  });
  document.getElementById(planId)?.classList.add("active");
}

function openPaymentOptions(planName, price) {
  selectedPaymentPlan = { planName, price };
  document.querySelectorAll(".premium-plans .plan-card").forEach(card => card.classList.remove("is-selected"));
  document.activeElement?.closest(".plan-card")?.classList.add("is-selected");
  const planText = document.getElementById("paymentPlanText");
  if (planText) planText.textContent = `${planName} - ${price}`;
  const panel = document.getElementById("paymentPanel");
  panel?.classList.remove("hidden");
  panel?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function closePaymentOptions() {
  document.getElementById("paymentPanel")?.classList.add("hidden");
}

function confirmPlanPayment(paymentMethod) {
  if (!selectedPaymentPlan) return;
  const { planName, price } = selectedPaymentPlan;
  closePaymentOptions();
  subscribe(planName, price, paymentMethod);
}

function subscribe(planName, price, paymentMethod = "UPI") {
  if (!currentUser) {
    pendingPlan = { planName, price, paymentMethod };
    showToast("Login first to complete payment.");
    openLogin();
    return;
  }

  currentPlan = `${planName} - ${price}`;
  upsertSubscriptionMember(currentUser, planName, price);
  updateProfile();
  showToast(`Payment selected: ${paymentMethod}. Plan activated: ${currentPlan}`);
}

function openLogin() {
  clearLoginFields();
  document.getElementById("loginDetailsForm")?.classList.remove("hidden");
  document.getElementById("otpForm")?.classList.add("hidden");
  setText("loginMailStatus", "");
  setText("otpDemoText", "");
  document.getElementById("loginModal")?.classList.remove("hidden");
  document.getElementById("nameInput")?.focus();
}

function closeLogin() {
  stopOtpTimer();
  document.getElementById("loginModal")?.classList.add("hidden");
  document.getElementById("otpForm")?.classList.add("hidden");
  document.getElementById("loginDetailsForm")?.classList.remove("hidden");
}

function clearLoginFields() {
  ["nameInput", "emailInput", "phoneInput"].forEach(id => {
    const input = document.getElementById(id);
    if (input) input.value = "";
  });
  const countryCodeInput = document.getElementById("countryCodeInput");
  if (countryCodeInput) countryCodeInput.value = "+91";
  syncCountryCodePicker("+91", "in");
  clearOtpBoxes();
  pendingLogin = null;
  generatedOtp = "";
  stopOtpTimer();
}

const PHONE_FORMATS = {
  in: {
    placeholder: "98765 43210",
    maxDigits: 10,
    format: digits => digits.replace(/(\d{5})(\d{0,5})/, (_, first, second) => second ? `${first} ${second}` : first)
  },
  us: {
    placeholder: "(555) 123-4567",
    maxDigits: 10,
    format: digits => {
      if (digits.length <= 3) return digits ? `(${digits}` : "";
      if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
      return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
    }
  },
  ca: {
    placeholder: "(555) 123-4567",
    maxDigits: 10,
    format: digits => {
      if (digits.length <= 3) return digits ? `(${digits}` : "";
      if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
      return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
    }
  },
  gb: {
    placeholder: "07123 456789",
    maxDigits: 11,
    format: digits => digits.replace(/(\d{5})(\d{0,6})/, (_, first, second) => second ? `${first} ${second}` : first)
  },
  fr: {
    placeholder: "06 12 34 56 78",
    maxDigits: 10,
    format: digits => digits.match(/.{1,2}/g)?.join(" ") || ""
  }
};

const DEFAULT_PHONE_FORMAT = {
  placeholder: "Phone Number",
  maxDigits: 10,
  format: digits => digits
};

function getPhoneFormat(iso) {
  return PHONE_FORMATS[String(iso || "").toLowerCase()] || DEFAULT_PHONE_FORMAT;
}

function digitsOnly(value = "") {
  return String(value).replace(/\D/g, "");
}

function formatPhoneForCountry(value, iso) {
  const config = getPhoneFormat(iso);
  return config.format(digitsOnly(value).slice(0, config.maxDigits));
}

function updatePhoneInputFormat() {
  const phoneInput = document.getElementById("phoneInput");
  if (!phoneInput) return;
  const iso = document.getElementById("countryCodePicker")?.dataset.country || "in";
  const config = getPhoneFormat(iso);
  phoneInput.placeholder = config.placeholder;
  phoneInput.value = formatPhoneForCountry(phoneInput.value, iso);
}
function validateLoginDetails(login) {
  if (!/^[A-Za-z][A-Za-z ]{1,39}$/.test(login.name)) return "Name must use A-Z letters only.";
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(login.email)) return "Email must be lowercase and valid.";
  const iso = document.getElementById("countryCodePicker")?.dataset.country || "in";
  const config = getPhoneFormat(iso);
  if (digitsOnly(login.phone).length !== config.maxDigits) return `Phone number must match ${config.placeholder}.`;
  return "";
}

function createOtp() {
  generatedOtp = String(Math.floor(1000 + Math.random() * 9000));
}

function clearOtpBoxes() {
  document.querySelectorAll(".otp-digit").forEach(input => { input.value = ""; });
  updateVerifyOtpButton();
}

function getEnteredOtp() {
  return Array.from(document.querySelectorAll(".otp-digit")).map(input => input.value.trim()).join("");
}

function updateVerifyOtpButton() {
  const canVerify = Boolean(generatedOtp) && otpResendRemaining > 0 && getEnteredOtp().length === 4;
  document.getElementById("verifyOtpBtn")?.classList.toggle("hidden", !canVerify);
}

function focusFirstOtpBox() {
  clearOtpBoxes();
  document.querySelector(".otp-digit")?.focus();
}

function startOtpTimer() {
  stopOtpTimer();
  otpResendRemaining = OTP_RESEND_SECONDS;
  updateResendOtpButton();
  otpResendTimer = setInterval(() => {
    otpResendRemaining -= 1;
    updateResendOtpButton();
    updateVerifyOtpButton();
    if (otpResendRemaining <= 0) {
      generatedOtp = "";
      clearOtpBoxes();
      setText("otpDemoText", "OTP expired. Please request a new OTP.");
      stopOtpTimer(false);
    }
  }, 1000);
}

function stopOtpTimer(resetButton = true) {
  if (otpResendTimer) clearInterval(otpResendTimer);
  otpResendTimer = null;
  if (resetButton) otpResendRemaining = 0;
  updateResendOtpButton();
}

function updateResendOtpButton() {
  const button = document.getElementById("resendOtpBtn");
  if (!button) return;
  if (otpResendRemaining > 0) {
    button.disabled = true;
    button.textContent = `Resend OTP in ${otpResendRemaining}s`;
  } else {
    button.disabled = false;
    button.textContent = "Resend OTP";
  }
}


function countryFlagSrc(iso = "in") {
  return `flags/${String(iso || "in").toLowerCase()}.png`;
}

function syncCountryCodePicker(code = "+91", iso = "in") {
  const input = document.getElementById("countryCodeInput");
  const flagEl = document.getElementById("countryCodeFlag");
  const valueEl = document.getElementById("countryCodeValue");
  const picker = document.getElementById("countryCodePicker");
  const normalizedIso = String(iso || "in").toLowerCase();
  if (input) input.value = code;
  if (flagEl) {
    flagEl.innerHTML = `<img class="country-flag-img" src="${countryFlagSrc(normalizedIso)}" alt="" width="20" height="15">`;
  }
  if (valueEl) valueEl.textContent = code;
  if (picker) picker.dataset.country = normalizedIso;
  updatePhoneInputFormat();
}

function toggleCountryCodeMenu(forceOpen) {
  const menu = document.getElementById("countryCodeMenu");
  const button = document.getElementById("countryCodeButton");
  if (!menu || !button) return;
  const open = typeof forceOpen === "boolean" ? forceOpen : menu.classList.contains("hidden");
  menu.classList.toggle("hidden", !open);
  button.setAttribute("aria-expanded", open ? "true" : "false");
}

function selectCountryCode(code, iso) {
  syncCountryCodePicker(code, iso);
  document.getElementById("phoneInput")?.focus();
  toggleCountryCodeMenu(false);
}

document.addEventListener("click", event => {
  const picker = document.getElementById("countryCodePicker");
  if (picker && !picker.contains(event.target)) toggleCountryCodeMenu(false);
});

document.addEventListener("input", event => {
  if (event.target?.id === "phoneInput") updatePhoneInputFormat();
  if (["nameInput", "avatarNameInput", "editNameInput"].includes(event.target?.id)) {
    const enteredName = event.target.value;
    event.target.value = enteredName.trim() ? formatUserName(enteredName) : enteredName;
  }
});
async function requestOtp(event) {
  event.preventDefault();
  const status = document.getElementById("loginMailStatus");
  const nameInput = document.getElementById("nameInput");
  const emailInput = document.getElementById("emailInput");
  const phoneInput = document.getElementById("phoneInput");
  if (!nameInput || !emailInput || !phoneInput) return;
  pendingLogin = {
    name: formatUserName(nameInput.value),
    email: emailInput.value.trim(),
    countryCode: document.getElementById("countryCodeInput")?.value || "+91",
    phone: formatPhoneForCountry(
      phoneInput.value.trim(),
      document.getElementById("countryCodePicker")?.dataset.country || "in"
    )
  };
  nameInput.value = pendingLogin.name;

  const error = validateLoginDetails(pendingLogin);
  if (error) {
    if (status) status.textContent = error;
    showToast(error);
    return;
  }

  createOtp();
  document.getElementById("loginDetailsForm")?.classList.add("hidden");
  document.getElementById("otpForm")?.classList.remove("hidden");
  setText("otpPhoneText", `${pendingLogin.countryCode} ${pendingLogin.phone}`);
  setText("otpDemoText", `Demo OTP: ${generatedOtp}`);
  updateVerifyOtpButton();
  focusFirstOtpBox();
  startOtpTimer();
}

function resendOtp() {
  if (!pendingLogin || otpResendRemaining > 0) return;
  createOtp();
  setText("otpDemoText", `Demo OTP: ${generatedOtp}`);
  focusFirstOtpBox();
  startOtpTimer();
  showToast("OTP resent");
}

document.addEventListener("input", (event) => {
  const input = event.target.closest?.(".otp-digit");
  if (!input) return;
  input.value = input.value.replace(/\D/g, "").slice(0, 1);
  if (input.value) input.nextElementSibling?.focus?.();
  updateVerifyOtpButton();
});

document.addEventListener("keydown", (event) => {
  const input = event.target.closest?.(".otp-digit");
  if (!input) return;
  if (event.key === "Backspace" && !input.value) input.previousElementSibling?.focus?.();
});

document.addEventListener("paste", (event) => {
  const input = event.target.closest?.(".otp-digit");
  if (!input) return;
  event.preventDefault();
  const digits = (event.clipboardData?.getData("text") || "").replace(/\D/g, "").slice(0, 4).split("");
  document.querySelectorAll(".otp-digit").forEach((box, index) => { box.value = digits[index] || ""; });
  updateVerifyOtpButton();
});

async function sendThankYouEmail(user) {
  const status = document.getElementById("loginMailStatus");
  if (!user?.email) return;

  try {
    const response = await fetch("/api/thank-you-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(user)
    });
    const result = await response.json().catch(() => ({}));
    const mailStatus = result.mail?.status;

    if (response.ok && mailStatus === "sent") {
      if (status) status.textContent = "Congratulations mail sent.";
      showToast(`Congratulations mail sent to ${user.email}`);
    } else if (mailStatus?.startsWith("queued")) {
      if (status) status.textContent = "Mail queued. SMTP setup needed.";
      showToast("Mail queued. Add SMTP details to send inbox mail.");
    } else {
      if (status) status.textContent = "Mail could not send.";
      showToast("Mail could not send. Check backend SMTP.");
    }
  } catch {
    if (status) status.textContent = "Mail will send when backend is connected.";
    showToast("Mail backend is not connected.");
  }
}

async function completeBackendLogin(user) {
  const status = document.getElementById("loginMailStatus");
  if (!user?.email || location.protocol === "file:") return null;

  const response = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(user)
  });
  const result = await response.json().catch(() => ({}));
  const mailStatus = result.mail?.status || "";

  if (mailStatus === "sent") {
    if (status) status.textContent = "Login saved. Congratulations mail sent.";
    showToast(`Congratulations mail sent to ${user.email}`);
  } else if (mailStatus.startsWith("queued")) {
    if (status) status.textContent = "Login saved. Mail queued. Add SMTP details.";
    showToast("Login saved. Add SMTP details to send inbox mail.");
  } else if (!response.ok) {
    if (status) status.textContent = "Login saved locally. Backend mail failed.";
    showToast("Backend mail failed. Check SMTP settings.");
  }

  return result;
}

function backToLoginDetails() {
  stopOtpTimer();
  clearOtpBoxes();
  document.getElementById("otpForm")?.classList.add("hidden");
  document.getElementById("loginDetailsForm")?.classList.remove("hidden");
  document.getElementById("phoneInput")?.focus();
}

function verifyOtp(event) {
  event.preventDefault();
  const enteredOtp = getEnteredOtp();
  if (!generatedOtp || otpResendRemaining <= 0) {
    setText("otpDemoText", "OTP expired. Please request a new OTP.");
    showToast("OTP expired. Please request a new OTP.");
    clearOtpBoxes();
    return;
  }
  if (enteredOtp.length !== 4 || enteredOtp !== generatedOtp) {
    setText("otpDemoText", "Invalid OTP. Please try again.");
    showToast("Invalid OTP. Please try again.");
    focusFirstOtpBox();
    return;
  }

  currentUser = pendingLogin || {
    name: document.getElementById("nameInput")?.value.trim() || "User",
    email: document.getElementById("emailInput")?.value.trim() || "",
    phone: document.getElementById("phoneInput")?.value.trim() || ""
  };
  currentUser.loginName = currentUser.loginName || currentUser.name;
  stopOtpTimer();
  finishLogin();
}

function login(event) {
  requestOtp(event);
}

function syncLoginProfileName(user) {
  if (!user?.email) return;
  const database = getDatabase();
  const profile = database.profiles.find(item => item.email === user.email && !item.isKids && item.name !== KIDS_PROFILE_NAME);
  if (!profile) return;
  profile.name = user.name || profile.name;
  profile.updatedAt = new Date().toISOString();
  saveDatabase(database);
}

function isValidAvatarName(name) {
  return Boolean(name && avatars.some(avatar => avatar.name === name));
}

function applyLoginDefaultAvatars(user) {
  if (!user?.email) return;
  const database = getDatabase();
  let changed = false;
  database.profiles.forEach(profile => {
    if (profile.email !== user.email) return;
    if (isValidAvatarName(profile.avatar)) return;
    profile.avatar = profile.isKids ? KIDS_PROFILE_AVATAR : DEFAULT_PROFILE_AVATAR;
    profile.updatedAt = new Date().toISOString();
    changed = true;
  });
  if (changed) saveDatabase(database);
}

function syncLoginSelectedAvatar(user) {
  if (!user?.email) return;
  const database = getDatabase();
  const profile = database.profiles.find(item => item.email === user.email && !item.isKids && item.name !== KIDS_PROFILE_NAME)
    || database.profiles.find(item => item.email === user.email && !item.isKids);
  if (!isValidAvatarName(profile?.avatar)) return;
  selectedAvatar = profile.avatar;
  storageSet("vglopixsAvatar", selectedAvatar);
}

function activateLoginDefaultProfile(user) {
  if (!user?.email) return;
  const profiles = getCurrentProfiles();
  const profile = profiles.find(item => !item.isKids) || profiles[0];
  if (!profile) return;
  activateViewingProfile(profile);
}

function activateViewingProfile(profile) {
  if (!profile || !currentUser) return;
  currentProfileId = profile.id || normalizeOwnerPart(profile.name || "default");
  currentUser.name = profile.name || currentUser.name;
  currentUser.activeProfileId = currentProfileId;
  currentUser.activeProfileName = profile.name || currentUser.name;
  selectedAvatar = profile.avatar || selectedAvatar;
  storageSet("vglopixsAvatar", selectedAvatar);
  persistCurrentLogin();
}

function hasActiveProfile() {
  return Boolean(currentUser && getCurrentProfileId());
}

function restoreSavedActiveProfile(savedLogin) {
  if (!savedLogin?.activeProfileId || !currentUser) return false;
  const profile = getCurrentProfiles().find(item => item.id === savedLogin.activeProfileId);
  if (!profile) return false;
  activateViewingProfile(profile);
  return true;
}

function persistCurrentLogin() {
  if (!currentUser?.email) return;
  storageSet(currentLoginKey, JSON.stringify({
    name: currentUser.loginName || currentUser.name || "User",
    loginName: currentUser.loginName || currentUser.name || "User",
    email: currentUser.email,
    phone: currentUser.phone || "",
    activeProfileId: currentUser.activeProfileId || currentProfileId || "",
    activeProfileName: currentUser.activeProfileName || ""
  }));
}

function renderWatchingGateProfiles() {
  const grid = document.getElementById("watchingProfilesGrid");
  if (!grid || !currentUser) return;
  const profiles = getCurrentProfiles();
  const activeId = getCurrentProfileId();
  const cards = profiles.map(profile => {
    const idAttr = escapeHtmlAttr(profile.id || "");
    const nameAttr = escapeHtmlAttr(profile.name || "Guest");
    const selected = activeId && profile.id === activeId;
    return `
      <article class="watching-profile-card ${selected ? "is-selected" : ""}">
        <button class="watching-profile-select" type="button" data-profile-id="${idAttr}" onclick="selectWatchingProfile(this.dataset.profileId)" aria-label="Watch as ${nameAttr}">
          <span class="watching-avatar-shell">
            ${avatarMarkup(profile.avatar || selectedAvatar, profile.name || "Guest")}
            <span class="watching-selected-tick" aria-hidden="true">&#10003;</span>
          </span>
          <span class="watching-profile-name-line">
            <strong>${profile.name || "Guest"}</strong>
          </span>
        </button>
        <button class="watching-manage-btn" type="button" data-profile-id="${idAttr}" data-profile-name="${nameAttr}" data-profile-avatar="${escapeHtmlAttr(profile.avatar || selectedAvatar)}" onclick="editWatchingProfile(event, this.dataset.profileName, this.dataset.profileAvatar, this.dataset.profileId)">Manage Profile</button>
      </article>
    `;
  });
  if (profiles.filter(profile => !profile.isKids).length < MAX_NORMAL_PROFILES) {
    cards.push(`
      <article class="watching-profile-card watching-profile-add">
        <button class="watching-profile-select" type="button" onclick="addWatchingProfile()" aria-label="Add profile">
          <span class="watching-add-plus" aria-hidden="true">+</span>
          <span class="watching-profile-name-line"><strong>Add Profile</strong></span>
        </button>
      </article>
    `);
  }
  grid.innerHTML = cards.join("");
}

function updateLoginNavButton() {
  const btn = document.getElementById("loginNavBtn");
  if (!btn) return;
  if (hasActiveProfile()) {
    const profileName = formatUserName(getCurrentProfileName());
    btn.textContent = profileName;
    btn.title = profileName;
    btn.setAttribute("aria-label", profileName);
    return;
  }
  btn.textContent = "Login";
  btn.title = "Login";
  btn.setAttribute("aria-label", "Login");
}

function handleLoginNavClick() {
  if (hasActiveProfile()) {
    openProfile();
    return;
  }
  openLogin();
}

function resetWatchingGateView() {
  document.getElementById("watchingGate")?.classList.remove("profile-confirming");
  const watchingGrid = document.getElementById("watchingProfilesGrid");
  watchingGrid?.classList.remove("hidden", "selection-confirming");
  watchingGrid?.querySelectorAll(".watching-profile-card.is-confirming")
    .forEach(card => card.classList.remove("is-confirming"));
  document.querySelector(".watching-gate-head")?.classList.remove("hidden");
  document.getElementById("watchingProfileChosen")?.classList.add("hidden");
}

function showWatchingProfileChosen(profile) {
  const grid = document.getElementById("watchingProfilesGrid");
  const chosen = document.getElementById("watchingProfileChosen");
  const head = document.querySelector(".watching-gate-head");
  const avatarHost = document.getElementById("watchingChosenAvatar");
  const nameEl = document.getElementById("watchingChosenName");
  grid?.classList.add("hidden");
  head?.classList.add("hidden");
  if (avatarHost) {
    avatarHost.innerHTML = avatarMarkup(profile.avatar || selectedAvatar, profile.name || "Guest");
  }
  if (nameEl) nameEl.textContent = profile.name || "Guest";
  chosen?.classList.remove("hidden");
}

function requireProfileSelection(message) {
  if (!currentUser) {
    showToast(message || "Login first.");
    openLogin();
    return true;
  }
  if (hasActiveProfile()) return false;
  openWatchingGate();
  return true;
}

function openWatchingGate() {
  if (!currentUser) return;
  if (hasActiveProfile() && !profileSelectionRequired) {
    closeWatchingGate();
    return;
  }
  closeProfile();
  closePlayer();
  closeLogin();
  resetWatchingGateView();
  renderWatchingGateProfiles();
  document.getElementById("watchingGate")?.classList.remove("hidden");
  document.body.classList.add("watching-gate-open");
}

function closeWatchingGate() {
  document.getElementById("watchingGate")?.classList.add("hidden");
  document.body.classList.remove("watching-gate-open");
}

function selectWatchingProfile(profileId) {
  const profiles = getCurrentProfiles();
  const profile = profiles.find(item => item.id === profileId) || profiles[0];
  if (!profile) return;

  activateViewingProfile(profile);
  managingProfilesFromWatching = false;
  profileSelectionRequired = false;
  const nextPanel = pendingPanelView;
  pendingPanelView = null;

  resetWatchingGateView();
  renderWatchingGateProfiles();
  const watchingGrid = document.getElementById("watchingProfilesGrid");
  const selectedButton = Array.from(watchingGrid?.querySelectorAll(".watching-profile-select[data-profile-id]") || [])
    .find(button => button.dataset.profileId === profile.id);
  const selectedCard = selectedButton?.closest(".watching-profile-card");
  watchingGrid?.classList.add("selection-confirming");
  selectedCard?.classList.add("is-confirming");
  document.getElementById("watchingGate")?.classList.add("profile-confirming");

  setTimeout(() => {
    closeWatchingGate();
    if (nextPanel === "plans") {
      document.getElementById("profilePanel")?.classList.remove("hidden");
      document.body.classList.add("profile-open");
      openSubscribePlans();
      return;
    }
    if (nextPanel === "myList") {
      openMyList();
      return;
    }
    closeProfile();
    scrollHome();
  }, 850);

  try {
    updateLoginNavButton();
    updateProfile();
    renderRows();
    renderWatchlist();
    renderContinueWatching();
    renderWatchedList();
  } catch {
    // Profile selection must still complete even if a secondary panel render fails.
  }

  loadMemberStateFromBackend(currentUser).catch(() => {});
}

function openProfileManagerFromGate() {
  managingProfilesFromWatching = true;
  closeWatchingGate();
  document.getElementById("profilePanel")?.classList.remove("hidden");
  document.body.classList.add("profile-open");
  hideSpaceSections();
  updateProfile();
  profileViewStack = ["home"];
}

function addWatchingProfile() {
  addingProfileFromWatching = true;
  closeWatchingGate();
  document.getElementById("profilePanel")?.classList.remove("hidden");
  document.body.classList.add("profile-open");
  showAvatarPicker(true);
}

function editWatchingProfile(event, name, avatarName, profileId = "") {
  event?.preventDefault?.();
  event?.stopPropagation?.();
  event?.stopImmediatePropagation?.();
  managingProfilesFromWatching = true;
  closeWatchingGate();
  document.getElementById("profilePanel")?.classList.remove("hidden");
  document.body.classList.add("profile-open");
  openProfileAvatar(name, avatarName, profileId);
}

function finishLogin() {
  if (currentUser) {
    currentUser.loginName = currentUser.name;
    syncLoginProfileName(currentUser);
    applyLoginDefaultAvatars(currentUser);
    syncLoginSelectedAvatar(currentUser);
    getCurrentProfiles();
    currentProfileId = "";
    currentUser.activeProfileId = "";
    currentUser.activeProfileName = "";
  }
  persistCurrentLogin();
  upsertLoginMember(currentUser);

  if (pendingPlan) {
    currentPlan = `${pendingPlan.planName} - ${pendingPlan.price}`;
    upsertSubscriptionMember(currentUser, pendingPlan.planName, pendingPlan.price);
    showToast(`Payment selected: ${pendingPlan.paymentMethod || "UPI"}. Plan activated: ${currentPlan}`);
    pendingPlan = null;
  }

  pendingLogin = null;
  generatedOtp = "";
  profileSelectionRequired = true;
  updateProfile();
  closeLogin();
  openWatchingGate();
  loadMemberStateFromBackend(currentUser);
  completeBackendLogin(currentUser).catch(() => {
    const status = document.getElementById("loginMailStatus");
    if (status) status.textContent = "Login saved locally. Welcome email needs backend connection.";
    showToast("Welcome email needs backend connection.");
  });
}

const placeholderHeroSlide = {
  meta: "",
  title: "",
  summary: "A premium OTT streaming space for blockbuster movies, top series, now streaming short zone, romance streams, kids shows, trailers, and future movie uploads.",
  image: "",
  video: true
};

// Keep the OTT rotation ready without showing made-up content.
// Replace these placeholders with real catalog data when content is available.
const heroSlides = Array.from({ length: 4 }, () => ({ ...placeholderHeroSlide, image: "indflixs-logo.png", video: false }));

function showHeroSlide(index, userInitiated = false) {
  const hero = document.querySelector(".video-display-hero");
  const image = document.getElementById("heroSlideImage");
  const video = hero?.querySelector(".hero-video");
  const meta = document.getElementById("heroMeta");
  const title = document.getElementById("heroSlideTitle");
  const summary = document.getElementById("heroSummary");
  const logo = document.getElementById("heroLogoContainer");
  const dots = document.getElementById("heroSlideDots");
  if (!hero || !image || !meta || !title || !summary || !logo) return;

  heroSlideIndex = (index + heroSlides.length) % heroSlides.length;
  const slide = heroSlides[heroSlideIndex];
  const token = ++heroSlideChangeToken;
  hero.classList.add("hero-slide-changing");
  image.classList.remove("is-visible");

  setTimeout(() => {
    if (token !== heroSlideChangeToken) return;
    meta.textContent = slide.meta;
    summary.textContent = slide.summary;
    title.textContent = slide.title;
    title.classList.toggle("hidden", !slide.title);
    logo.classList.toggle("hidden", Boolean(slide.title));
    hero.classList.toggle("has-image-slide", !slide.video);

    if (slide.video) {
      image.removeAttribute("src");
      image.alt = "";
      video?.play?.().catch(() => {});
    } else {
      video?.pause?.();
      image.src = slide.image;
      image.alt = slide.title;
      requestAnimationFrame(() => image.classList.add("is-visible"));
    }

    dots?.querySelectorAll("button").forEach((dot, dotIndex) => {
      const active = dotIndex === heroSlideIndex;
      dot.classList.toggle("active", active);
      dot.setAttribute("aria-current", active ? "true" : "false");
    });
    hero.classList.remove("hero-slide-changing");
  }, 220);

  if (userInitiated) restartHeroCarousel();
}

function shiftHeroSlide(direction) {
  showHeroSlide(heroSlideIndex + direction, true);
}

function stopHeroCarousel() {
  clearInterval(heroSlideTimer);
  heroSlideTimer = null;
}

function restartHeroCarousel() {
  stopHeroCarousel();
  if (document.hidden) return;
  heroSlideTimer = setInterval(() => showHeroSlide(heroSlideIndex + 1), HERO_SLIDE_INTERVAL);
}

function initializeHeroCarousel() {
  const hero = document.querySelector(".video-display-hero");
  const dots = document.getElementById("heroSlideDots");
  if (!hero || !dots || hero.dataset.carouselReady === "yes") return;
  hero.dataset.carouselReady = "yes";
  dots.innerHTML = heroSlides.map((slide, index) => `
    <button class="${index === 0 ? "active" : ""}" type="button" onclick="showHeroSlide(${index}, true)" aria-label="Show featured slide ${index + 1}" aria-current="${index === 0 ? "true" : "false"}"></button>
  `).join("");
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopHeroCarousel();
    else restartHeroCarousel();
  });
  showHeroSlide(0);
  restartHeroCarousel();
}

function openProfile() {
  if (requireProfileSelection("Login first to open Dashboard.")) return;

  document.getElementById("profilePanel")?.classList.remove("hidden");
  document.body.classList.add("profile-open");
  hideSpaceSections();
  updateProfile();
  profileViewStack = ["home"];
  try {
    history.pushState({ vglopixsProfileView: "home" }, "", location.href);
  } catch {
    // Browser history may be unavailable in some local preview modes.
  }
}

function closeProfile() {
  document.getElementById("profilePanel")?.classList.remove("help-split");
  document.getElementById("profilePanel")?.classList.add("hidden");
  document.body.classList.remove("profile-open");
  profileViewStack = [];
}

function updateProfile() {
  setText("profileName", getCurrentProfileName() || "Guest");
  if (currentUser?.email) {
    setText(
      "profileEmail",
      hasActiveProfile()
        ? getCurrentProfileName()
        : currentUser.email
    );
  } else {
    setText("profileEmail", "Login to manage your profile");
  }
  setText("profilePlan", currentPlan);
  updateAvatarCircle();
  updateEditProfilePreview();
  renderAvatars();
  renderProfileCards();
  renderWatchlist();
  renderContinueWatching();
  renderSettings();
  updateRecommendationLabels();
  updateLoginNavButton();
}

function loginModalBack() {
  const otpForm = document.getElementById("otpForm");
  if (otpForm && !otpForm.classList.contains("hidden")) {
    backToLoginDetails();
    return;
  }
  closeLogin();
}

function logout() {
  closeWatchingGate();
  profileSelectionRequired = false;
  storageSet(currentLoginKey, "");
  currentUser = null;
  currentProfileId = "";
  currentPlan = "Free";
  clearLoginFields();
  updateProfile();
  closeProfile();
  showToast("Logged out");
}

function switchProfile() {
  if (!currentUser) {
    openLogin();
    return;
  }
  managingProfilesFromWatching = false;
  profileSelectionRequired = true;
  closeProfile();
  openWatchingGate();
}


function getActiveProfileView() {
  if (!document.getElementById("avatarSection")?.classList.contains("hidden")) return "avatar";
  if (!document.getElementById("subscribeSection")?.classList.contains("hidden")) return "plans";
  if (!document.getElementById("helpSettingsSection")?.classList.contains("hidden")) return "help";
  if (!document.getElementById("footerPageSection")?.classList.contains("hidden")) return "footer";
  if (!document.getElementById("profileEditForm")?.classList.contains("hidden")) return "edit";
  return "home";
}

function goBackPage() {
  const loginModal = document.getElementById("loginModal");
  if (loginModal && !loginModal.classList.contains("hidden")) {
    loginModalBack();
    return;
  }

  const player = document.getElementById("playerModal");
  if (player && !player.classList.contains("hidden")) {
    closePlayer();
    return;
  }

  const profilePanel = document.getElementById("profilePanel");
  if (profilePanel && !profilePanel.classList.contains("hidden")) {
    const currentView = getActiveProfileView();
    if (currentView === "home") {
      closeProfile();
      return;
    }
    if (profileViewStack.length > 1) {
      profileViewStack.pop();
    } else {
      profileViewStack = ["home"];
    }
    applyProfileStep(profileViewStack[profileViewStack.length - 1] || "home");
    updateProfile();
    return;
  }

  if (history.length > 1) {
    history.back();
    return;
  }

  scrollHome();
}
function scrollHome() {
  closeProfile();
  document.getElementById("home")?.scrollIntoView({ behavior: "smooth" });
  setActiveNav("home");
  rememberSectionStep("home");
}

function scrollToRail(id, link) {
  closeProfile();
  setActiveNav(id, link);
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  rememberSectionStep(id);
}

function setActiveNav(id, link = null) {
  document.querySelectorAll(".nav-link").forEach(navLink => navLink.classList.remove("active"));
  const activeLink = link || document.querySelector(`.nav-link[onclick*="'${id}'"]`);
  activeLink?.classList.add("active");
}

function rememberSectionStep(id) {
  if (suppressNavHistory) return;
  try {
    history.pushState({ vglopixsSection: id }, "", location.href);
  } catch {
    // Browser history may be unavailable in some local preview modes.
  }
}

function focusSearch(event) {
  closeProfile();
  const trigger = event?.currentTarget;
  const searchWrap = document.querySelector(".hero-search");
  const searchInput = document.getElementById("searchInput");
  if (!searchWrap || !searchInput) return;

  if (searchWrap.classList.contains("search-open") && event?.currentTarget?.classList?.contains("search-action")) {
    closeSearchBox();
    return;
  }

  if (!searchWrap.classList.contains("search-open")) {
    openSearchBox(true, trigger);
    return;
  }

  if (searchInput.value.trim()) {
    runSearchFromInput();
  } else {
    openSearchBox(true, trigger);
  }
}

let languageMenuHideTimer = null;

function showLanguageMenu() {
  clearTimeout(languageMenuHideTimer);
  closeSectionMenu();
  closeSearchBox();
  const menu = document.getElementById("languageMenu");
  const trigger = document.getElementById("languageTrigger");
  const dropdown = document.getElementById("languageDropdown");
  menu?.classList.add("is-open");
  dropdown?.classList.add("is-open");
  trigger?.setAttribute("aria-expanded", "true");
}

function closeLanguageMenuNow() {
  clearTimeout(languageMenuHideTimer);
  const menu = document.getElementById("languageMenu");
  const trigger = document.getElementById("languageTrigger");
  const dropdown = document.getElementById("languageDropdown");
  menu?.classList.remove("is-open");
  dropdown?.classList.remove("is-open");
  trigger?.setAttribute("aria-expanded", "false");
}

function hideLanguageMenu() {
  clearTimeout(languageMenuHideTimer);
  languageMenuHideTimer = setTimeout(closeLanguageMenuNow, 140);
}

function toggleLanguageMenu() {
  const menu = document.getElementById("languageMenu");
  if (menu?.classList.contains("is-open")) closeLanguageMenuNow();
  else showLanguageMenu();
}

function updateLanguageButtonLabel() {
  const saved = storageGet("vglopixsSelectedLanguage");
  const label = document.querySelector(".lang-btn-label");
  if (label) label.textContent = saved || "Language";
}

function setLanguage(language) {
  storageSet("vglopixsSelectedLanguage", language);
  updateLanguageButtonLabel();
  closeLanguageMenuNow();
  showLanguageTitles(language);
  showToast(`Language selected: ${language}`);
}

function showLanguageTitles(language) {
  closeProfile();
  closeLogin();
  closePlayer();
  const section = document.getElementById("searchResults");
  const grid = document.getElementById("searchGrid");
  const count = document.getElementById("resultCount");
  const isAllLanguage = String(language || "").toLowerCase() === "all language";
  const results = isAllLanguage
    ? titles
    : titles.filter(item => matchesLanguage(item, language));

  section.classList.remove("hidden");
  count.textContent = isAllLanguage
    ? `All Language: ${results.length} video${results.length === 1 ? "" : "s"}`
    : results.length
      ? `${language}: ${results.length} video${results.length === 1 ? "" : "s"}`
      : `${language}: 0 videos`;
  grid.innerHTML = results.length
    ? results.map(item => makeCard(item)).join("")
    : isAllLanguage
      ? "<p>No videos added yet.</p>"
      : `<p>No videos added for ${language} yet.</p>`;
  section.scrollIntoView({ behavior: "smooth", block: "start" });
}

function wireLanguageDropdown() {
  const dropdown = document.getElementById("languageDropdown");
  if (!dropdown || dropdown.dataset.wired === "1") return;
  dropdown.dataset.wired = "1";

  const touchMenu = window.matchMedia("(hover: none), (pointer: coarse)");
  const showOnHover = () => { if (!touchMenu.matches) showLanguageMenu(); };
  const hideOnHover = () => { if (!touchMenu.matches) hideLanguageMenu(); };
  dropdown.addEventListener("mouseenter", showOnHover);
  dropdown.addEventListener("mouseleave", hideOnHover);
  dropdown.addEventListener("focusin", showOnHover);
  dropdown.addEventListener("focusout", event => {
    if (!dropdown.contains(event.relatedTarget)) hideOnHover();
  });

  const trigger = document.getElementById("languageTrigger");
  trigger?.addEventListener("click", event => {
    if (touchMenu.matches) {
      event.preventDefault();
      event.stopPropagation();
      toggleLanguageMenu();
    }
  });

  document.addEventListener("click", event => {
    if (touchMenu.matches && !dropdown.contains(event.target)) {
      closeLanguageMenuNow();
    }
  }, { passive: true });
}

function closeSectionMenu() {
  const dropdown = document.getElementById("sectionDropdown");
  const trigger = document.getElementById("sectionMenuTrigger");
  dropdown?.classList.remove("is-open");
  trigger?.setAttribute("aria-expanded", "false");
}

function toggleSectionMenu() {
  const dropdown = document.getElementById("sectionDropdown");
  const trigger = document.getElementById("sectionMenuTrigger");
  const menu = document.getElementById("sectionMenu");
  if (!dropdown || !trigger || !menu) return;
  const willOpen = !dropdown.classList.contains("is-open");
  closeLanguageMenuNow();
  closeSearchBox();
  dropdown.classList.toggle("is-open", willOpen);
  trigger.setAttribute("aria-expanded", String(willOpen));
  if (willOpen) {
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(260, Math.max(210, window.innerWidth - 24));
    const centeredLeft = rect.left + (rect.width / 2) - (width / 2);
    const left = Math.min(Math.max(12, centeredLeft), Math.max(12, window.innerWidth - width - 12));
    menu.style.setProperty("--section-menu-left", `${Math.round(left)}px`);
    menu.style.setProperty("--section-menu-top", `${Math.round(rect.bottom + 8)}px`);
    menu.style.setProperty("--section-menu-width", `${Math.round(width)}px`);
  }
}

function openSectionFromMenu(id) {
  const target = document.getElementById(id);
  if (!target) return;
  closeSectionMenu();
  setActiveNav(id);
  target.scrollIntoView({ behavior: "smooth", block: "start" });
  rememberSectionStep(id);
}

function wireSectionDropdown() {
  const dropdown = document.getElementById("sectionDropdown");
  const trigger = document.getElementById("sectionMenuTrigger");
  if (!dropdown || !trigger || dropdown.dataset.wired === "1") return;
  dropdown.dataset.wired = "1";
  trigger.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    toggleSectionMenu();
  });
  document.addEventListener("click", event => {
    if (!dropdown.contains(event.target)) closeSectionMenu();
  });
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 2600);
}

function wireNavTooltipHover() {
  document.querySelectorAll(".nav-link, .nav-action").forEach(item => {
    item.addEventListener("mouseenter", () => item.classList.add("is-hovered"));
    item.addEventListener("mouseleave", () => item.classList.remove("is-hovered"));
    item.addEventListener("click", () => {
      item.classList.remove("is-hovered");
      item.blur();
    });
  });
}

window.addEventListener("beforeunload", () => {
  saveContinueWatching(true);
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveContinueWatching(true);
});

window.addEventListener("popstate", event => {
  const panel = document.getElementById("profilePanel");
  if (panel && !panel.classList.contains("hidden")) {
    if (profileViewStack.length > 1) {
      profileViewStack.pop();
      applyProfileStep(profileViewStack[profileViewStack.length - 1] || "home");
      updateProfile();
      return;
    }

    closeProfile();
    return;
  }

  const section = event.state?.vglopixsSection || "home";
  const target = document.getElementById(section);
  if (!target) return;
  suppressNavHistory = true;
  setActiveNav(section);
  target.scrollIntoView({ behavior: "smooth", block: "start" });
  suppressNavHistory = false;
});

function initializeApp() {
  if (appInitialized) return;
  appInitialized = true;
  markMobileRuntime();
  const storedAvatar = storageGet("vglopixsAvatar");
  selectedAvatar = avatars.some(avatar => avatar.name === storedAvatar)
    ? storedAvatar
    : selectedAvatar;
  syncCountryCodePicker(
    document.getElementById("countryCodeInput")?.value || "+91",
    document.getElementById("countryCodePicker")?.dataset.country || "in"
  );
  if (storageGet("vglopixsCompactMode") === "yes") {
    document.body.classList.add("compact-mode");
  }
  try {
    const savedLogin = JSON.parse(storageGet(currentLoginKey, "null"));
    if (savedLogin?.email) {
      currentUser = {
        name: savedLogin.name || "User",
        loginName: savedLogin.loginName || savedLogin.name || "User",
        email: savedLogin.email,
        phone: savedLogin.phone || "",
        activeProfileId: savedLogin.activeProfileId || "",
        activeProfileName: savedLogin.activeProfileName || ""
      };
      currentProfileId = savedLogin.activeProfileId || "";
      getCurrentProfiles();
      applyLoginDefaultAvatars(currentUser);
      syncLoginSelectedAvatar(currentUser);
      if (restoreSavedActiveProfile(savedLogin)) {
        profileSelectionRequired = false;
        loadMemberStateFromBackend(currentUser);
      } else {
        currentProfileId = "";
        currentUser.activeProfileId = "";
        currentUser.activeProfileName = "";
        profileSelectionRequired = false;
      }
    }
  } catch {
    storageSet(currentLoginKey, "");
  }
  try {
    if (!history.state) history.replaceState({ vglopixsSection: "home" }, "", location.href);
  } catch {
    // Browser history may be unavailable in some local preview modes.
  }
  titles = [...getStoredUploads(), ...titles];
  wireNavTooltipHover();
  wireSearchControls();
  wireLanguageDropdown();
  wireSectionDropdown();
  updateLanguageButtonLabel();
  syncRailLabelsFromDatabase();
  renderRows();
  hydrateHeroVideo();
  initializeHeroCarousel();
  window.addEventListener("resize", () => {
    markMobileRuntime();
    mountPosterRowArrows();
  });
  document.body.classList.add("catalog-loading");
  (async () => {
    try {
      await loadPhysicalDatabaseTitles();
      await loadBackendTitles();
    } finally {
      document.body.classList.remove("catalog-loading");
    }
  })();
  updateProfile();
  wirePlayerControls();
  document.addEventListener("keydown", onGlobalShortcutKeyDown);
}

function onGlobalShortcutKeyDown(event) {
  if (event.key !== "Escape" && event.key !== "Esc") return;
  const loginOpen = document.getElementById("loginModal")?.classList.contains("hidden") === false;
  const profileOpen = document.getElementById("profilePanel")?.classList.contains("hidden") === false;
  const playerOpen = document.getElementById("playerModal")?.classList.contains("hidden") === false;
  const paymentOpen = document.getElementById("paymentPanel")?.classList.contains("hidden") === false;
  const langOpen = document.getElementById("languageMenu")?.classList.contains("is-open");
  if (langOpen) {
    closeLanguageMenuNow();
    event.preventDefault();
    return;
  }
  if (paymentOpen) {
    closePaymentOptions();
    event.preventDefault();
    return;
  }
  if (loginOpen || profileOpen || playerOpen) {
    event.preventDefault();
    goBackPage();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeApp);
} else {
  initializeApp();
}
























