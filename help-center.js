// Help content lives here so categories and articles can grow independently of the UI.
const INDFLIXS_HELP = [
  { id: 'account', name: 'Login & Account', icon: 'user', description: 'Sign in, OTP and account details', keywords: 'authentication access mobile phone', articles: [
    ['How do I log in to INDFLIXS?', 'Select Login and enter your details. Request an OTP on your registered mobile number, then enter the code on the verification screen.', 'sign in signin login'],
    ['What if I do not receive my OTP?', 'Check that the mobile number is correct and that your phone can receive messages. Wait for the resend timer to finish, then select Resend OTP. Contact Customer Care if the code still does not arrive.', 'sms code verification missing'],
    ['How can I resend my OTP?', 'On the verification screen, wait for the countdown to finish and select Resend OTP. Use Change Phone Number if the number is incorrect.', 'sms code retry'],
    ['Why is my OTP not working?', 'Enter the most recent code and check each digit. If it has expired, wait for the resend option and request a new code.', 'invalid expired verification error'],
    ['How do I update my account details?', 'Open Dashboard and use the profile editor to update the details available there. Contact Customer Care for help with a registered mobile number change.', 'email name edit phone'],
    ['How do I log out?', 'Open Dashboard, go to Settings and select Log Out. You can log in again when you are ready.', 'sign out logout']
  ]},
  { id: 'plans', name: 'Plans & Subscription', icon: 'crown', description: 'Plans, benefits and access', keywords: 'membership premium free upgrade', articles: [
    ['What plans are available?', 'Open Buy Plan to compare the current plans, durations, prices and included features. The plan page is the best place to check the latest options.', 'pricing price monthly yearly mobile family'],
    ['How do I subscribe to a plan?', 'Log in, select Buy Plan, choose a plan and duration, then follow the payment options shown.', 'purchase membership buy'],
    ['How can I upgrade my plan?', 'Open Buy Plan and compare the available tiers. Select the plan you want and follow the payment steps shown.', 'change switch premium'],
    ['How do I check my current plan?', 'Open Dashboard to see your current plan. Contact Customer Care if you need help confirming its expiry date.', 'expiry expiration status active'],
    ['Why is my paid plan not showing?', 'Check your payment status and the account you are signed into. If payment succeeded and the plan is still missing, contact Customer Care with the transaction reference and date.', 'inactive activation paid missing'],
    ['How can I cancel my subscription?', 'Contact Customer Care with your account details and plan name for help with cancellation and the terms that apply to your plan.', 'stop renew unsubscribe']
  ]},
  { id: 'billing', name: 'Payments & Billing', icon: 'card', description: 'Payment issues, charges and refunds', keywords: 'money transaction invoice receipt refund upi', articles: [
    ['What should I do if my payment fails?', 'Check the status in your payment app or bank before retrying. If no payment was taken, return to Buy Plan and choose an available payment option.', 'declined failed upi card'],
    ['Money was deducted but my plan is inactive. What now?', 'Check the payment status and your Dashboard. Contact Customer Care with the transaction reference, amount and date. Never share your OTP, UPI PIN or full card number.', 'charged successful payment subscription'],
    ['What if I was charged twice?', 'Check whether both transactions are completed or one is pending. Contact Customer Care with the transaction references and dates so the charges can be reviewed.', 'duplicate double charge'],
    ['How can I request a refund?', 'Contact Customer Care with your plan name, payment date and transaction reference. Refund eligibility depends on the applicable plan and payment terms.', 'return money cancellation'],
    ['How can I get payment help or a receipt?', 'Contact Customer Care with the transaction reference and date. Do not send card numbers, passwords or OTPs.', 'invoice billing history receipt'],
    ['Which payment methods can I use?', 'Select a plan on the Buy Plan page to see the payment options currently available to you.', 'upi card payment method']
  ]},
  { id: 'playback', name: 'Streaming & Playback', icon: 'play', description: 'Video errors, buffering and controls', keywords: 'watch stream quality sound audio video player', articles: [
    ['Why is my video not playing?', 'Check your internet connection, refresh the page and try the title again. If it still fails, try a current browser and note any error message for Customer Care.', 'error black screen watch'],
    ['What can I do about buffering?', 'Check your connection and pause other large downloads or streams. If the player offers quality options, try a lower quality.', 'loading slow lag internet'],
    ['How do I change video quality?', 'Open the player settings during playback. If quality choices are available for the title, select the one that suits your connection.', 'resolution hd speed'],
    ['Why is there no sound?', 'Check the player volume, device volume and browser tab mute setting. Confirm the correct audio output is selected on your device.', 'audio mute volume'],
    ['How do I use full screen?', 'Select the full-screen control in the player. Press Escape to leave full screen on a desktop browser.', 'fullscreen expand screen'],
    ['What should I do when playback shows an error?', 'Note the error message, refresh the page and retry. If it continues, contact Customer Care with the title, device and error message.', 'error code technical']
  ]},
  { id: 'devices', name: 'Devices & Access', icon: 'device', description: 'Browsers, devices and connections', keywords: 'tv mobile desktop tablet compatibility', articles: [
    ['Which browser should I use?', 'Use an up-to-date browser with JavaScript enabled. If a page does not work as expected, try another current browser.', 'chrome edge safari firefox'],
    ['Why does the site not load on my device?', 'Check your connection, reload the page and make sure your browser is updated. If the problem persists, note your device and browser when contacting Customer Care.', 'mobile phone desktop error'],
    ['How many devices can I use?', 'Device access depends on your plan. Check the features shown on the Buy Plan page or contact Customer Care about your current plan.', 'limit simultaneous screens family'],
    ['How do I troubleshoot a slow connection?', 'Check whether other websites load normally. If possible, move closer to your Wi-Fi router or try a stable connection, then retry playback.', 'network wifi internet speed']
  ]},
  { id: 'discovery', name: 'Movies & Discovery', icon: 'film', description: 'Find titles and manage My List', keywords: 'catalogue catalog search movies series watchlist', articles: [
    ['How do I find a movie or web series?', 'Use Search to look for a title, genre or language. Browse the available collections if you are exploring.', 'find content catalogue'],
    ['How do I add a title to My List?', 'Select the + button on a title card to save it. Open My List to view the titles saved for your profile.', 'watchlist save favourite favorites'],
    ['How do I remove a title from My List?', 'Open My List and use the saved control on the title to remove it from your list.', 'unsave delete watchlist'],
    ['Why can I not find a title?', 'Check the spelling or search by a shorter title. Availability can change as the catalogue changes.', 'missing movie unavailable'],
    ['Where can I continue watching?', 'Open Dashboard and look for Continue Watching on your active profile.', 'resume progress history']
  ]},
  { id: 'profiles', name: 'Profiles & Settings', icon: 'sliders', description: 'Profiles, preferences and parental controls', keywords: 'kids parental lock settings language', articles: [
    ['How do I create a profile?', 'Open Dashboard, select the option to add a profile, choose an avatar and enter a name. Save the profile when finished.', 'add new avatar'],
    ['How do I switch profiles?', 'Open Dashboard, select Switch Profile and choose the profile you want to use.', 'change user avatar'],
    ['How can I edit a profile?', 'Open the profile editor from Dashboard, choose the profile to edit and save your changes.', 'name avatar update'],
    ['How do I enable Parental Lock?', 'Open Dashboard, go to Settings and turn on the Parental Lock toggle. Follow any prompts shown.', 'kids child children control'],
    ['How do I change the site language?', 'Use the Language menu in the navigation bar and choose an available language.', 'translation preference']
  ]},
  { id: 'safety', name: 'Privacy & Security', icon: 'shield', description: 'Protect your account and get support', keywords: 'secure scam personal data safety', articles: [
    ['What information should I keep private?', 'Never share your OTP, password, UPI PIN or full card details. Customer Care can help using a transaction reference and basic issue details.', 'security fraud sensitive'],
    ['What if I notice unfamiliar account activity?', 'Log out of the account on the device you are using and contact Customer Care with a description of the activity. Avoid sharing verification codes.', 'hacked suspicious unauthorized'],
    ['How do I contact Customer Care?', 'Use the Call Customer Care option in the Help Center. Have a short description of the issue ready, and include a transaction reference or error message if relevant.', 'support contact phone help']
  ]}
];

