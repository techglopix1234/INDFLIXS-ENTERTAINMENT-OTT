'use strict';

const demoTitles = [
  { id: 'quiet-crown', slug: 'the-quiet-crown', title: 'The Quiet Crown', kind: 'series', description: 'A reluctant heir returns to a fading palace and finds that the family secret keeping the kingdom together may be the one thing that can bring it down.', year: 2025, rating: 'U/A 16+', runtime: 48, theme: 'amber', badge: 'NEW SEASON', tags: ['Original', 'Drama', 'Family'], trending: true, new: true },
  { id: 'monsoon-letter', slug: 'monsoon-letter', title: 'Monsoon Letter', kind: 'movie', description: 'A misplaced letter takes a photographer back to the hill town she left behind, and to a love story she never quite finished.', year: 2025, rating: 'U/A 13+', runtime: 112, theme: 'rose', badge: 'JUST ADDED', tags: ['Romance', 'Drama', 'Award'], trending: true, new: true, award: true },
  { id: 'suryagarh', slug: 'suryagarh', title: 'Suryagarh', kind: 'movie', description: 'Two estranged sisters cross a sunlit desert to return a family heirloom before the last train leaves the station.', year: 2024, rating: 'U/A 13+', runtime: 124, theme: 'amber', badge: 'TRENDING', tags: ['Adventure', 'Family', 'Award'], trending: true, award: true },
  { id: 'midnight-marine-drive', slug: 'midnight-marine-drive', title: 'Midnight at Marine Drive', kind: 'series', description: 'One night, three strangers, and a city that remembers more than it lets on.', year: 2025, rating: 'U/A 16+', runtime: 42, theme: 'violet', badge: 'TOP 10', tags: ['Mystery', 'Drama', 'Romance'], trending: true, new: true },
  { id: 'little-comet-club', slug: 'little-comet-club', title: 'Little Comet Club', kind: 'series', description: 'A curious group of young friends turns a rooftop telescope into a doorway to big ideas, brave teamwork, and a little cosmic mischief.', year: 2024, rating: 'U', runtime: 22, theme: 'teal', badge: 'FAMILY PICK', tags: ['Kids', 'Family', 'Adventure'], trending: true },
  { id: 'raag-of-fire', slug: 'raag-of-fire', title: 'Raag of Fire', kind: 'movie', description: 'A gifted tabla player and a classically trained singer find an unexpected rhythm while saving the music school that raised them.', year: 2024, rating: 'U/A 13+', runtime: 118, theme: 'crimson', tags: ['Music', 'Romance', 'Drama'], new: true },
  { id: 'beyond-the-blue', slug: 'beyond-the-blue', title: 'Beyond the Blue', kind: 'movie', description: 'A coastal rescue team follows an impossible signal into deep water and discovers a choice that will change their lives.', year: 2025, rating: 'U/A 13+', runtime: 106, theme: 'blue', badge: 'COMING SOON', tags: ['Adventure', 'Family'], new: true },
  { id: 'the-last-dossier', slug: 'the-last-dossier', title: 'The Last Dossier', kind: 'series', description: 'A meticulous archivist uncovers a case file that was never meant to be opened, then becomes the only person who can finish the story.', year: 2023, rating: 'U/A 16+', runtime: 46, theme: 'jade', badge: 'AWARD WINNER', tags: ['Thriller', 'Mystery', 'Award'], award: true },
  { id: 'rangrez', slug: 'rangrez', title: 'Rangrez', kind: 'movie', description: 'A quiet painter and a lively wedding planner make a deal to help one another start over, and accidentally colour in the same future.', year: 2024, rating: 'U/A 13+', runtime: 109, theme: 'rose', tags: ['Romance', 'Comedy', 'Family'] },
  { id: 'green-room', slug: 'the-green-room', title: 'The Green Room', kind: 'live', description: 'An intimate live music night with rising voices, stripped-back performances, and a little room for the unexpected.', year: 2025, rating: 'U/A 13+', runtime: 90, theme: 'teal', badge: 'LIVE TONIGHT', tags: ['Live', 'Music'], trending: true, new: true },
  { id: 'city-of-glass', slug: 'city-of-glass', title: 'City of Glass', kind: 'series', description: 'A young architect returns home to restore a beloved theatre and begins to see her city, and her own ambitions, differently.', year: 2024, rating: 'U/A 13+', runtime: 44, theme: 'violet', tags: ['Drama', 'Romance', 'Family'] },
  { id: 'little-chef', slug: 'little-chef-big-dreams', title: 'Little Chef, Big Dreams', kind: 'movie', description: 'A fearless young cook brings a neighbourhood together one inventive lunchbox at a time.', year: 2023, rating: 'U', runtime: 96, theme: 'amber', badge: 'KIDS FAVOURITE', tags: ['Kids', 'Family', 'Comedy'] },
  { id: 'unbound', slug: 'unbound', title: 'Unbound', kind: 'movie', description: 'A marathon runner from a small town learns that the finish line means something different to everyone waiting at home.', year: 2025, rating: 'U/A 13+', runtime: 121, theme: 'crimson', tags: ['Drama', 'Sports', 'Award'], award: true },
  { id: 'front-row', slug: 'front-row', title: 'Front Row', kind: 'live', description: 'Artists, makers and storytellers share the songs and moments that changed everything in a warm, one-night-only session.', year: 2025, rating: 'U/A 13+', runtime: 75, theme: 'indigo', badge: 'LIVE', tags: ['Live', 'Music', 'Interview'], trending: true }
];

