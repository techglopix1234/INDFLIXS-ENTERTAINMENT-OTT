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
let selectedAvatar = "Default Glow Smile";
let controlsTimer = null;
let playerClickTimer = null;
let profileViewStack = [];
let addingProfile = false;
let editingProfileName = null;
let editingProfileId = null;
let suppressNavHistory = false;
let appInitialized = false;
let currentPlayerQuality = "auto";
let playerSourceChange = null;
let playerRestoredTime = false;
let playerLoadingTimer = null;
let playerRecoveryTimer = null;
let watchAutoFallback = false;
let watchIsBuffering = false;
let watchReturnFocus = null;
let lastContinueSaveAt = 0;
let memberStateSyncTimer = null;
let memberStateHydrating = false;
const isLibraryPage = document.documentElement.classList.contains("library-route");

function homePageUrl(section = "", params = {}) {
  const url = new URL(location.href);
  url.search = "";
  url.hash = section && section !== "home" ? section : "";
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url;
}

function libraryModeFromUrl() {
  return new URLSearchParams(location.search).get("mode") === "history" ? "history" : "saved";
}
const continueWatchingKey = "indflixsContinueWatching";
const logoVideoUrl = "uploads/indflixs-logo-video.mp4";
const logoVideoLowUrl = "uploads/indflixs-logo-video-360p.mp4";
const logoVideoPortraitUrl = "uploads/indflixs-logo-portrait.mp4";
const newLogoImageUrl = "indflixs-logo.png";
const logoVideoTitle = {
  id: "title_spotlight",
  title: "INDFLIXS Logo Video",
  type: "videos",
  rail: "videos",
  premium: false,
  desc: "Official logo animation",
  img: newLogoImageUrl,
  video: logoVideoUrl,
  duration: "10 sec"
};
const dbKey = "indflixsMemberDatabase";
const dbBackupKey = "indflixsMemberDatabase.bak";
const uploadsKey = "indflixsUploadedTitles";
const currentLoginKey = "indflixsCurrentLogin";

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