const helpIconPaths = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  crown: '<path d="m3 7 5 5 4-8 4 8 5-5-2 12H5z"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/>',
  play: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8 6 4-6 4z"/>',
  device: '<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M7 20h7M10 16v4"/><rect x="16" y="10" width="5" height="11" rx="1"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  sliders: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="17" r="2" fill="currentColor"/>',
  shield: '<path d="m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="m8 12 3 3 5-6"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>'
};

function helpIcon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = helpIconPaths[name] || '';
  return svg;
}

function helpElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

const helpArticles = INDFLIXS_HELP.flatMap(category => category.articles.map((entry, index) => ({
  id: category.id + '-' + index, category, title: entry[0], answer: entry[1], keywords: entry[2]
})));
const helpPopularIds = ['account-1', 'plans-0', 'billing-1', 'playback-1'];
const helpStopWords = new Set('how do does i my me the a an to can what if is are in on it for but or and why should of with not be'.split(' '));
const helpAliases = { signin: 'login', signout: 'logout', password: 'account', pin: 'otp', sms: 'otp', charged: 'charge', money: 'payment', paid: 'payment', pay: 'payment', buffering: 'buffer', buffered: 'buffer', frozen: 'buffer', watchlist: 'list', cancel: 'cancellation', refunding: 'refund', subscribed: 'subscription', subscribe: 'subscription', videos: 'video', movies: 'movie', devices: 'device', payments: 'payment', plans: 'plan' };