const plans = [
  { id: 'silver', name: 'Silver', price: 99, description: 'A lovely way to get started.', features: ['HD on one screen', 'Watch across devices', 'Full story library'] },
  { id: 'gold', name: 'Gold', price: 199, description: 'For the stories you share.', features: ['Full HD on two screens', 'Downloads ready for integration', 'Profiles for the family', 'Full story library'] },
  { id: 'signature', name: 'Signature', price: 399, description: 'A little more room for everyone.', features: ['4K-ready plan tier', 'Four screens', 'Kids profiles', 'Full story library'] }
];

const state = {
  titles: demoTitles.slice(),
  view: 'home',
  filter: 'all',
  query: '',
  listView: false,
  watchlist: new Set(readWatchlist()),
  user: null,
  profiles: [],
  profileId: localStorage.getItem('indflixs-profile') || null,
  authMode: 'login',
  adminTitles: []
};

const headings = {
  home: ['HANDPICKED FOR YOU', 'A little something for every mood'],
  movies: ['THE FEATURE COLLECTION', 'Movies made to stay with you'],
  series: ['YOUR NEXT ALL-NIGHTER', 'Stories that keep unfolding'],
  romance: ['A LITTLE CLOSER', 'For the romantics at heart'],
  kids: ['LITTLE BIG WORLDS', 'Something lovely for everyone'],
  live: ['RIGHT HERE, RIGHT NOW', 'Live shows and special nights'],
  watchlist: ['SAVED FOR LATER', 'Your personal watchlist']
};

const posterThemes = new Set(['amber', 'rose', 'violet', 'teal', 'crimson', 'blue', 'jade', 'indigo']);

// Key artwork by slug so the same images work with demo and MySQL catalogue IDs.
const posterArtwork = Object.fromEntries([
  'the-quiet-crown', 'monsoon-letter', 'suryagarh', 'midnight-marine-drive',
  'little-comet-club', 'raag-of-fire', 'beyond-the-blue', 'the-last-dossier',
  'rangrez', 'the-green-room', 'city-of-glass', 'little-chef-big-dreams',
  'unbound', 'front-row'
].map((slug) => [slug, 'assets/posters/' + slug + '.jpg']));

const titleBackdrops = {
  'the-quiet-crown': 'assets/cinematic/quiet-crown.jpg',
  'monsoon-letter': 'assets/cinematic/monsoon-letter.jpg',
  'midnight-marine-drive': 'assets/cinematic/midnight-marine-drive.jpg'
};

document.addEventListener('error', (event) => {
  if (event.target instanceof HTMLImageElement && event.target.classList.contains('poster-image')) {
    event.target.hidden = true;
    event.target.closest('.poster-art').classList.add('poster-art--unavailable');
  }
}, true);

document.querySelectorAll('.brand-logo').forEach((brandLogo) => {
  function showBrandFallback() {
    brandLogo.hidden = true;
    if (brandLogo.nextElementSibling) brandLogo.nextElementSibling.hidden = false;
  }
  brandLogo.addEventListener('error', showBrandFallback);
  if (brandLogo.complete && brandLogo.naturalWidth === 0) showBrandFallback();
});

function readWatchlist() {
  try { return JSON.parse(localStorage.getItem('indflixs-watchlist') || '[]').map(String); }
  catch { return []; }
}

function saveWatchlist() {
  localStorage.setItem('indflixs-watchlist', JSON.stringify(Array.from(state.watchlist)));
}

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
}

function titleById(id) {
  return state.titles.find((item) => String(item.id) === String(id) || item.slug === String(id));
}

function themeName(theme) {
  return posterThemes.has(theme) ? theme : 'amber';
}

function prettyKind(kind) {
  return kind === 'series' ? 'Series' : kind === 'live' ? 'Live show' : 'Movie';
}

function prettyRuntime(minutes) {
  const number = Number(minutes || 0);
  if (number >= 60) return Math.floor(number / 60) + 'h ' + (number % 60 ? number % 60 + 'm' : '');
  return number ? number + 'm' : 'New';
}

function toast(message) {
  const region = document.getElementById('toastRegion');
  const item = document.createElement('div');
  item.className = 'toast';
  item.textContent = message;
  region.append(item);
  window.setTimeout(() => item.remove(), 3800);
}

function showDialog(id) {
  const dialog = document.getElementById(id);
  if (dialog && !dialog.open) dialog.showModal();
}

