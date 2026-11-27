(function (root, factory) {
  'use strict';
  const catalogue = factory();
  if (typeof module === 'object' && module.exports) module.exports = catalogue;
  else root.IndflixsCatalogue = catalogue;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const languages = [
    { id: 'Hindi', native: 'हिन्दी' },
    { id: 'English', native: 'English' },
    { id: 'Tamil', native: 'தமிழ்' },
    { id: 'Telugu', native: 'తెలుగు' },
    { id: 'Bhojpuri', native: 'भोजपुरी' },
    { id: 'Kannada', native: 'ಕನ್ನಡ' },
    { id: 'Marathi', native: 'मराठी' }
  ];
  const slots = [
    ['the-quiet-crown', 'The Quiet Crown', 'series', 'Drama', 'amber', ['Hindi', 'Marathi'], ['Drama', 'Family']],
    ['monsoon-letter', 'Monsoon Letter', 'movie', 'Romance', 'rose', ['Hindi', 'English'], ['Romance', 'Drama']],
    ['suryagarh', 'Suryagarh', 'movie', 'Adventure', 'amber', ['Hindi', 'Tamil'], ['Adventure', 'Family']],
    ['midnight-marine-drive', 'Midnight at Marine Drive', 'series', 'Mystery', 'violet', ['Hindi', 'Telugu'], ['Mystery', 'Thriller']],
    ['little-comet-club', 'Little Comet Club', 'series', 'Kids', 'teal', ['Hindi', 'English', 'Tamil'], ['Kids', 'Family', 'Adventure']],
    ['raag-of-fire', 'Raag of Fire', 'movie', 'Music', 'crimson', ['Hindi', 'Bhojpuri'], ['Music', 'Romance']],
    ['beyond-the-blue', 'Beyond the Blue', 'movie', 'Adventure', 'blue', ['English', 'Telugu'], ['Adventure', 'Family']],
    ['the-last-dossier', 'The Last Dossier', 'series', 'Thriller', 'jade', ['Kannada', 'Tamil'], ['Thriller', 'Mystery']],
    ['rangrez', 'Rangrez', 'movie', 'Romance', 'rose', ['Bhojpuri', 'Hindi'], ['Romance', 'Comedy']],
    ['the-green-room', 'The Green Room', 'live', 'Music', 'teal', ['Hindi', 'Kannada'], ['Live', 'Music']],
    ['city-of-glass', 'City of Glass', 'series', 'Drama', 'violet', ['Marathi', 'Kannada'], ['Drama', 'Romance']],
    ['little-chef-big-dreams', 'Little Chef, Big Dreams', 'movie', 'Kids', 'amber', ['Hindi', 'Marathi', 'English'], ['Kids', 'Family', 'Comedy']],
    ['unbound', 'Unbound', 'movie', 'Drama', 'crimson', ['Tamil', 'Telugu'], ['Drama', 'Sports']],
    ['front-row', 'Front Row', 'live', 'Music', 'indigo', ['Bhojpuri', 'Marathi'], ['Live', 'Music']]
  ];
  const previews = slots.map(([slug, legacyTitle, kind, category, theme, audioLanguages, tags]) => ({
    id: ({ 'the-quiet-crown': 'quiet-crown', 'the-green-room': 'green-room', 'little-chef-big-dreams': 'little-chef' })[slug] || slug, slug, legacyTitle, title: 'INDFLIXS Upcoming', kind, category, theme,
    languages: audioLanguages, tags, badge: 'COMING SOON', releaseStatus: 'upcoming',
    description: 'Release date, cast and programme details will be announced soon.',
    year: 2026, rating: 'TBA', runtime: 0, playbackUrl: null, published: true
  }));
  const bySlug = Object.fromEntries(previews.map((item) => [item.slug, item]));
  const languageIds = languages.map((language) => language.id);

  function normaliseTitle(item) {
    const preview = Object.hasOwn(bySlug, item.slug || '') ? bySlug[item.slug] : null;
    const isPreview = preview && !item.playbackUrl && item.releaseStatus !== 'released' && (!item.title || item.title === preview.legacyTitle || item.title === 'INDFLIXS Upcoming');
    const taggedLanguages = (item.tags || []).filter((tag) => languageIds.includes(tag));
    const itemLanguages = Array.isArray(item.languages) ? item.languages.filter((language) => languageIds.includes(language)) : [];
    if (isPreview) return { ...preview, ...item, title: 'INDFLIXS Upcoming', description: preview.description, badge: 'COMING SOON', releaseStatus: 'upcoming', languages: itemLanguages.length ? itemLanguages : (taggedLanguages.length ? taggedLanguages : preview.languages), tags: (item.tags || preview.tags).filter((tag) => !languageIds.includes(tag) && tag !== 'Award' && tag !== 'Original') };
    return { ...item, languages: itemLanguages.length ? itemLanguages : taggedLanguages, tags: (item.tags || []).filter((tag) => !languageIds.includes(tag)), releaseStatus: item.releaseStatus || (item.badge === 'COMING SOON' ? 'upcoming' : 'released') };
  }
  return { languages, languageIds, previews, normaliseTitle };
});