let helpCenterGoBack = () => false;

function relatedHelpArticles(article) {
  const words = new Set(helpWords(article.title + ' ' + article.keywords));
  return helpArticles.filter(item => item.id !== article.id).map(item => {
    const titleWords = new Set(helpWords(item.title + ' ' + item.keywords));
    const overlap = [...words].filter(word => titleWords.has(word)).length;
    return { item, score: overlap * 3 + (item.category === article.category ? 4 : 0) };
  }).filter(entry => entry.score > 0).sort((a, b) => b.score - a.score)
    .slice(0, 4).map(entry => entry.item);
}

function helpWords(value) {
  return String(value).toLowerCase().replace(/\b(log|sign)\s+in\b/g, 'login')
    .replace(/\b(log|sign)\s+out\b/g, 'logout').replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().split(/\s+/).filter(word => word && !helpStopWords.has(word))
    .map(word => helpAliases[word] || word);
}

function helpSearch(query) {
  const words = [...new Set(helpWords(query))];
  if (!words.length) return [];
  return helpArticles.map(article => {
    const title = helpWords(article.title);
    const keywords = helpWords(article.keywords);
    const category = helpWords(article.category.name + ' ' + article.category.keywords);
    const body = helpWords(article.answer);
    let hits = 0, score = 0;
    for (const word of words) {
      const matches = list => list.some(token => token === word || (word.length >= 3 && token.startsWith(word)));
      const weight = matches(title) ? 5 : matches(keywords) ? 4 : matches(category) ? 2 : matches(body) ? 1 : 0;
      if (weight) hits++;
      score += weight;
    }
    if (article.title.toLowerCase().includes(query.trim().toLowerCase())) score += 5;
    return { article, score: hits ? score + (hits / words.length) * 3 : 0 };
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score).map(item => item.article);
}

function wireHelpCenter() {
  const root = document.getElementById('helpCenterSection');
  const form = document.getElementById('helpSearchForm');
  const input = document.getElementById('helpSearchInput');
  const suggestions = document.getElementById('helpSuggestions');
  const content = document.getElementById('helpContent');
  if (!root || !form || !input || !suggestions || !content) return;
  let history = [], suggested = [], active = -1;

  function hideSuggestions() {
    suggestions.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  }
  function setActive(index) {
    active = index;
    [...suggestions.children].forEach((el, i) => el.setAttribute('aria-selected', String(i === index)));
    if (index >= 0) {
      input.setAttribute('aria-activedescendant', 'help-option-' + index);
      suggestions.children[index]?.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }
  function showSuggestions() {
    suggestions.replaceChildren();
    const query = input.value.trim();
    suggested = query.length >= 2 ? helpSearch(query).slice(0, 6) : [];
    active = -1;
    if (!suggested.length) { hideSuggestions(); return; }
    suggested.forEach((article, i) => {
      const option = helpElement('li', 'help-option');
      option.id = 'help-option-' + i;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      option.append(helpElement('span', '', article.title), helpElement('small', '', article.category.name));
      option.addEventListener('pointerdown', event => event.preventDefault());
      option.addEventListener('click', () => navigate({ type: 'article', id: article.id }));
      suggestions.append(option);
    });
    suggestions.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }
  function button(text, className, action) {
    const el = helpElement('button', className, text);
    el.type = 'button';
    el.addEventListener('click', action);
    return el;
  }
  function navigate(view, remember = true) {
    if (remember) history.push(current);
    current = view;
    hideSuggestions();
    if (view.type === 'home') input.value = '';
    if (view.type === 'results') input.value = view.query;
    render();
    content.querySelector('h3')?.focus({ preventScroll: true });
    const panel = root.closest('.side-card');
    if (panel) {
      if (view.type === 'home') panel.scrollTop = 0;
      else panel.scrollTop += content.getBoundingClientRect().top - panel.getBoundingClientRect().top - 12;
    }
  }
  let current = { type: 'home' };
  helpCenterGoBack = () => {
    if (current.type === 'home') return false;
    navigate(history.pop() || { type: 'home' }, false);
    return true;
  };
  function heading(text, subtitle) {
    const el = helpElement('h3', 'help-content-title', text);
    el.tabIndex = -1;
    content.append(el);
    if (subtitle) content.append(helpElement('p', 'help-content-subtitle', subtitle));
  }
  function articleLinks(articles) {
    const list = helpElement('div', 'help-article-list');
    articles.forEach(article => {
      const link = button('', 'help-article-link', () => navigate({ type: 'article', id: article.id }));
      const label = helpElement('span', '');
      label.append(helpElement('strong', '', article.title), helpElement('small', '', article.category.name));
      link.append(label, helpElement('span', 'help-arrow', '→'));
      list.append(link);
    });
    content.append(list);
  }
  function render() {
    content.replaceChildren();
    if (current.type !== 'home') {
      content.append(button('← Back to previous view', 'help-local-back', () => helpCenterGoBack()));
    }
    if (current.type === 'home') {
      heading('Browse by topic', 'Find guidance by category.');
      const grid = helpElement('div', 'help-category-grid');
      INDFLIXS_HELP.forEach(category => {
        const card = button('', 'help-category-card', () => navigate({ type: 'category', id: category.id }));
        const icon = helpElement('span', 'help-category-icon');
        icon.append(helpIcon(category.icon));
        const label = helpElement('span', 'help-category-label');
        label.append(helpElement('strong', '', category.name), helpElement('small', '', category.description),
          helpElement('em', '', category.articles.length + ' articles'));
        card.append(icon, label, helpElement('span', 'help-arrow', '→'));
        grid.append(card);
      });
      content.append(grid);
      const popular = helpElement('h3', 'help-content-title help-subheading', 'Popular questions');
      content.append(popular);
      articleLinks(helpPopularIds.map(id => helpArticles.find(article => article.id === id)).filter(Boolean));
    } else if (current.type === 'category') {
      const category = INDFLIXS_HELP.find(item => item.id === current.id);
      if (!category) return;
      heading(category.name, category.description);
      articleLinks(helpArticles.filter(article => article.category === category));
    } else if (current.type === 'results') {
      const results = helpSearch(current.query);
      heading('Search results', results.length + ' articles for “' + current.query + '”');
      if (results.length) articleLinks(results);
      else {
        content.append(helpElement('p', 'help-empty', 'No matching articles. Try a shorter phrase such as “OTP”, “payment” or “buffering”, or contact Customer Care.'));
        articleLinks(helpPopularIds.map(id => helpArticles.find(article => article.id === id)).filter(Boolean));
      }
    } else if (current.type === 'article') {
      const article = helpArticles.find(item => item.id === current.id);
      if (!article) return;
      const crumb = button(article.category.name, 'help-breadcrumb', () => navigate({ type: 'category', id: article.category.id }));
      content.append(crumb);
      heading(article.title);
      const body = helpElement('article', 'help-article-body');
      body.append(helpElement('p', '', article.answer));
      const feedback = helpElement('div', 'help-feedback');
      feedback.append(helpElement('strong', '', 'Was this helpful?'));
      const respond = helpful => {
        feedback.replaceChildren(helpElement('span', '', helpful ? 'Thanks for your feedback.' : 'For more help, contact Customer Care below.'));
      };
      feedback.append(button('Yes', 'help-small-button', () => respond(true)), button('No', 'help-small-button', () => respond(false)));
      body.append(feedback);
      content.append(body);
      content.append(helpElement('h3', 'help-content-title help-subheading', 'Related articles'));
      articleLinks(relatedHelpArticles(article));
    }
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const query = input.value.trim();
    if (query) navigate({ type: 'results', query });
    else navigate({ type: 'home' });
  });
  input.addEventListener('input', showSuggestions);
  input.addEventListener('focus', showSuggestions);
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') { hideSuggestions(); return; }
    if (suggestions.hidden) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((active + (event.key === 'ArrowDown' ? 1 : -1) + suggested.length) % suggested.length);
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      navigate({ type: 'article', id: suggested[active].id });
    }
  });
  form.addEventListener('focusout', event => {
    if (!form.contains(event.relatedTarget)) hideSuggestions();
  });
  document.addEventListener('pointerdown', event => {
    if (!form.contains(event.target)) hideSuggestions();
  });
  root.addEventListener('help-reset', () => {
    history = [];
    navigate({ type: 'home' }, false);
  });
  render();
}