function closeDialog(id) {
  const dialog = document.getElementById(id);
  if (dialog && dialog.open) dialog.close();
}

function createPoster(item, presentation = 'card') {
  const slug = item.slug || '';
  const imagePath = presentation !== 'card' && Object.hasOwn(titleBackdrops, slug)
    ? titleBackdrops[slug]
    : (Object.hasOwn(posterArtwork, slug) ? posterArtwork[slug] : null);
  const initials = String(item.title || 'INDFLIXS').split(/\s+/).map((word) => word[0]).slice(0, 2).join('').toUpperCase();
  const image = imagePath ? '<img class="poster-image" src="' + imagePath + '" alt="" loading="' + (presentation === 'card' ? 'lazy' : 'eager') + '" decoding="async" data-poster-slug="' + escapeHtml(slug) + '">' : '';
  const label = presentation === 'card' ? '<span class="poster-label"><small>INDFLIXS ORIGINAL</small><strong>' + escapeHtml(item.title) + '</strong></span>' : '';
  return '<div class="poster-art theme-' + themeName(item.theme) + (imagePath ? ' poster-art--image' : ' poster-art--fallback') + '" aria-hidden="true">' + image + '<span class="poster-monogram">' + escapeHtml(initials) + '</span><span class="poster-shade"></span>' + label + '</div>';
}

function cardMarkup(item) {
  const watched = state.watchlist.has(String(item.id));
  const badge = item.badge ? '<span class="poster-badge">' + escapeHtml(item.badge) + '</span>' : '';
  return '<article class="title-card" tabindex="0" role="button" aria-label="More about ' + escapeHtml(item.title) + '" data-title-id="' + escapeHtml(item.id) + '">' +
    '<div class="poster-wrap">' + createPoster(item) + badge +
    '<div class="card-overlay"><button type="button" data-action="play" data-title-id="' + escapeHtml(item.id) + '" aria-label="Play ' + escapeHtml(item.title) + '">▶</button><button type="button" data-action="watchlist" data-title-id="' + escapeHtml(item.id) + '" aria-label="' + (watched ? 'Remove from' : 'Add to') + ' My List">' + (watched ? '♥' : '＋') + '</button></div></div>' +
    '<div class="card-copy"><div class="card-title-line"><span class="card-title">' + escapeHtml(item.title) + '</span><span class="card-rating">' + escapeHtml(item.rating || 'U/A') + '</span></div>' +
    '<p class="card-meta">' + escapeHtml(prettyKind(item.kind)) + '<span class="meta-sep">·</span>' + escapeHtml(item.year) + '<span class="meta-sep">·</span>' + escapeHtml(prettyRuntime(item.runtime)) + '</p></div></article>';
}

function titleGroups() {
  const visible = filterTitles();
  if (state.query || state.view !== 'home') return visible.length ? [{ label: state.query ? 'Search results' : (headings[state.view] || headings.home)[1], items: visible }] : [];
  if (state.filter !== 'all') return visible.length ? [{ label: filterLabel(state.filter), items: visible }] : [];
  const groups = [
    { label: 'Trending in India', items: state.titles.filter((item) => item.trending) },
    { label: 'New stories, just added', items: state.titles.filter((item) => item.new) },
    { label: 'A little romance', items: state.titles.filter((item) => hasTag(item, 'Romance')) },
    { label: 'For little explorers', items: state.titles.filter((item) => hasTag(item, 'Kids')) },
    { label: 'Live, in the moment', items: state.titles.filter((item) => item.kind === 'live') }
  ];
  return groups.map((group) => ({ label: group.label, items: takeFilter(group.items) })).filter((group) => group.items.length);
}

function hasTag(item, tag) {
  return (item.tags || []).some((value) => String(value).toLowerCase() === tag.toLowerCase());
}

function takeFilter(items) {
  if (state.filter === 'new') return items.filter((item) => item.new);
  if (state.filter === 'trending') return items.filter((item) => item.trending);
  if (state.filter === 'award') return items.filter((item) => item.award || hasTag(item, 'Award'));
  return items;
}

function filterLabel(filter) {
  return filter === 'new' ? 'Just added' : filter === 'trending' ? 'Trending now' : filter === 'award' ? 'Award winners' : 'For you';
}

function filterTitles() {
  let items = state.titles.slice();
  if (state.view === 'movies') items = items.filter((item) => item.kind === 'movie');
  else if (state.view === 'series') items = items.filter((item) => item.kind === 'series');
  else if (state.view === 'romance') items = items.filter((item) => hasTag(item, 'Romance'));
  else if (state.view === 'kids') items = items.filter((item) => hasTag(item, 'Kids'));
  else if (state.view === 'live') items = items.filter((item) => item.kind === 'live');
  else if (state.view === 'watchlist') items = items.filter((item) => state.watchlist.has(String(item.id)));
  if (state.query) {
    const query = state.query.toLowerCase();
    items = items.filter((item) => [item.title, item.description, item.kind, ...(item.tags || [])].join(' ').toLowerCase().includes(query));
  }
  if (state.view !== 'home') items = takeFilter(items);
  return items;
}