function initializeSiteBackground() {
  const video = document.getElementById("siteBackgroundVideo");
  if (!video) return;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const portrait = window.matchMedia("(max-aspect-ratio: 3/2)");
  const connection = navigator.connection;
  const preferredSource = () => portrait.matches ? logoVideoPortraitUrl : logoVideoUrl;
  let source = preferredSource();
  let loadingTimer;
  const canPlay = () => !motion.matches && !connection?.saveData && !document.hidden
    && !document.body.classList.contains("watch-open");
  const trySmallerVideo = () => {
    if (!canPlay() || source === logoVideoLowUrl) return;
    source = logoVideoLowUrl;
    syncPlayback();
  };
  const watchForSlowLoad = () => {
    clearTimeout(loadingTimer);
    if (!canPlay() || source === logoVideoLowUrl) return;
    const position = video.currentTime;
    loadingTimer = setTimeout(() => {
      if (video.readyState < 3 || video.currentTime === position) trySmallerVideo();
    }, 6500);
  };
  const syncPlayback = () => {
    if (!canPlay()) {
      clearTimeout(loadingTimer);
      video.pause();
      return;
    }

    video.classList.toggle("landscape-fallback", portrait.matches && source === logoVideoLowUrl);
    if (video.getAttribute("src") !== source) video.src = source;
    watchForSlowLoad();
    video.play().catch(() => {});
  };

  video.addEventListener("playing", () => clearTimeout(loadingTimer));
  video.addEventListener("waiting", watchForSlowLoad);
  video.addEventListener("error", () => {
    clearTimeout(loadingTimer);
    if (source !== logoVideoLowUrl && canPlay()) trySmallerVideo();
    else {
      video.removeAttribute("src");
      video.load();
    }
  });
  document.addEventListener("visibilitychange", syncPlayback);
  document.addEventListener("watchplayerclose", syncPlayback);
  motion.addEventListener("change", syncPlayback);
  portrait.addEventListener("change", () => {
    source = preferredSource();
    syncPlayback();
  });
  connection?.addEventListener("change", syncPlayback);
  syncPlayback();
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

function getEpisodeKey(item) {
  const seriesId = item?.seriesId;
  const season = Number(item?.season) || 1;
  const episode = Number(item?.episode);
  return seriesId && Number.isInteger(episode) && episode > 0
    ? "episode:" + JSON.stringify([seriesId, season, episode]) : "";
}

function getEpisodeLabel(item) {
  if (!getEpisodeKey(item)) return "";
  return "Season " + (Number(item.season) || 1) + " · Episode " + Number(item.episode);
}

function mergeTitles(newItems) {
  const keyFor = item => getEpisodeKey(item) || "title:" + safeTitle(item).toLowerCase();
  const existing = new Map();
  titles.forEach((item, index) => {
    if (!isCatalogueDemo(item)) existing.set(keyFor(item), index);
  });
  const added = new Map();
  for (const item of newItems || []) {
    const key = keyFor(item);
    const index = existing.get(key);
    if (index !== undefined) titles[index] = { ...titles[index], ...item };
    else added.set(key, { ...added.get(key), ...item });
  }
  if (added.size) titles = [...added.values(), ...titles];
  return added.size;
}

const upcomingVideos = [
  { type: "movies", rail: "movies", desc: "Movies" },
  { type: "series", rail: "series", desc: "Webseries" },
  { type: "movies", rail: "action", desc: "Action" },
  { type: "series", rail: "thriller", desc: "Thriller" },
  { type: "movies", rail: "drama", desc: "Drama" },
  { type: "series", rail: "romance", desc: "Romance" },
  { type: "kids", rail: "kids", desc: "Children" },
  { type: "biography", rail: "biography", desc: "Biography" },
  { type: "live", rail: "live", desc: "Live Show" },
  { type: "shorts", rail: "shorts", desc: "Short Films" }
].map(section => ({
  ...section,
  title: "INDFLIXS UPCOMING",
  img: `cinema/${section.rail}.jpg`,
  video: logoVideoUrl,
  duration: logoVideoTitle.duration,
  premium: false
}));

let titles = [logoVideoTitle, ...upcomingVideos];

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
    genre: item.genre,
    language: item.language,

    img: item.img || item.posterUrl || newLogoImageUrl,
    video: item.video || item.videoUrl || item.trailerUrl || "",
    qualities: item.qualities,
    captions: item.captions,
    introStart: item.introStart,
    introEnd: item.introEnd || item.skipIntroAt,
    seriesId: item.seriesId,
    season: item.season,
    episode: item.episode,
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
  const database = getDatabase();
  const posterSrc = resolvePosterImage(item);
  const logoCardClass = posterSrc === newLogoImageUrl ? " logo-poster-card" : "";
  const isDemo = isCatalogueDemo(item);
  const demoClass = isDemo ? " demo-poster-card" : "";
  const title = escapeHtmlAttr(safeTitle(item));
  const description = escapeHtmlAttr(getEpisodeLabel(item) || item.desc || "");
  const durationLabel = typeof item.duration === "number" ? formatPlayerTime(item.duration) : item.duration;
  const duration = durationLabel ? `<span class="duration-pill">${escapeHtmlAttr(durationLabel)}</span>` : "";
  const language = item.language ? `<span class="card-lang-pill">${escapeHtmlAttr(item.language)}</span>` : "";
  const previewSrc = isDemo ? "" : resolveVideoSrc(item.video);
  const preview = previewSrc
    ? `<video class="card-preview-video" data-src="${escapeHtmlAttr(previewSrc)}" preload="none" muted loop playsinline></video>`
    : "";
  const meta = [item.year || "2026", isDemo ? "INDFLIXS Demo" : item.premium ? "Premium" : "Free", durationLabel || item.download || "HD"]
    .filter(Boolean)
    .map(escapeHtmlAttr)
    .join(" &bull; ");
  const watchlistItem = {
    catalogIndex: getCatalogIndex(item),
    title: safeTitle(item),
    seriesId: item.seriesId,
    season: item.season,
    episode: item.episode,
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
  const listIdentity = encodeURIComponent(getWatchlistIdentity(watchlistItem));
  const inWatchlist = isWatchlistItemAdded(watchlistItem, database.watchlist);
  return `
    <article class="poster-card poster-intro-card modern-video-card${logoCardClass}${demoClass}" data-category="${escapeHtmlAttr(item.rail || "")}" onmouseenter="previewCardVideo(this)" onmouseleave="stopCardVideo(this)" onclick="handlePosterCardClick(event, '${key}')" ondblclick="event.stopPropagation(); if (!event.target.closest('button')) playTrailerRecordByKey('${key}', true)">
      <button class="card-open-btn" type="button" aria-label="Play ${title}" onclick="event.stopPropagation(); playTrailerRecordByKey('${key}', true)"></button>
      <button class="card-save" type="button" data-save-identity="${listIdentity}"
        onclick="event.stopPropagation(); toggleWatchlistByKey('${key}')"
        aria-label="Save ${title}${description ? ' · ' + description : ''} to My List" aria-pressed="${inWatchlist}"
        title="${inWatchlist ? 'Remove from My List' : 'Add to My List'}">${inWatchlist ? '&#10003;' : '+'}</button>
      <span class="card-play-ring" aria-hidden="true"></span>
      <img class="poster-image" src="${escapeHtmlAttr(posterSrc)}" alt="" loading="lazy" decoding="async" fetchpriority="low">
      ${preview}
      <div class="card-info">
        <div class="card-top-row">
          <span class="badge ${isDemo ? "demo-badge" : item.premium ? "" : "free"}">${isDemo ? "Demo" : item.premium ? "Premium" : "Free"}</span>
          ${language}
          ${duration}
        </div>
        <h3>${title}</h3>
        <p>${description}</p>
      </div>
      <div class="card-hover-panel">
        <h3>${title}</h3>
        <div class="card-hover-meta">${meta}</div>
        <p>${description}</p>
      </div>
    </article>
  `;
}

function makeWatchlistPoster(item) {
  return makeCard(item);
}

function resolvePosterImage(item) {
  return item?.img || newLogoImageUrl;
}

function isCatalogueDemo(item) {
  return item?.type !== "videos" && isLogoVideoSource(item?.video);
}

function isLogoVideoSource(video) {
  return resolveVideoSrc(video) === logoVideoUrl;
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
  if (window.matchMedia("(prefers-reduced-motion: reduce), (hover: none)").matches || navigator.connection?.saveData) return;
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
  if (!container) return;
  const features = titles.filter(item => item !== logoVideoTitle);
  container.closest(".rail")?.classList.toggle("hidden", features.length < 2);
  if (features.length < 2) {
    container.replaceChildren();
    return;
  }

  const identity = item => [safeTitle(item), item.type || "", item.rail || "", item.img || "", item.desc || ""].join("|");
  const isShort = item => /short/i.test(String(item.type || "") + " " + String(item.rail || ""));
  const isFeature = item => !isShort(item) && (/movie|film/i.test(String(item.type || "")) || /^(movies|romance)$/i.test(String(item.rail || "")));
  const ranked = features.sort((a, b) => (Number(b.views) - Number(a.views)) || (Number(b.likes) - Number(a.likes)));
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
    const watchLabel = isCatalogueDemo(item) ? "Watch Demo" : "Watch this pick";
    const cardClass = isCatalogueDemo(item) ? "double-bill-card demo-double-bill-card" : "double-bill-card";
    return '<article class="' + cardClass + '">' +
      '<img class="double-bill-poster" src="' + poster + '" alt="" loading="lazy" decoding="async">' +
      '<div class="double-bill-shade" aria-hidden="true"></div>' +
      '<div class="double-bill-card-copy">' +
        '<div class="double-bill-card-meta"><span>' + label + '</span><span>0' + index + '</span></div>' +
        '<h3>' + title + '</h3>' +
        '<p>' + description + '</p>' +
          '<button class="double-bill-watch" type="button" data-item-key="' + key + '">' + watchLabel + ' <span aria-hidden="true">&#9654;</span></button>' +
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
function renderExplore() {
  const grid = document.getElementById("allVideosRow");
  const items = getCatalogueTitles("all");
  setText("catalogueCount", items.length === 1 ? "1 video" : `${items.length} videos`);
  grid.innerHTML = items.length ? items.map(makeCard).join("") : '<p class="collection-empty">No videos available.</p>';
}

function recordBelongsToWatchlistViewer(record) {
  if (getCurrentMemberEmail()) return recordBelongsToCurrentUser(record);
  return record?.profileId === "guest" && !record.userEmail && !record.email && !record.ownerKey;
}

function getLibraryItems(mode, database) {
  if (mode === "history") {
    return [...(database.watchedVideos || [])]
      .filter(recordBelongsToCurrentViewer)
      .sort((first, second) => Date.parse(second.updatedAt || 0) - Date.parse(first.updatedAt || 0))
      .slice(0, 16);
  }
  return (database.watchlist || []).filter(recordBelongsToWatchlistViewer);
}

function renderLibrary() {
  const section = document.getElementById("myLibrary");
  if (section.classList.contains("hidden")) return;

  const mode = section.dataset.mode;
  if (isLibraryPage) {
    setText("libraryHeading", mode === "history" ? "Recently Watched" : "My List");
    const description = section.querySelector(".library-description");
    if (description) description.textContent = mode === "history"
      ? "Pick up where you left off and revisit your viewing history."
      : "Your saved titles, all in one place.";
    document.title = (mode === "history" ? "Recently Watched" : "My List") + " | INDFLIXS";
  }
  const database = getDatabase();
  const items = getLibraryItems(mode, database)
    .map(record => mode === "history" ? record : watchlistEntryToItem(record))
    .filter(Boolean);
  for (const tab of section.querySelectorAll("[data-library-mode]")) {
    tab.setAttribute("aria-pressed", String(tab.dataset.libraryMode === mode));
  }
  const grid = document.getElementById("libraryGrid");
  const focusedSave = grid.contains(document.activeElement) && document.activeElement.matches("[data-save-identity]");
  const activeIdentity = focusedSave ? document.activeElement.dataset.saveIdentity : null;
  grid.innerHTML = items.length ? items.map(makeCard).join("") : (mode === "history"
    ? '<p class="collection-empty">Videos you watch will appear here.</p>'
    : '<p class="collection-empty">Use the + button on a video to save it here.</p>');
  if (focusedSave) {
    const replacement = [...grid.querySelectorAll("[data-save-identity]")]
      .find(button => button.dataset.saveIdentity === activeIdentity);
    (replacement || section.querySelector('[aria-pressed="true"]')).focus({ preventScroll: true });
  }
  setText("libraryCount", items.length === 1 ? "1 video" : `${items.length} videos`);
}

function openLibrary(mode = "saved", navigate = true) {
  mode = mode === "history" ? "history" : "saved";
  if (!isLibraryPage) {
    const url = homePageUrl();
    url.searchParams.set("view", "library");
    url.searchParams.set("mode", mode);
    location.assign(url.href);
    return;
  }
  const section = document.getElementById("myLibrary");
  if (navigate && section.dataset.mode !== mode) {
    const url = new URL(location.href);
    url.searchParams.set("mode", mode);
    history.pushState({ indflixsLibraryMode: mode }, "", url.href);
  }
  section.dataset.mode = mode;
  section.classList.remove("hidden");
  renderLibrary();
  closeSectionMenu();
}

function syncWatchlistButtons(database = getDatabase()) {
  const saved = new Set((database.watchlist || []).filter(recordBelongsToWatchlistViewer)
    .map(record => encodeURIComponent(getWatchlistIdentity(record))));
  for (const button of document.querySelectorAll("[data-save-identity]")) {
    const isSaved = saved.has(button.dataset.saveIdentity);
    button.setAttribute("aria-pressed", String(isSaved));
    button.title = isSaved ? "Remove from My List" : "Add to My List";
    button.textContent = isSaved ? "✓" : "+";
  }
}

function renderRows() {
  renderDoubleBill();
  renderExplore();

  const rows = {
    moviesRow: getCatalogueTitles("movies"),
    webseriesRow: getCatalogueTitles("series"),
    popularPicksRow: getCatalogueTitles("mixed").slice(0, 10),
    actionRow: getCatalogueTitles("action"),
    thrillerRow: getCatalogueTitles("thriller"),
    dramaRow: getCatalogueTitles("drama"),
    romanceRow: getCatalogueTitles("romance"),
    childrenRow: getCatalogueTitles("kids"),
    biographyRow: getCatalogueTitles("biography"),
    liveShowRow: getCatalogueTitles("live")
  };

  Object.entries(rows).forEach(([id, items]) => {
    const row = document.getElementById(id);
    if (!row) return;
    row.closest(".rail")?.classList.toggle("hidden", items.length === 0);
    row.innerHTML = items.map(item => makeCard(item)).join("");
  });
  mountPosterRowArrows();
}

function scrollPosterRow(rowId, direction) {
  const row = document.getElementById(rowId);
  if (!row) return;
  row.scrollBy({ left: direction * Math.max(260, row.clientWidth * 0.82), behavior: getScrollBehavior() });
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
  return String(value || "").toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]+/gu, " ").replace(/\s+/g, " ").trim();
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
  if (isLibraryPage) {
    location.assign(homePageUrl("", { search: "1" }).href);
    return;
  }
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
  setText("resultsHeading", "Search Results");
  count.textContent = corrected && corrected !== clean
    ? `${results.length} found - corrected to "${corrected}"`
    : `${results.length} found`;
  grid.innerHTML = results.length
    ? results.map(item => makeCard(item)).join("")
    : "<p>No titles found.</p>";

  if (revealResults || document.body.classList.contains("search-active")) {
    section.scrollIntoView({ behavior: getScrollBehavior(), block: "start" });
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

function getCatalogueTitles(type) {
  if (type === "all") return titles;
  if (type === "premium") return titles.filter(item => item.premium);
  if (type === "mixed") {
    return titles.filter(item => item !== logoVideoTitle)
      .sort((a, b) => ((Number(b.views) || 0) - (Number(a.views) || 0))
        || ((Number(b.likes) || 0) - (Number(a.likes) || 0)));
  }

  const genres = { action: /action/i, thriller: /thriller|mystery|crime/i, drama: /drama/i, romance: /romance|romantic/i };
  const genre = genres[type];
  return titles.filter(item => item.type === type || item.rail === type
    || genre?.test(`${item.genre || ""} ${item.desc || ""}`));
}

function filterBy(type) {
  if (isLibraryPage) {
    location.assign(homePageUrl("", { browse: type }).href);
    return;
  }
  closeProfile();
  closeLanguageMenuNow();
  closeLogin();
  closePlayer();
  const section = INDFLIXS_SECTION_DATABASE.find(entry => entry.type === type);
  showCatalogResults(getCatalogueTitles(type), type === "all" ? "All Videos" : section?.label || "Search Results");
}

function showCatalogResults(results, label) {
  const section = document.getElementById("searchResults");
  const grid = document.getElementById("searchGrid");
  const count = document.getElementById("resultCount");
  if (!section || !grid || !count) return;
  section.classList.remove("hidden");
  setText("resultsHeading", label);
  count.textContent = `${results.length} found`;
  grid.innerHTML = results.length
    ? results.map(item => makeCard(item)).join("")
    : "<p>No videos are available in this section yet.</p>";
  section.scrollIntoView({ behavior: getScrollBehavior(), block: "start" });
}

function playTrailer(titleOrItem, autoStart = false) {
  const item = typeof titleOrItem === "string"
    ? titles.find(entry => safeTitle(entry) === titleOrItem)
    : titleOrItem;
  const source = resolveVideoSrc(item?.video);
  if (!source) {
    showToast("This video is unavailable.");
    return;
  }

  const player = document.getElementById("watchPlayer");
  const video = document.getElementById("videoFrame");
  if (!currentVideo) watchReturnFocus = document.activeElement;
  else saveContinueWatching(true);
  currentVideo = item;
  currentVideoSrc = source;
  playerRestoredTime = false;
  lastContinueSaveAt = 0;
  playerSourceChange = null;
  currentPlayerQuality = "auto";
  watchAutoFallback = false;
  player.classList.remove("hidden");
  document.body.classList.add("watch-open");
  for (const element of document.querySelectorAll("#sideNav, #home, #profilePanel, .app-shell-footer")) element.inert = true;
  document.getElementById("siteBackgroundVideo")?.pause();
  closePlayerSettings();

  const volume = Number(storageGet("indflixsPlayerVolume", "1"));
  video.volume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
  video.muted = storageGet("indflixsPlayerMuted") === "true" || video.volume === 0;
  video.poster = resolvePosterImage(item);
  renderVideoDetails(item);
  configurePlayerQuality();
  setupPlayerCaptions(item);
  setPlaybackSpeed(storageGet("indflixsPlaybackSpeed", "1"));
  loadWatchSource(getPlayerSource("auto"), null);
  updatePlayerClock();
  updateWatchDisplayControls();
  updateMuteButton();
  showPlayerControls(true);
  player.focus({ preventScroll: true });
  if (autoStart) startCurrentVideo();
}

function playTrailerByKey(key, autoStart = false) {
  playTrailer(decodeURIComponent(key), autoStart);
}

function playTrailerRecordByKey(key, autoStart = false) {
  try {
    const record = JSON.parse(decodeURIComponent(key));
    playTrailer(getCatalogItem(record) || record, autoStart);
  } catch {
    playTrailerByKey(key, autoStart);
  }
}

function closePlayer() {
  const player = document.getElementById("watchPlayer");
  if (!player || player.classList.contains("hidden")) return;
  const video = document.getElementById("videoFrame");
  saveContinueWatching(true);
  currentVideo = null;
  currentVideoSrc = "";
  playerSourceChange = null;
  stopWatchLoading();
  clearTimeout(playerClickTimer);
  clearTimeout(controlsTimer);
  closePlayerSettings();
  if (document.fullscreenElement === video.parentElement) document.exitFullscreen().catch(() => {});
  if (document.pictureInPictureElement === video) document.exitPictureInPicture().catch(() => {});
  if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen?.();
  if (video.webkitPresentationMode === "picture-in-picture") video.webkitSetPresentationMode?.("inline");
  player.classList.add("hidden");
  document.body.classList.remove("watch-open");
  video.pause();
  video.removeAttribute("src");
  video.load();
  for (const track of video.querySelectorAll("track")) track.remove();
  for (const element of document.querySelectorAll("#sideNav, #home, #profilePanel, .app-shell-footer")) element.inert = false;
  document.dispatchEvent(new Event("watchplayerclose"));
  const restoreFocus = watchReturnFocus?.isConnected && watchReturnFocus !== document.body
    ? watchReturnFocus : document.querySelector(".hero-actions button");
  restoreFocus?.focus({ preventScroll: true });
  watchReturnFocus = null;
}

function createWatchlistEntry(item) {
  return {
    id: `watch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    userEmail: getCurrentMemberEmail(),
    profileId: getCurrentProfileId(),
    profileName: getCurrentProfileName(),
    ownerKey: getCurrentOwnerKey(),
    title: safeTitle(item),
    seriesId: item.seriesId,
    season: item.season,
    episode: item.episode,
    type: item.type,
    rail: item.rail,
    language: item.language,
    premium: Boolean(item.premium),
    desc: item.desc,
    img: resolvePosterImage(item),
    video: item.video,
    duration: item.duration,
    year: item.year,
    likes: item.likes,
    views: item.views,
    download: item.download
  };
}

function getWatchlistIdentity(item) {
  if (!item) return "";
  const episodeKey = getEpisodeKey(item);
  if (episodeKey) return episodeKey;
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
  return (watchlist || []).filter(recordBelongsToWatchlistViewer).some(entry => {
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
    return;
  }
  database.watchlist.push(createWatchlistEntry(item));
  saveDatabase(database);
  if (!options.silent) showToast(`${safeTitle(item)} added to My List`);
  if (currentVideo && safeTitle(currentVideo) === safeTitle(item)) renderVideoDetails(currentVideo);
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
    if (!recordBelongsToWatchlistViewer(entry)) return true;
    if (typeof entry === "string") return entry !== title;
    return getWatchlistIdentity(entry) !== identity;
  });
  saveDatabase(database);
  showToast(`${title} removed from My List`);
  if (currentVideo && safeTitle(currentVideo) === title) renderVideoDetails(currentVideo);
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
  if (currentUser && requireProfileSelection("Choose a profile to save videos.")) return;
  if (isWatchlistItemAdded(item, getDatabase().watchlist)) {
    removeFromWatchlist(item);
    return;
  }
  addToWatchlist(item);
}

function watchlistEntryToItem(entry) {
  if (typeof entry === "string") return titles.find(item => safeTitle(item) === entry);
  if (!entry) return null;
  return {
    ...entry,
    title: entry.title || "INDFLIXS Original",
    img: entry.img || newLogoImageUrl,
    video: entry.video || "",
    desc: entry.desc || "Added to My List"
  };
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
  const source = String(videoSource || "").trim();
  return source.includes("/") || source.endsWith(".mp4") || source.startsWith("blob:") ? source : "";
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
  const identity = getHistoryIdentity(item, { ignoreCatalogIndex: true });
  const matches = entry => getHistoryIdentity(entry, { ignoreCatalogIndex: true }) === identity;
  if (Number.isInteger(index) && titles[index] && matches(titles[index])) return titles[index];
  return titles.find(matches);
}

function getContinueId(item = currentVideo) {
  return item ? `${getCurrentUserKey()}::${getHistoryIdentity(item)}` : "";
}

function getHistoryIdentity(item, options = {}) {
  if (!item) return "";
  const episodeKey = getEpisodeKey(item);
  if (episodeKey) return episodeKey;
  const index = options.ignoreCatalogIndex ? "" : Number.isInteger(Number(item.catalogIndex)) ? Number(item.catalogIndex) : getCatalogIndex(item);
  return index + "||" + getWatchlistIdentity(item);
}

function recordBelongsToCurrentViewer(record) {
  if (getCurrentMemberEmail()) return recordBelongsToCurrentUser(record);
  return !record?.userEmail && !record?.ownerKey && String(record?.id || "").startsWith("guest::");
}

function getContinueWatchingItems() {
  const seen = new Set();
  return [...(getDatabase().continueWatching || [])]
    .filter(recordBelongsToCurrentViewer)
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
    .filter(record => {
      const identity = getHistoryIdentity(record, { ignoreCatalogIndex: true });
      if (seen.has(identity)) return false;
      seen.add(identity);
      return true;
    });
}

function findContinueRecord(item = currentVideo) {
  const identity = getHistoryIdentity(item, { ignoreCatalogIndex: true });
  return getContinueWatchingItems().find(record => getHistoryIdentity(record, { ignoreCatalogIndex: true }) === identity);
}

function saveContinueWatching(force = false) {
  const video = document.getElementById("videoFrame");
  if (!currentVideo || !playerRestoredTime || playerSourceChange || !Number.isFinite(video.duration) || video.duration <= 0) return;
  const time = video.currentTime;
  if (time <= 0) return;
  const now = Date.now();
  if (!force && now - lastContinueSaveAt < 5000) return;
  lastContinueSaveAt = now;

  const item = currentVideo;
  const percent = Math.max(0, Math.min(1, time / video.duration));
  const record = {
    id: getContinueId(item),
    catalogIndex: getCatalogIndex(item),
    title: safeTitle(item),
    seriesId: item.seriesId,
    season: item.season,
    episode: item.episode,
    userEmail: getCurrentMemberEmail(),
    profileId: getCurrentProfileId(),
    profileName: getCurrentProfileName(),
    ownerKey: getCurrentOwnerKey(),
    img: resolvePosterImage(item),
    desc: item.desc || "",
    type: item.type || "movies",
    rail: item.rail || "",
    video: item.video || "",
    time,
    duration: video.duration,
    percent,
    updatedAt: new Date(now).toISOString()
  };
  const identity = getHistoryIdentity(record, { ignoreCatalogIndex: true });
  const keepOther = entry => !recordBelongsToCurrentViewer(entry)
    || getHistoryIdentity(entry, { ignoreCatalogIndex: true }) !== identity;
  const database = getDatabase();
  database.watchedVideos = [record, ...(database.watchedVideos || []).filter(keepOther)];
  database.continueWatching = (database.continueWatching || []).filter(keepOther);
  const minimum = Math.min(8, Math.max(1.5, video.duration * 0.15));
  if (time >= minimum && percent < 0.95 && !video.ended) database.continueWatching.unshift(record);
  saveDatabase(database);
  storageSet(continueWatchingKey, JSON.stringify(database.continueWatching));
  renderContinueWatching();
  renderWatchedList();
  renderLibrary();
}

function getPlayerQualityOptions(item) {
  if (isLogoVideoSource(item?.video)) return { "360p": logoVideoLowUrl, "720p": logoVideoUrl };
  return Object.fromEntries(Object.entries(item?.qualities || {})
    .filter(([label, src]) => /^\d{3,4}p$/i.test(label) && resolveVideoSrc(src)));
}

function configurePlayerQuality() {
  const select = document.getElementById("qualitySelect");
  const options = Object.keys(getPlayerQualityOptions(currentVideo));
  document.getElementById("watchQualityRow").hidden = !options.length;
  select.replaceChildren(new Option("Auto", "auto"), ...options.map(label => new Option(label, label)));
  select.value = currentPlayerQuality;
}

function getPlayerSource(quality) {
  const variants = getPlayerQualityOptions(currentVideo);
  if (quality === "auto") {
    return navigator.connection?.saveData && variants["360p"] ? variants["360p"] : currentVideoSrc;
  }
  return variants[quality] || currentVideoSrc;
}

function setPlayerQuality(quality) {
  const video = document.getElementById("videoFrame");
  if (!currentVideo || !video || (quality !== "auto" && !getPlayerQualityOptions(currentVideo)[quality])) return;
  currentPlayerQuality = quality;
  watchAutoFallback = false;
  document.getElementById("qualitySelect").value = quality;
  const source = getPlayerSource(quality);
  if (video.getAttribute("src") === source) return;
  saveContinueWatching(true);
  const resume = playerSourceChange || { time: video.currentTime, playing: !video.paused };
  loadWatchSource(source, resume);
}

function loadWatchSource(source, resume) {
  const video = document.getElementById("videoFrame");
  stopWatchLoading();
  playerSourceChange = resume;
  document.getElementById("watchError").hidden = true;
  document.getElementById("watchEnded").hidden = true;
  watchIsBuffering = false;
  video.src = source;
  video.load();
  scheduleWatchLoading();
  updatePlayButton();
}

function setupPlayerCaptions(item) {
  const video = document.getElementById("videoFrame");
  const select = document.getElementById("subtitleSelect");
  for (const previous of video.querySelectorAll("track")) previous.remove();
  const captions = isLogoVideoSource(item?.video)
    ? [{ src: "uploads/indflixs-intro-en.vtt", language: "en", label: "English CC" }]
    : Array.isArray(item?.captions) ? item.captions : [];
  select.replaceChildren(new Option("Off", "off"));

  for (const caption of captions) {
    const src = resolveVideoSrc(caption?.src);
    const language = String(caption?.language || "").trim();
    if (!src || !language || [...select.options].some(option => option.value === language)) continue;
    const track = document.createElement("track");
    track.kind = "captions";
    track.src = src;
    track.srclang = language;
    track.label = String(caption.label || language);
    video.append(track);
    select.add(new Option(track.label, language));
  }

  const hasCaptions = select.options.length > 1;
  document.getElementById("watchSubtitleRow").hidden = !hasCaptions;
  document.getElementById("watchCaption").hidden = !hasCaptions;
  setCaptionMode(storageGet("indflixsCaptionLanguage", "off"), false);
}

function setCaptionMode(language, remember = true) {
  const select = document.getElementById("subtitleSelect");
  const video = document.getElementById("videoFrame");
  if (![...select.options].some(option => option.value === language)) language = "off";
  select.value = language;
  for (const track of video.querySelectorAll("track")) {
    track.track.mode = track.srclang === language ? "showing" : "disabled";
  }
  document.getElementById("watchCaption").setAttribute("aria-pressed", String(language !== "off"));
  if (remember) storageSet("indflixsCaptionLanguage", language);
}

function toggleCaptions() {
  const select = document.getElementById("subtitleSelect");
  if (select.options.length < 2) return;
  setCaptionMode(select.value === "off" ? select.options[1].value : "off");
  showPlayerControls();
}

function getIntroEnd() {
  const video = document.getElementById("videoFrame");
  const end = Number(currentVideo?.introEnd || currentVideo?.skipIntroAt);
  return Number.isFinite(video?.duration) && end > 0 && end < video.duration ? end : 0;
}

function updateSkipIntroVisibility() {
  const video = document.getElementById("videoFrame");
  const button = document.getElementById("skipIntroBtn");
  const end = getIntroEnd();
  const start = Math.max(0, Number(currentVideo?.introStart) || 0);
  button.hidden = !currentVideo || !end || video.paused || video.currentTime < start || video.currentTime >= end;
}

function skipIntro() {
  const end = getIntroEnd();
  if (end) document.getElementById("videoFrame").currentTime = end;
  showPlayerControls();
}

function renderVideoDetails(item) {
  const title = safeTitle(item);
  setText("watchTitleName", title);
  setText("watchTitleContext", getEpisodeLabel(item) || (isCatalogueDemo(item) ? `INDFLIXS DEMO · ${item.desc || "Upcoming"}` : item?.desc || ""));
}

function scheduleWatchLoading() {
  if (playerLoadingTimer === null && !watchIsBuffering) {
    playerLoadingTimer = setTimeout(() => {
      playerLoadingTimer = null;
      if (!currentVideo || !document.getElementById("watchError").hidden) return;
      watchIsBuffering = true;
      document.getElementById("watchLoading").hidden = false;
      updatePlayButton();
    }, 220);
  }
  if (playerRecoveryTimer === null) playerRecoveryTimer = setTimeout(recoverStalledPlayback, 9500);
}

function recoverStalledPlayback() {
  playerRecoveryTimer = null;
  if (!currentVideo) return;
  const video = document.getElementById("videoFrame");
  const low = getPlayerQualityOptions(currentVideo)["360p"];
  if (currentPlayerQuality === "auto" && !watchAutoFallback && low && video.getAttribute("src") !== low) {
    watchAutoFallback = true;
    loadWatchSource(low, playerSourceChange || { time: video.currentTime, playing: !video.paused });
    return;
  }
  showWatchError();
}

function showWatchError() {
  stopWatchLoading();
  document.getElementById("videoFrame").pause();
  document.getElementById("watchError").hidden = false;
  updatePlayButton();
  showPlayerControls(true);
}

function stopWatchLoading() {
  clearTimeout(playerLoadingTimer);
  clearTimeout(playerRecoveryTimer);
  playerLoadingTimer = null;
  playerRecoveryTimer = null;
  watchIsBuffering = false;
  document.getElementById("watchLoading").hidden = true;
}

function startCurrentVideo() {
  const video = document.getElementById("videoFrame");
  if (!video || !currentVideoSrc) return;
  if (video.ended) video.currentTime = 0;
  if (video.error || !document.getElementById("watchError").hidden) {
    retryCurrentVideo();
    return;
  }
  if (playerSourceChange) {
    playerSourceChange.playing = true;
    return;
  }
  document.getElementById("watchEnded").hidden = true;
  const item = currentVideo;
  scheduleWatchLoading();
  video.play().catch(error => {
    if (currentVideo !== item || error.name === "AbortError") return;
    stopWatchLoading();
    updatePlayButton();
    showPlayerControls(true);
  });
}

function retryCurrentVideo() {
  const video = document.getElementById("videoFrame");
  if (!currentVideoSrc || !video) return;
  const time = playerSourceChange?.time ?? video.currentTime;
  currentPlayerQuality = "auto";
  watchAutoFallback = false;
  configurePlayerQuality();
  loadWatchSource(currentVideoSrc, { time, playing: true });
}

function replayCurrentVideo() {
  const video = document.getElementById("videoFrame");
  video.currentTime = 0;
  startCurrentVideo();
}

function formatPlayerTime(value) {
  const total = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

function updatePlayerClock() {
  const video = document.getElementById("videoFrame");
  const progress = document.getElementById("playerProgress");
  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
  const played = duration ? Math.min(100, video.currentTime / duration * 100) : 0;
  let buffered = played;
  if (duration) {
    for (let i = 0; i < video.buffered.length; i += 1) {
      if (video.buffered.start(i) > video.currentTime) break;
      buffered = Math.max(buffered, Math.min(100, video.buffered.end(i) / duration * 100));
    }
  }
  progress.disabled = !duration;
  progress.value = Math.round(played * 10);
  progress.style.setProperty("--played", `${played}%`);
  progress.style.setProperty("--buffered", `${buffered}%`);
  progress.setAttribute("aria-valuetext", `${formatPlayerTime(video.currentTime)} of ${formatPlayerTime(duration)}`);
  setText("playerCurrentTime", formatPlayerTime(video.currentTime));
  setText("playerDuration", formatPlayerTime(duration));
  updateSkipIntroVisibility();
}

function seekPlayer(value) {
  const video = document.getElementById("videoFrame");
  if (Number.isFinite(video.duration) && video.duration > 0) {
    video.currentTime = Math.min(1, Math.max(0, Number(value) / 1000)) * video.duration;
  }
  showPlayerControls();
}

function skipPlayer(seconds) {
  const video = document.getElementById("videoFrame");
  if (Number.isFinite(video.duration)) {
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds));
  }
  showPlayerControls();
}

function changeVolume(value) {
  const video = document.getElementById("videoFrame");
  video.volume = Math.max(0, Math.min(1, Number(value)));
  video.muted = video.volume === 0;
  storageSet("indflixsPlayerVolume", String(video.volume));
  storageSet("indflixsPlayerMuted", String(video.muted));
  updateMuteButton();
  showPlayerControls();
}

function updateMuteButton() {
  const video = document.getElementById("videoFrame");
  const button = document.getElementById("playerMuteButton");
  const muted = video.muted || video.volume === 0;
  const label = muted ? "Unmute" : "Mute";
  button.textContent = muted ? "🔇︎" : "🔊︎";
  button.setAttribute("aria-pressed", String(muted));
  button.setAttribute("aria-label", label);
  button.title = `${label} (M)`;
  document.getElementById("playerVolume").value = muted ? 0 : video.volume;
}

function toggleMute() {
  const video = document.getElementById("videoFrame");
  if (!video.volume) {
    changeVolume(0.5);
    return;
  }
  video.muted = !video.muted;
  storageSet("indflixsPlayerMuted", String(video.muted));
  updateMuteButton();
  showPlayerControls();
}

function setPlaybackSpeed(value) {
  const select = document.getElementById("playerSpeedSelect");
  const rate = String(value);
  if (![...select.options].some(option => option.value === rate)) return;
  const video = document.getElementById("videoFrame");
  video.defaultPlaybackRate = Number(rate);
  video.playbackRate = Number(rate);
  select.value = rate;
  storageSet("indflixsPlaybackSpeed", rate);
}

function closePlayerSettings() {
  document.getElementById("playerSettingsPanel").hidden = true;
  document.getElementById("watchSettings").setAttribute("aria-expanded", "false");
}

function togglePlayerSettings() {
  const panel = document.getElementById("playerSettingsPanel");
  panel.hidden = !panel.hidden;
  document.getElementById("watchSettings").setAttribute("aria-expanded", String(!panel.hidden));
  showPlayerControls(!panel.hidden);
}

function getNextEpisode() {
  const season = Number(currentVideo?.season) || 1;
  const episode = Number(currentVideo?.episode);
  if (!currentVideo?.seriesId || !Number.isInteger(episode) || episode < 1) return;
  return titles.filter(item => {
    if (item.seriesId !== currentVideo.seriesId || !resolveVideoSrc(item.video)) return false;
    const nextSeason = Number(item.season) || 1;
    const nextEpisode = Number(item.episode);
    return Number.isInteger(nextEpisode) && nextEpisode >= 1
      && (nextSeason > season || (nextSeason === season && nextEpisode > episode));
  }).sort((a, b) => ((Number(a.season) || 1) - (Number(b.season) || 1)) || (Number(a.episode) - Number(b.episode)))[0];
}

function playNextTitle() {
  const next = getNextEpisode();
  if (next) playTrailer(next, true);
}

function updatePlayButton() {
  const video = document.getElementById("videoFrame");
  const button = document.getElementById("playerPlayButton");
  const center = document.getElementById("playerCenterPlayButton");
  const paused = video.paused || video.ended;
  const label = video.ended ? "Replay video" : paused ? "Play" : "Pause";
  button.textContent = paused ? "▶" : "Ⅱ";
  button.setAttribute("aria-label", label);
  button.title = `${label} (Space)`;
  center.hidden = !paused || watchIsBuffering || !document.getElementById("watchError").hidden
    || !document.getElementById("watchEnded").hidden;
}

function togglePlayerPlayback() {
  const video = document.getElementById("videoFrame");
  if (video.ended) replayCurrentVideo();
  else if (video.paused) startCurrentVideo();
  else video.pause();
  showPlayerControls();
}

async function togglePlayerFullscreen() {
  const stage = document.querySelector(".watch-stage");
  const video = document.getElementById("videoFrame");
  try {
    if (document.fullscreenElement === stage && document.exitFullscreen) await document.exitFullscreen();
    else if (document.fullscreenEnabled && stage.requestFullscreen) await stage.requestFullscreen();
    else if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen?.();
    else video.webkitEnterFullscreen?.();
  } catch {
    showPlayerControls(true);
  }
}

async function togglePictureInPicture() {
  const video = document.getElementById("videoFrame");
  try {
    if (document.pictureInPictureElement === video) await document.exitPictureInPicture();
    else if (document.pictureInPictureEnabled && video.requestPictureInPicture) await video.requestPictureInPicture();
    else if (video.webkitSupportsPresentationMode?.("picture-in-picture")) {
      video.webkitSetPresentationMode(video.webkitPresentationMode === "picture-in-picture" ? "inline" : "picture-in-picture");
    }
  } catch {
    showPlayerControls(true);
  }
}

function updateWatchDisplayControls() {
  const video = document.getElementById("videoFrame");
  const full = document.getElementById("watchFullscreen");
  const pip = document.getElementById("watchPip");
  full.hidden = !document.fullscreenEnabled && !video.webkitEnterFullscreen;
  const fullscreen = Boolean(document.fullscreenElement === video.parentElement || video.webkitDisplayingFullscreen);
  full.setAttribute("aria-pressed", String(fullscreen));
  full.setAttribute("aria-label", fullscreen ? "Exit full screen" : "Full screen");
  pip.hidden = !((document.pictureInPictureEnabled && video.requestPictureInPicture)
    || video.webkitSupportsPresentationMode?.("picture-in-picture"));
  pip.disabled = video.readyState < 1;
  pip.setAttribute("aria-pressed", String(document.pictureInPictureElement === video || video.webkitPresentationMode === "picture-in-picture"));
}

function showPlayerControls(hold = false) {
  const player = document.getElementById("watchPlayer");
  const video = document.getElementById("videoFrame");
  clearTimeout(controlsTimer);
  player.classList.remove("controls-hidden");
  if (hold || !currentVideo || video.paused || !document.getElementById("playerSettingsPanel").hidden) return;
  controlsTimer = setTimeout(() => {
    if (!player.querySelector(":focus-visible")) player.classList.add("controls-hidden");
  }, 3000);
}

function handleWatchKeys(event) {
  const player = document.getElementById("watchPlayer");
  if (event.key === "Tab") {
    const controls = [...player.querySelectorAll("button:not(:disabled), input:not(:disabled), select")]
      .filter(element => !element.closest("[hidden]") && getComputedStyle(element).visibility !== "hidden");
    if (!controls.length) return;
    const first = controls[0];
    const last = controls.at(-1);
    const active = document.activeElement;
    if (!controls.includes(active) || (event.shiftKey ? active === first : active === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
    return;
  }
  if (event.key === "Escape" && !document.getElementById("playerSettingsPanel").hidden) {
    event.preventDefault();
    event.stopPropagation();
    closePlayerSettings();
    document.getElementById("watchSettings").focus();
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest("input, select, textarea, [contenteditable]")) return;
  if (event.key === " " && event.target.closest("button")) return;
  const video = document.getElementById("videoFrame");
  switch (event.key.toLowerCase()) {
    case " ":
    case "k": togglePlayerPlayback(); break;
    case "arrowleft": skipPlayer(-10); break;
    case "arrowright": skipPlayer(10); break;
    case "arrowup": changeVolume(video.volume + 0.1); break;
    case "arrowdown": changeVolume(video.volume - 0.1); break;
    case "m": toggleMute(); break;
    case "f": togglePlayerFullscreen(); break;
    case "c": toggleCaptions(); break;
    default: return;
  }
  event.preventDefault();
}

function wirePlayerControls() {
  const player = document.getElementById("watchPlayer");
  const video = document.getElementById("videoFrame");
  player.addEventListener("pointermove", () => showPlayerControls());
  player.addEventListener("focusin", () => showPlayerControls(true));
  player.addEventListener("keydown", handleWatchKeys);
  player.addEventListener("click", event => {
    if (!event.target.closest(".watch-settings")) closePlayerSettings();
  });
  video.addEventListener("click", () => {
    if (player.classList.contains("controls-hidden")) {
      showPlayerControls();
      return;
    }
    clearTimeout(playerClickTimer);
    playerClickTimer = setTimeout(togglePlayerPlayback, 200);
  });
  video.addEventListener("dblclick", () => {
    clearTimeout(playerClickTimer);
    togglePlayerFullscreen();
  });
  video.addEventListener("loadedmetadata", () => {
    if (!currentVideo) return;
    const resume = playerSourceChange;
    playerSourceChange = null;
    if (resume?.time > 0 && Number.isFinite(video.duration)) {
      video.currentTime = Math.min(resume.time, Math.max(0, video.duration - 0.2));
    } else if (!playerRestoredTime) {
      const record = findContinueRecord(currentVideo);
      if (record?.time > 0 && record.time < video.duration - 0.2) video.currentTime = record.time;
    }
    playerRestoredTime = true;
    stopWatchLoading();
    updatePlayerClock();
    updateWatchDisplayControls();
    updatePlayButton();
    if (resume?.playing) startCurrentVideo();
  });
  video.addEventListener("waiting", () => {
    if (!video.paused) scheduleWatchLoading();
  });
  video.addEventListener("playing", () => {
    stopWatchLoading();
    updatePlayButton();
    showPlayerControls();
  });
  video.addEventListener("play", updatePlayButton);
  video.addEventListener("pause", () => {
    if (!playerSourceChange) stopWatchLoading();
    updatePlayButton();
    updateSkipIntroVisibility();
    if (currentVideo) saveContinueWatching(true);
    showPlayerControls(true);
  });
  video.addEventListener("progress", updatePlayerClock);
  video.addEventListener("timeupdate", () => {
    updatePlayerClock();
    saveContinueWatching();
  });
  video.addEventListener("volumechange", updateMuteButton);
  video.addEventListener("ended", () => {
    if (!currentVideo) return;
    saveContinueWatching(true);
    stopWatchLoading();
    document.getElementById("watchNext").hidden = !getNextEpisode();
    document.getElementById("watchEnded").hidden = false;
    updatePlayButton();
    showPlayerControls(true);
  });
  video.addEventListener("error", () => {
    if (!currentVideo) return;
    stopWatchLoading();
    if (video.getAttribute("src") !== currentVideoSrc) {
      const resume = playerSourceChange || { time: video.currentTime, playing: true };
      currentPlayerQuality = "auto";
      watchAutoFallback = true;
      configurePlayerQuality();
      loadWatchSource(currentVideoSrc, resume);
      return;
    }
    showWatchError();
  });
  document.addEventListener("fullscreenchange", updateWatchDisplayControls);
  for (const event of ["enterpictureinpicture", "leavepictureinpicture", "webkitpresentationmodechanged", "webkitbeginfullscreen", "webkitendfullscreen"]) {
    video.addEventListener(event, updateWatchDisplayControls);
  }
}

function rememberProfileStep(view) {
  const panel = document.getElementById("profilePanel");
  if (!panel || panel.classList.contains("hidden")) return;
  if (!profileViewStack.length && view !== "home") profileViewStack = ["home"];
  if (profileViewStack[profileViewStack.length - 1] === view) return;
  profileViewStack.push(view);
  try {
    history.pushState({ indflixsProfileView: view }, "", location.href);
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
  document.getElementById("helpCenterSection")?.classList.add("hidden");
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
  } else if (view === "helpCenter") {
    document.getElementById("mySpaceHome")?.classList.add("hidden");
    document.getElementById("helpCenterSection")?.classList.remove("hidden");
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
  document.getElementById("helpCenterSection")?.classList.add("hidden");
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
  document.getElementById("helpCenterSection")?.classList.add("hidden");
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
  document.getElementById("helpCenterSection")?.classList.add("hidden");
  document.getElementById("profileEditForm")?.classList.add("hidden");
  setProfileEditMode(false);
  document.getElementById("helpSettingsSection")?.classList.remove("hidden");
  renderSettings();
  rememberProfileStep("help");
}

function openHelpCenter() {
  applyProfileStep("helpCenter");
  rememberProfileStep("helpCenter");
  const card = document.querySelector("#profilePanel .side-card");
  if (card) card.scrollTop = 0;
}

function helpSearchTerms(value) {
  const stopWords = new Set(["how", "do", "does", "i", "my", "me", "the", "a", "an",
    "to", "can", "what", "if", "is", "are", "in", "on", "it", "for", "but", "or", "and", "why", "should"]);
  return String(value).toLowerCase()
    .replace(/\b(log|sign)\s+in\b/g, "login")
    .replace(/\b(log|sign)\s+out\b/g, "logout")
    .replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/)
    .filter(word => word && !stopWords.has(word))
    .map(word => word.replace(/(?:ing|ed|s)$/, "") || word);
}

function filterHelpTopics() {
  const input = document.getElementById("helpSearchInput");
  const topics = document.getElementById("helpTopics");
  const status = document.getElementById("helpSearchStatus");
  if (!input || !topics || !status) return;
  const query = input.value.trim();
  const terms = helpSearchTerms(query);
  const entries = [...topics.querySelectorAll(".help-topic")].map(topic => {
    const topicWords = helpSearchTerms(topic.querySelector("summary").textContent.replace(/\d+ questions?/, ""));
    const questions = [...topic.querySelectorAll(".help-question")].map(question => {
      const titleWords = helpSearchTerms(question.querySelector("summary").textContent);
      const bodyWords = helpSearchTerms(question.querySelector("p").textContent);
      const hasWord = (words, term) => words.some(word =>
        word === term || (term.length >= 4 && word.startsWith(term)));
      const score = terms.reduce((sum, term) => sum + (hasWord(titleWords, term) ? 3
        : hasWord(bodyWords, term) ? 2 : hasWord(topicWords, term) ? 1 : 0), 0);
      return { question, score };
    });
    return { topic, questions };
  });
  const bestScore = Math.max(0, ...entries.flatMap(entry => entry.questions.map(item => item.score)));
  let matches = 0;
  for (const { topic, questions } of entries) {
    let visible = 0;
    for (const { question, score } of questions) {
      const match = !query || (bestScore > 0 && score >= bestScore * .6);
      question.hidden = !match;
      if (match) { visible++; matches++; }
      if (query || !match) question.open = false;
    }
    topic.hidden = visible === 0;
    if (query || topic.dataset.filtered === "true") topic.open = Boolean(query && visible);
    topic.dataset.filtered = String(Boolean(query));
    topic.querySelector("summary span").textContent = visible + (visible === 1 ? " question" : " questions");
  }
  status.textContent = query
    ? (matches ? `${matches} matching ${matches === 1 ? "question" : "questions"}` : "No matching questions. Try different words or contact Customer Care.")
    : "";
}

function wireHelpCenter() {
  const form = document.getElementById("helpSearchForm");
  const input = document.getElementById("helpSearchInput");
  if (!form || !input) return;
  input.addEventListener("input", filterHelpTopics);
  form.addEventListener("submit", event => {
    event.preventDefault();
    filterHelpTopics();
    if (input.value.trim()) {
      document.querySelector(".help-topic:not([hidden]) > summary")?.focus();
    }
  });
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
  document.getElementById("helpCenterSection")?.classList.add("hidden");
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
    grid.querySelector(".avatar-option.active")?.scrollIntoView({ behavior: getScrollBehavior(), block: "nearest", inline: "center" });
  });
}

function selectAvatar(name) {
  selectedAvatar = name;
  storageSet("indflixsAvatar", name);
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
  storageSet("indflixsAvatar", selectedAvatar);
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
    storageSet("indflixsAvatar", selectedAvatar);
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
  if (title === "Help Center") {
    openHelpCenter();
    return;
  }
  document.getElementById("helpCenterSection")?.classList.add("hidden");
  document.getElementById("profilePanel")?.classList.remove("help-split");
  document.getElementById("mySpaceHome")?.classList.add("hidden");
  document.getElementById("subscribeSection")?.classList.add("hidden");
  document.getElementById("helpSettingsSection")?.classList.add("hidden");
  document.getElementById("avatarSection")?.classList.add("hidden");
  document.getElementById("profileEditForm")?.classList.add("hidden");
  setProfileEditMode(false);
  setText("footerPageTitle", title === "About Us" ? "About INDFLIXS Entertainment" : title);
  setText("footerPageCopy", getFooterPageCopy(title));
  document.getElementById("footerPageBrand")?.classList.toggle("hidden", title === "About Us");
  document.getElementById("footerPageCopy")?.classList.toggle("hidden", title === "About Us");
  document.getElementById("aboutUsContent")?.classList.toggle("hidden", title !== "About Us");
  document.getElementById("footerPageSection")?.classList.remove("hidden");
  const card = document.querySelector("#profilePanel .side-card");
  if (card) card.scrollTop = 0;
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
  syncWatchlistButtons(database);
  renderLibrary();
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

  const items = getContinueWatchingItems();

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
  if (currentUser && !hasActiveProfile()) {
    pendingPanelView = "myList";
    if (requireProfileSelection("Login first to open My List.")) return;
  }
  pendingPanelView = null;
  openLibrary();
}

function makeResumeCard(record) {
  const key = encodeURIComponent(JSON.stringify(record)).replace(/'/g, "%27");
  const identity = encodeURIComponent(record.id || "").replace(/'/g, "%27");
  const percent = Math.max(0, Math.min(100, Math.round(Number(record.percent || 0) * 100)));
  const left = Math.max(0, record.duration - record.time);
  const title = escapeHtmlAttr(safeTitle(record));
  const label = getEpisodeLabel(record) || (isCatalogueDemo(record) ? record.desc : "");
  const detail = label ? escapeHtmlAttr(label) + " · " : "";
  return `
    <article class="watch-resume-card">
      <button type="button" class="watch-resume-play" onclick="playTrailerRecordByKey('${key}', true)" aria-label="Resume ${title}${record.desc ? ` · ${escapeHtmlAttr(record.desc)}` : ""}">
        <span class="watch-resume-art"><img src="${escapeHtmlAttr(resolvePosterImage(record))}" alt="" loading="lazy"><span aria-hidden="true">▶</span></span>
        <span class="watch-resume-copy">
          <strong>${title}</strong>
          <span>${detail}${formatPlayerTime(left)} left</span>
        </span>
        <span class="watch-resume-progress" aria-hidden="true"><i style="width:${percent}%"></i></span>
      </button>
      <button type="button" class="watch-resume-remove" onclick="removeContinueWatching('${identity}')" aria-label="Remove ${title} from Continue Watching" title="Remove from Continue Watching">×</button>
    </article>`;
}

function renderContinueWatching() {
  const items = getContinueWatchingItems().slice(0, 8);
  const home = document.getElementById("homeContinue");
  const homeGrid = document.getElementById("homeContinueGrid");
  const markup = items.map(makeResumeCard).join("");
  if (home && homeGrid) {
    home.classList.toggle("hidden", !items.length);
    homeGrid.innerHTML = markup;
  }
  const profileGrid = document.getElementById("continueGrid");
  if (profileGrid) profileGrid.innerHTML = markup || '<p class="empty-state">Watch a video and it will appear here.</p>';
}

function removeContinueWatching(encodedId) {
  const id = decodeURIComponent(encodedId || "");
  const database = getDatabase();
  const target = database.continueWatching.find(record => record.id === id && recordBelongsToCurrentViewer(record));
  if (!target) return;
  const identity = getHistoryIdentity(target, { ignoreCatalogIndex: true });
  database.continueWatching = database.continueWatching.filter(record => !recordBelongsToCurrentViewer(record)
    || getHistoryIdentity(record, { ignoreCatalogIndex: true }) !== identity);
  saveDatabase(database);
  storageSet(continueWatchingKey, JSON.stringify(database.continueWatching));
  renderContinueWatching();
  renderWatchedList();
  showToast("Removed from Continue Watching");
}

function renderSettings() {
  setText("settingsEmail", currentUser?.email || "Login required");
  const toggle = document.getElementById("parentalLockToggle");
  if (toggle) toggle.checked = storageGet("indflixsParentalLock") === "on";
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
  if (type === "help") {
    openHelpCenter();
    return;
  }
  document.querySelectorAll(".settings-item").forEach(item => item.classList.remove("active"));
  button?.classList.add("active");
  document.getElementById("parentalLockPanel")?.classList.toggle("hidden", type !== "parental");
}

function toggleParentalLock(enabled) {
  storageSet("indflixsParentalLock", enabled ? "on" : "off");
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
    const apiTitles = (await response.json())
      .filter(item => item.id !== logoVideoTitle.id
        && item._id !== logoVideoTitle.id
        && safeTitle(item).toLowerCase() !== logoVideoTitle.title.toLowerCase())
      .map(mapApiTitle);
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
  panel?.scrollIntoView({ behavior: getScrollBehavior(), block: "nearest" });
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
  storageSet("indflixsAvatar", selectedAvatar);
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
  storageSet("indflixsAvatar", selectedAvatar);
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

function openProfile() {
  if (requireProfileSelection("Login first to open Dashboard.")) return;

  document.getElementById("profilePanel")?.classList.remove("hidden");
  document.body.classList.add("profile-open");
  hideSpaceSections();
  updateProfile();
  profileViewStack = ["home"];
  try {
    history.pushState({ indflixsProfileView: "home" }, "", location.href);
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
  if (!document.getElementById("helpCenterSection")?.classList.contains("hidden")) return "helpCenter";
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

  const player = document.getElementById("watchPlayer");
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
  if (isLibraryPage) {
    location.assign(homePageUrl().href);
    return;
  }
  closeProfile();
  revealCatalogSection("home");
  setActiveNav("home");
  rememberSectionStep("home");
}

function scrollToRail(id, link) {
  if (isLibraryPage) {
    location.assign(homePageUrl(id).href);
    return;
  }
  closeProfile();
  setActiveNav(id, link);
  revealCatalogSection(id);
  rememberSectionStep(id);
}

function revealCatalogSection(id) {
  if (id === "myLibrary") document.getElementById(id).classList.remove("hidden");
  else document.getElementById("myLibrary").classList.add("hidden");
  const section = document.getElementById(id);
  if (section?.classList.contains("hidden")) {
    const entry = INDFLIXS_SECTION_DATABASE.find(item => item.id === id);
    showCatalogResults([], entry?.label || "Double Bill");
    return;
  }
  document.getElementById("searchResults")?.classList.add("hidden");
  section?.scrollIntoView({ behavior: getScrollBehavior(), block: "start" });
}

function setActiveNav(id, link = null) {
  document.querySelectorAll(".nav-link").forEach(navLink => navLink.classList.remove("active"));
  const activeLink = link || document.querySelector(`.nav-link[onclick*="'${id}'"]`);
  activeLink?.classList.add("active");
}

function rememberSectionStep(id) {
  if (suppressNavHistory) return;
  try {
    history.pushState({ indflixsSection: id }, "", location.href);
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
  const saved = storageGet("indflixsSelectedLanguage");
  const label = document.querySelector(".lang-btn-label");
  if (label) label.textContent = saved || "Language";
}

function setLanguage(language) {
  storageSet("indflixsSelectedLanguage", language);
  updateLanguageButtonLabel();
  closeLanguageMenuNow();
  showLanguageTitles(language);
  showToast(`Language selected: ${language}`);
}

function showLanguageTitles(language) {
  if (isLibraryPage) {
    location.assign(homePageUrl("", { language }).href);
    return;
  }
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
  setText("resultsHeading", "All Videos");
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
  section.scrollIntoView({ behavior: getScrollBehavior(), block: "start" });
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
  scrollToRail(id);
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
  if (currentVideo) {
    closePlayer();
    return;
  }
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
  if (isLibraryPage) {
    openLibrary(libraryModeFromUrl(), false);
    return;
  }

  const section = event.state?.indflixsSection || "home";
  const target = document.getElementById(section);
  if (!target) return;
  suppressNavHistory = true;
  setActiveNav(section);
  revealCatalogSection(section);
  suppressNavHistory = false;
});

function initializeCatalogueMotion() {
  if (!("IntersectionObserver" in window)) return;
  const hero = document.querySelector(".full-screen-intro");
  const nav = document.getElementById("sideNav");
  if (hero && nav) {
    new IntersectionObserver(([entry]) => nav.classList.toggle("ott-nav-scrolled", entry.intersectionRatio < 0.25), {
      threshold: [0, 0.25]
    }).observe(hero);
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("ott-reveal");
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.1 });
  document.querySelectorAll("#home > .rail").forEach(section => observer.observe(section));
}

function getScrollBehavior() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
}

function initializeApp() {
  if (appInitialized) return;
  appInitialized = true;
  if (isLibraryPage) {
    const section = document.getElementById("myLibrary");
    section.dataset.mode = libraryModeFromUrl();
    section.classList.remove("hidden");
  }
  markMobileRuntime();
  const storedAvatar = storageGet("indflixsAvatar");
  selectedAvatar = avatars.some(avatar => avatar.name === storedAvatar)
    ? storedAvatar
    : selectedAvatar;
  syncCountryCodePicker(
    document.getElementById("countryCodeInput")?.value || "+91",
    document.getElementById("countryCodePicker")?.dataset.country || "in"
  );
  if (storageGet("indflixsCompactMode") === "yes") {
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
    if (!history.state) history.replaceState({ indflixsSection: "home" }, "", location.href);
  } catch {
    // Browser history may be unavailable in some local preview modes.
  }
  titles = [...getStoredUploads(), ...titles];
  wireNavTooltipHover();
  wireSearchControls();
  wireHelpCenter();
  wireLanguageDropdown();
  wireSectionDropdown();
  updateLanguageButtonLabel();
  syncRailLabelsFromDatabase();
  renderRows();
  if (isLibraryPage) openLibrary(libraryModeFromUrl(), false);
  initializeSiteBackground();
  initializeCatalogueMotion();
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
  if (!isLibraryPage) {
    const url = new URL(location.href);
    const search = url.searchParams.get("search");
    const browse = url.searchParams.get("browse");
    const language = url.searchParams.get("language");
    if (search || browse || language) {
      for (const key of ["search", "browse", "language"]) url.searchParams.delete(key);
      history.replaceState(history.state, "", url.href);
      requestAnimationFrame(() => {
        if (search) openSearchBox(true);
        else if (browse) filterBy(browse);
        else if (language) showLanguageTitles(language);
      });
    } else if (url.hash) {
      requestAnimationFrame(() => document.getElementById(url.hash.slice(1))?.scrollIntoView({ block: "start" }));
    }
  }
}

function onGlobalShortcutKeyDown(event) {
  if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey
    && !event.target.closest?.("input, textarea, select, [contenteditable]")
    && !currentVideo && document.getElementById("loginModal").classList.contains("hidden")
    && document.getElementById("profilePanel").classList.contains("hidden")) {
    event.preventDefault();
    openSearchBox(true);
    return;
  }
  if (event.key !== "Escape" && event.key !== "Esc") return;
  const loginOpen = document.getElementById("loginModal")?.classList.contains("hidden") === false;
  const profileOpen = document.getElementById("profilePanel")?.classList.contains("hidden") === false;
  const playerOpen = document.getElementById("watchPlayer")?.classList.contains("hidden") === false;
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
