function renderCatalog() {
  const [eyebrow, heading] = headings[state.view] || headings.home;
  const groups = titleGroups();
  document.getElementById('catalogEyebrow').textContent = state.query ? 'FIND YOUR NEXT FAVOURITE' : eyebrow;
  document.getElementById('catalogHeading').textContent = state.query ? 'Stories for “' + state.query + '”' : heading;
  document.getElementById('catalogCount').textContent = state.query ? groups.reduce((sum, group) => sum + group.items.length, 0) + ' titles' : '';
  const container = document.getElementById('catalogRows');
  container.innerHTML = groups.map((group) => '<section class="content-row"><div class="row-heading"><h3>' + escapeHtml(group.label) + '</h3><small>' + group.items.length + (group.items.length === 1 ? ' story' : ' stories') + '</small></div><div class="card-grid' + (state.listView ? ' card-grid--list' : '') + '">' + group.items.map(cardMarkup).join('') + '</div></section>').join('');
  document.getElementById('emptyState').hidden = groups.length > 0;
  document.getElementById('filterBar').hidden = Boolean(state.query);
  document.querySelectorAll('[data-filter]').forEach((button) => button.classList.toggle('is-selected', button.dataset.filter === state.filter));
}

function setView(view, shouldScroll) {
  if (view === 'plans') { openPlans(); return; }
  state.view = headings[view] ? view : 'home';
  state.filter = 'all';
  document.querySelectorAll('.nav-link').forEach((button) => button.classList.toggle('is-active', button.dataset.view === state.view));
  const home = state.view === 'home';
  document.querySelector('.hero').hidden = !home;
  document.querySelector('.welcome-strip').hidden = !home;
  document.querySelector('.membership-band').hidden = !home;
  renderCatalog();
  closeMenu();
  if (shouldScroll) document.getElementById('catalogSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function openDetail(id) {
  const item = titleById(id);
  if (!item) return;
  const tags = (item.tags || []).map((tag) => '<span class="tag-pill">' + escapeHtml(tag) + '</span>').join('');
  const watched = state.watchlist.has(String(item.id));
  document.getElementById('detailContent').innerHTML = '<div class="detail-hero">' + createPoster(item, 'detail') + '<div class="detail-hero-copy"><p class="eyebrow">' + escapeHtml(item.badge || 'INDFLIXS ORIGINAL') + '</p><h2 id="detailTitle">' + escapeHtml(item.title) + '</h2><div class="detail-meta"><span>' + escapeHtml(item.year) + '</span><span>' + escapeHtml(item.rating || 'U/A 13+') + '</span><span>' + escapeHtml(prettyKind(item.kind)) + '</span><span>' + escapeHtml(prettyRuntime(item.runtime)) + '</span></div><p class="detail-description">' + escapeHtml(item.description) + '</p><div class="detail-actions"><button class="button button--gold" type="button" data-action="play" data-title-id="' + escapeHtml(item.id) + '">▶ Play</button><button class="button button--outline" type="button" data-action="watchlist" data-title-id="' + escapeHtml(item.id) + '">' + (watched ? '♥ In My List' : '＋ My List') + '</button></div></div></div><div class="detail-bottom">' + tags + '</div>';
  showDialog('detailDialog');
}

function openPlayer(id) {
  const item = titleById(id);
  if (!item) return;
  const media = item.playbackUrl && /^https:\/\//i.test(item.playbackUrl)
    ? '<video class="player-video" controls playsinline autoplay src="' + escapeHtml(item.playbackUrl) + '"></video>'
    : '<div class="player-screen">' + createPoster(item, 'player') + '<div class="player-message"><span class="play-disc">▶</span><h2>Ready when your story is.</h2><p>This title has no licensed playback source connected yet. Add a provider playback URL in Studio to enable the player. No stream will start in this demo.</p></div></div>';
  document.getElementById('playerContent').innerHTML = media + '<div class="player-caption">' + escapeHtml(item.title) + ' <span>·</span> Playback integration preview</div>';
  closeDialog('detailDialog');
  showDialog('playerDialog');
}

async function toggleWatchlist(id) {
  const key = String(id);
  const item = titleById(key);
  if (state.watchlist.has(key)) {
    state.watchlist.delete(key);
    toast('Removed from My List.');
    if (state.user && state.profileId && item && /^\d+$/.test(key)) {
      fetch('/api/watchlist/' + encodeURIComponent(key) + '?profileId=' + encodeURIComponent(state.profileId), { method: 'DELETE' }).catch(() => {});
    }
  } else {
    state.watchlist.add(key);
    toast('Saved to My List.');
    if (state.user && state.profileId && item && /^\d+$/.test(key)) {
      fetch('/api/watchlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profileId: Number(state.profileId), titleId: Number(key) }) }).catch(() => {});
    }
  }
  saveWatchlist();
  renderCatalog();
  if (document.getElementById('detailDialog').open) openDetail(key);
}

function openAuth(mode) {
  state.authMode = mode || 'login';
  renderAuth();
  showDialog('authDialog');
}

function renderAuth(message) {
  const registering = state.authMode === 'register';
  const content = document.getElementById('authContent');
  content.innerHTML = '<p class="eyebrow">WELCOME TO INDFLIXS</p><h2 class="modal-heading" id="authTitle">' + (registering ? 'Your next story starts here.' : 'Good to have you back.') + '</h2><p class="modal-intro">' + (registering ? 'Create your account to keep your profiles and watchlist together.' : 'Sign in to pick up right where you left off.') + '</p><form class="form-stack" id="authForm" data-auth-mode="' + (registering ? 'register' : 'login') + '">' +
    (registering ? '<label class="form-field">Your name<input name="name" autocomplete="name" required maxlength="100" placeholder="Aarti Sharma"></label>' : '') +
    '<label class="form-field">Email address<input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com"></label><label class="form-field">Password<input name="password" type="password" autocomplete="' + (registering ? 'new-password' : 'current-password') + '" required minlength="' + (registering ? '12' : '1') + '" maxlength="128" placeholder="' + (registering ? 'At least 12 characters' : 'Your password') + '"></label>' +
    (registering ? '<p class="form-hint">Use at least 12 characters. Account creation requires the local MySQL backend.</p>' : '') +
    '<p class="form-message" id="authMessage">' + escapeHtml(message || '') + '</p><button class="button button--gold" type="submit">' + (registering ? 'Create my account' : 'Sign in') + '</button><button class="form-switch" type="button" data-action="auth-toggle">' + (registering ? 'Already have an account? Sign in' : 'New to INDFLIXS? Create an account') + '</button></form>';
}

async function submitAuth(form) {
  const mode = form.dataset.authMode;
  const data = Object.fromEntries(new FormData(form).entries());
  const message = document.getElementById('authMessage');
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  if (message) message.textContent = 'Connecting securely…';
  try {
    const response = await fetch('/api/auth/' + (mode === 'register' ? 'register' : 'login'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Please try again.');
    state.user = result.user;
    await loadProfiles();
    document.querySelector('.sign-in-button').hidden = true;
    document.querySelector('.studio-button').hidden = state.user.role !== 'admin';
    closeDialog('authDialog');
    toast('Welcome, ' + state.user.name.split(/\s+/)[0] + '.');
  } catch (error) {
    renderAuth(error.message || 'The account service could not be reached. Check MySQL and try again.');
  } finally {
    const button = document.querySelector('#authForm button[type="submit"]');
    if (button) button.disabled = false;
  }
}

async function loadProfiles() {
  if (!state.user) return;
  try {
    const response = await fetch('/api/profiles');
    if (!response.ok) return;
    const data = await response.json();
    state.profiles = data.items || [];
    if (!state.profiles.some((profile) => String(profile.id) === String(state.profileId))) {
      state.profileId = state.profiles.length ? String(state.profiles[0].id) : null;
      if (state.profileId) localStorage.setItem('indflixs-profile', state.profileId);
    }
    await loadServerWatchlist();
  } catch { /* Keep the local demo profile available when the API is offline. */ }
}

async function loadServerWatchlist() {
  if (!state.user || !state.profileId) return;
  try {
    const response = await fetch('/api/watchlist?profileId=' + encodeURIComponent(state.profileId));
    if (!response.ok) return;
    const result = await response.json();
    (result.items || []).forEach((item) => state.watchlist.add(String(item.id)));
    saveWatchlist();
    renderCatalog();
  } catch { /* Local watchlist remains available. */ }
}

function openProfiles() {
  renderProfiles();
  showDialog('profileDialog');
}

function renderProfiles(message) {
  const content = document.getElementById('profileContent');
  if (!state.user) {
    content.innerHTML = '<p class="eyebrow">A SPACE FOR EVERYONE</p><h2 class="modal-heading" id="profileTitle">Make it yours.</h2><p class="modal-intro">Sign in to save profiles and keep a watchlist across your devices. You can still build a local demo list right here.</p><button class="button button--gold" type="button" data-action="auth">Sign in or join</button>';
    return;
  }
  const rows = state.profiles.map((profile) => '<div class="profile-row"><span class="avatar avatar--' + themeName(profile.theme) + '">' + escapeHtml(String(profile.name).slice(0, 1).toUpperCase()) + '</span><div><strong>' + escapeHtml(profile.name) + '</strong><small>' + (profile.isKids ? 'Kids profile' : 'All stories') + '</small></div>' + (String(profile.id) === String(state.profileId) ? '<button type="button" disabled>Selected</button>' : '<button type="button" data-action="select-profile" data-profile-id="' + escapeHtml(profile.id) + '">Switch</button>') + '</div>').join('');
  content.innerHTML = '<p class="eyebrow">YOUR INDFLIXS</p><h2 class="modal-heading" id="profileTitle">Who is watching?</h2><p class="modal-intro">Signed in as ' + escapeHtml(state.user.email) + '.</p><div class="profile-list">' + rows + '</div><form id="profileForm" class="form-stack"><label class="form-field">Add a profile<input name="name" required maxlength="40" placeholder="Profile name"></label><label class="form-checkbox"><input type="checkbox" name="isKids"> This is a kids profile</label><p class="form-message">' + escapeHtml(message || '') + '</p><button class="button button--outline" type="submit">＋ Add profile</button></form><div class="profile-divider"></div><button class="form-switch" type="button" data-action="logout">Sign out</button>';
}

async function createProfile(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  try {
    const response = await fetch('/api/profiles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: data.name, isKids: data.isKids === 'on' }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Could not add profile.');
    state.profiles.push(result.item);
    state.profileId = String(result.item.id);
    localStorage.setItem('indflixs-profile', state.profileId);
    renderProfiles();
    toast('Profile added.');
  } catch (error) { renderProfiles(error.message); }
}

async function signOut() {
  try { await fetch('/api/auth/logout', { method: 'POST' }); } catch { /* The cookie will expire if the server is unavailable. */ }
  state.user = null;
  state.profiles = [];
  state.profileId = null;
  localStorage.removeItem('indflixs-profile');
  document.querySelector('.sign-in-button').hidden = false;
  document.querySelector('.studio-button').hidden = true;
  closeDialog('profileDialog');
  toast('You are signed out. Your local demo list is still here.');
}

function openPlans() {
  renderPlans();
  showDialog('plansDialog');
}

function renderPlans() {
  const cards = plans.map((plan) => '<article class="plan-card' + (plan.id === 'gold' ? ' plan-card--featured' : '') + '"><div class="plan-head"><h3>' + escapeHtml(plan.name) + '</h3><div class="plan-price">₹' + escapeHtml(plan.price) + '<small> / month</small></div></div><p>' + escapeHtml(plan.description) + '</p><div class="plan-features">' + plan.features.map((feature) => '<span>✦ ' + escapeHtml(feature) + '</span>').join('') + '</div><button class="button ' + (plan.id === 'gold' ? 'button--gold' : 'button--outline') + ' button--small" type="button" data-action="checkout" data-plan-id="' + escapeHtml(plan.id) + '">Choose ' + escapeHtml(plan.name) + '</button></article>').join('');
  document.getElementById('plansContent').innerHTML = '<p class="eyebrow">SIMPLE MEMBERSHIP</p><h2 class="modal-heading" id="plansTitle">Your stories, your way.</h2><p class="modal-intro">Sample plans for the demo storefront. Choose a tier to see the integration notice.</p><div class="plan-grid">' + cards + '</div><p class="plan-note">Sample prices only. Checkout is not connected and no payment is taken. Resolution, downloads and screens need to be confirmed with the streaming provider.</p>';
}

function openAdmin() {
  if (!state.user || state.user.role !== 'admin') { toast('Studio requires an administrator account.'); return; }
  renderAdmin();
  showDialog('adminDialog');
  loadAdminTitles();
}

function renderAdmin(message) {
  const content = document.getElementById('adminContent');
  content.innerHTML = '<p class="eyebrow">INDFLIXS CONTENT STUDIO</p><h2 class="modal-heading" id="studioTitle">Manage the catalogue.</h2><p class="modal-intro">Create, edit or unpublish titles. A licensed HTTPS playback URL is optional; no upload or media hosting is included.</p><div class="studio-layout"><section><h3 class="row-heading">Catalogue <small id="adminStatus">Loading…</small></h3><div class="studio-list" id="studioList"></div></section><form id="titleForm" class="form-stack"><input type="hidden" name="id"><label class="form-field">Title<input name="title" required maxlength="180"></label><div class="studio-form-row"><label class="form-field">Type<select name="kind"><option value="movie">Movie</option><option value="series">Web Series</option><option value="live">Live Show</option></select></label><label class="form-field">Category<input name="category" value="Featured" maxlength="60"></label></div><label class="form-field">Description<textarea name="description" required minlength="12" maxlength="4000"></textarea></label><div class="studio-form-row"><label class="form-field">Year<input name="year" type="number" min="1888" max="2100" value="2025" required></label><label class="form-field">Runtime (min)<input name="runtime" type="number" min="0" max="600" value="100"></label></div><label class="form-field">Tags, comma separated<input name="tags" placeholder="Drama, Romance, Award"></label><div class="studio-form-row"><label class="form-field">Poster theme<select name="theme"><option>amber</option><option>rose</option><option>violet</option><option>teal</option><option>crimson</option><option>blue</option><option>jade</option><option>indigo</option></select></label><label class="form-field">Age rating<input name="rating" value="U/A 13+" maxlength="24"></label></div><div class="studio-form-row"><label class="form-field">Badge<input name="badge" maxlength="40" placeholder="NEW SEASON"></label><span></span></div><label class="form-field">HTTPS playback URL<input name="playbackUrl" type="url" placeholder="https://…"><small class="form-hint">Leave blank to show the integration-ready player screen.</small></label><label class="form-checkbox"><input name="published" type="checkbox" checked> Published in the catalogue</label><p class="form-message" id="studioMessage">' + escapeHtml(message || '') + '</p><div class="hero-actions"><button class="button button--gold" type="submit">Save title</button><button class="button button--quiet" type="button" data-action="reset-title-form">Clear</button></div></form></div>';
}

async function loadAdminTitles() {
  const status = document.getElementById('adminStatus');
  if (!status) return;
  try {
    const response = await fetch('/api/admin/titles');
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Could not load titles.');
    state.adminTitles = data.items || [];
    renderAdminList();
  } catch (error) {
    status.textContent = error.message;
    document.getElementById('studioList').innerHTML = '<p class="form-hint">The Studio needs a working MySQL database and an administrator account.</p>';
  }
}

function renderAdminList() {
  const list = document.getElementById('studioList');
  const status = document.getElementById('adminStatus');
  if (!list || !status) return;
  status.textContent = state.adminTitles.length + ' titles';
  list.innerHTML = state.adminTitles.map((item) => '<div class="studio-list-item"><strong>' + escapeHtml(item.title) + '</strong><small>' + (item.published ? 'Published' : 'Draft') + '</small><button type="button" data-action="edit-title" data-title-id="' + escapeHtml(item.id) + '">Edit</button><button type="button" data-action="delete-title" data-title-id="' + escapeHtml(item.id) + '">Delete</button></div>').join('') || '<p class="form-hint">No titles yet. Add your first title with the form.</p>';
}

function editTitle(id) {
  const item = state.adminTitles.find((title) => String(title.id) === String(id));
  const form = document.getElementById('titleForm');
  if (!item || !form) return;
  form.elements.id.value = item.id;
  form.elements.title.value = item.title;
  form.elements.kind.value = item.kind;
  form.elements.category.value = item.category || 'Featured';
  form.elements.description.value = item.description;
  form.elements.year.value = item.year;
  form.elements.runtime.value = item.runtime;
  form.elements.tags.value = (item.tags || []).join(', ');
  form.elements.theme.value = themeName(item.theme);
  form.elements.rating.value = item.rating || 'U/A 13+';
  form.elements.badge.value = item.badge || '';
  form.elements.playbackUrl.value = item.playbackUrl || '';
  form.elements.published.checked = item.published;
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function resetTitleForm() {
  const form = document.getElementById('titleForm');
  if (!form) return;
  form.reset();
  form.elements.id.value = '';
  form.elements.year.value = 2025;
  form.elements.runtime.value = 100;
  form.elements.category.value = 'Featured';
  form.elements.theme.value = 'amber';
  form.elements.published.checked = true;
}

async function saveTitle(form) {
  const values = Object.fromEntries(new FormData(form).entries());
  const id = values.id;
  const payload = { ...values, year: Number(values.year), runtime: Number(values.runtime), tags: values.tags, published: values.published === 'on' };
  const message = document.getElementById('studioMessage');
  try {
    const response = await fetch('/api/admin/titles' + (id ? '/' + encodeURIComponent(id) : ''), {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Could not save this title.');
    if (message) message.textContent = result.message || 'Title saved.';
    resetTitleForm();
    await loadAdminTitles();
    await loadCatalog();
    toast(id ? 'Title updated.' : 'Title added.');
  } catch (error) {
    if (message) message.textContent = error.message;
  }
}

async function deleteTitle(id) {
  const item = state.adminTitles.find((title) => String(title.id) === String(id));
  if (!item || !window.confirm('Remove “' + item.title + '” from the catalogue?')) return;
  try {
    const response = await fetch('/api/admin/titles/' + encodeURIComponent(id), { method: 'DELETE' });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Could not remove title.');
    await loadAdminTitles();
    await loadCatalog();
    toast('Title removed.');
  } catch (error) { toast(error.message); }
}

async function loadCatalog() {
  try {
    const response = await fetch('/api/catalog?limit=100');
    if (!response.ok) return;
    const result = await response.json();
    if (Array.isArray(result.items) && result.items.length) {
      state.titles = result.items;
      state.titles.forEach((item) => {
        item.new = item.badge === 'NEW SEASON' || item.badge === 'JUST ADDED' || item.badge === 'COMING SOON';
        item.trending = item.badge === 'TRENDING' || item.badge === 'TOP 10' || item.kind === 'live';
        item.award = hasTag(item, 'Award') || item.badge === 'AWARD WINNER';
      });
      renderCatalog();
    }
  } catch { /* The frontend demo catalogue is available when MySQL is not configured. */ }
}

function closeMenu() {
  const menu = document.querySelector('.main-nav');
  const toggle = document.querySelector('.menu-toggle');
  menu.classList.remove('is-open');
  toggle.setAttribute('aria-expanded', 'false');
}

document.addEventListener('click', (event) => {
  const viewButton = event.target.closest('[data-view]');
  if (viewButton) {
    event.preventDefault();
    setView(viewButton.dataset.view, viewButton.dataset.view !== 'home');
    return;
  }

  const filterButton = event.target.closest('[data-filter]');
  if (filterButton) {
    state.filter = filterButton.dataset.filter;
    renderCatalog();
    return;
  }

  const actionButton = event.target.closest('[data-action]');
  if (actionButton) {
    const action = actionButton.dataset.action;
    const id = actionButton.dataset.titleId;
    if (action === 'close-dialog') actionButton.closest('dialog').close();
    else if (action === 'play') openPlayer(id);
    else if (action === 'watchlist') toggleWatchlist(id);
    else if (action === 'hero-play') openPlayer(document.querySelector('.hero').dataset.titleSlug || 'the-quiet-crown');
    else if (action === 'hero-details') openDetail(document.querySelector('.hero').dataset.titleSlug || 'the-quiet-crown');
    else if (action === 'auth') openAuth('login');
    else if (action === 'profiles') openProfiles();
    else if (action === 'auth-toggle') { state.authMode = state.authMode === 'login' ? 'register' : 'login'; renderAuth(); }
    else if (action === 'logout') signOut();
    else if (action === 'select-profile') {
      state.profileId = actionButton.dataset.profileId;
      localStorage.setItem('indflixs-profile', state.profileId);
      loadServerWatchlist();
      renderProfiles();
      toast('Profile switched.');
    }
    else if (action === 'menu') {
      const menu = document.querySelector('.main-nav');
      const opened = menu.classList.toggle('is-open');
      actionButton.setAttribute('aria-expanded', String(opened));
    }
    else if (action === 'grid-view' || action === 'list-view') {
      state.listView = action === 'list-view';
      document.querySelectorAll('.view-toggle button').forEach((button) => button.classList.toggle('is-selected', button.dataset.action === action));
      renderCatalog();
    }
    else if (action === 'checkout') {
      closeDialog('plansDialog');
      if (!state.user) { toast('Sample plan selected. Sign in and connect a payment provider to continue.'); return; }
      fetch('/api/subscriptions/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planId: actionButton.dataset.planId }) })
        .then((response) => response.json()).then((result) => toast(result.error || 'Checkout is not connected. No payment was taken.'))
        .catch(() => toast('Checkout is not connected. No payment was taken.'));
    }
    else if (action === 'admin') openAdmin();
    else if (action === 'reset-title-form') resetTitleForm();
    else if (action === 'edit-title') editTitle(id);
    else if (action === 'delete-title') deleteTitle(id);
    else if (action === 'about' || action === 'help' || action === 'terms' || action === 'privacy') { event.preventDefault(); toast('This demo page is ready for your final policy and support links.'); }
    return;
  }

  const card = event.target.closest('.title-card');
  if (card && !event.target.closest('button')) openDetail(card.dataset.titleId);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu();
  if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    const search = document.getElementById('searchInput');
    search.closest('.search-box').classList.add('is-open');
    search.focus();
  }
  if (event.key === 'Enter' && event.target.classList.contains('title-card')) openDetail(event.target.dataset.titleId);
});

document.getElementById('searchInput').addEventListener('focus', (event) => event.target.closest('.search-box').classList.add('is-open'));
document.getElementById('searchInput').addEventListener('blur', (event) => {
  if (!event.target.value && window.innerWidth <= 680) event.target.closest('.search-box').classList.remove('is-open');
});
document.getElementById('searchInput').addEventListener('input', (event) => {
  state.query = event.target.value.trim();
  if (state.query) {
    state.view = 'home';
    document.querySelectorAll('.nav-link').forEach((button) => button.classList.remove('is-active'));
    document.querySelector('.hero').hidden = true;
    document.querySelector('.welcome-strip').hidden = true;
    document.querySelector('.membership-band').hidden = true;
  } else {
    document.querySelector('.hero').hidden = false;
    document.querySelector('.welcome-strip').hidden = false;
    document.querySelector('.membership-band').hidden = false;
    document.querySelector('.nav-link[data-view="home"]').classList.add('is-active');
  }
  renderCatalog();
});

document.addEventListener('submit', (event) => {
  if (event.target.id === 'authForm') { event.preventDefault(); submitAuth(event.target); }
  else if (event.target.id === 'profileForm') { event.preventDefault(); createProfile(event.target); }
  else if (event.target.id === 'titleForm') { event.preventDefault(); saveTitle(event.target); }
});

async function initializeUser() {
  try {
    const response = await fetch('/api/auth/me');
    if (!response.ok) return;
    const result = await response.json();
    if (!result.user) return;
    state.user = result.user;
    document.querySelector('.sign-in-button').hidden = true;
    document.querySelector('.studio-button').hidden = state.user.role !== 'admin';
    await loadProfiles();
  } catch { /* Continue in local demo mode. */ }
}

renderCatalog();
loadCatalog();
initializeUser();
