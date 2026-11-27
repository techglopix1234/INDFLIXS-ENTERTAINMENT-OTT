'use strict';

(() => {
  const hero = document.querySelector('.hero');
  if (!hero) return;

  const slides = ['the-quiet-crown', 'monsoon-letter', 'midnight-marine-drive'].map((slug) => {
    const item = window.IndflixsCatalogue.previews.find((preview) => preview.slug === slug);
    return {
      ...item,
      headline: 'INDFLIXS', accent: 'Upcoming', badge: item.category.toUpperCase(),
      format: item.kind === 'series' ? 'Web Series' : 'Movie',
      languages: item.languages.join(' · '),
      caption: 'Release date to be announced.'
    };
  });
  const images = Array.from(hero.querySelectorAll('.hero-slide'));
  const dots = Array.from(hero.querySelectorAll('[data-slide-index]'));
  const pauseButton = hero.querySelector('[data-slide-action="pause"]');
  const status = document.getElementById('heroSlideStatus');
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let paused = motionPreference.matches;
  let hovering = false;
  let focused = false;
  let timer = null;
  let touchStart = null;

  function canRotate() {
    return !paused && !hovering && !focused && !document.hidden && !hero.hidden && !document.querySelector('dialog[open]');
  }

  function schedule() {
    window.clearTimeout(timer);
    timer = null;
    if (canRotate()) {
      timer = window.setTimeout(() => {
        if (canRotate()) showSlide(current + 1);
        else schedule();
      }, 6500);
    }
  }

  function showSlide(index, announce) {
    current = (index + slides.length) % slides.length;
    const slide = slides[current];
    hero.dataset.titleSlug = slide.slug;
    images.forEach((image, imageIndex) => image.classList.toggle('is-active', imageIndex === current));
    dots.forEach((dot, dotIndex) => {
      const selected = dotIndex === current;
      dot.classList.toggle('is-active', selected);
      if (selected) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });

    const title = document.getElementById('heroTitle');
    const accent = document.createElement('em');
    accent.textContent = slide.accent;
    title.replaceChildren(document.createTextNode(slide.headline), document.createElement('br'), accent);
    document.getElementById('heroBadge').textContent = slide.badge;
    hero.querySelector('.hero-description').textContent = slide.description;
    const meta = hero.querySelector('.hero-meta');
    ["Coming soon", slide.category, slide.format, slide.languages].forEach((value, index) => {
      meta.children[index].textContent = value;
    });
    document.getElementById('heroCaption').textContent = slide.caption;
    document.getElementById('heroCounter').textContent = String(current + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
    hero.querySelector('[data-action="hero-save"]').setAttribute('aria-label', 'Save upcoming ' + slide.category.toLowerCase() + ' to My List');
    hero.querySelector('[data-action="hero-details"]').setAttribute('aria-label', 'View INDFLIXS Upcoming ' + slide.category.toLowerCase() + ' details');
    if (announce) status.textContent = 'Featured story ' + (current + 1) + ' of ' + slides.length + ': ' + slide.title;
    schedule();
  }

  function updatePauseButton() {
    pauseButton.textContent = paused ? '▶' : 'Ⅱ';
    pauseButton.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
    pauseButton.setAttribute('aria-pressed', String(paused));
    schedule();
  }

  hero.addEventListener('click', (event) => {
    const dot = event.target.closest('[data-slide-index]');
    if (dot) { showSlide(Number(dot.dataset.slideIndex), true); return; }
    const button = event.target.closest('[data-slide-action]');
    if (!button) return;
    if (button.dataset.slideAction === 'previous') showSlide(current - 1, true);
    else if (button.dataset.slideAction === 'next') showSlide(current + 1, true);
    else if (button.dataset.slideAction === 'pause') { paused = !paused; updatePauseButton(); }
  });

  hero.addEventListener('keydown', (event) => {
    if (!event.target.closest('.hero-controls')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showSlide(current + (event.key === 'ArrowLeft' ? -1 : 1), true);
      dots[current].focus();
    }
  });
  hero.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovering = true;
    schedule();
  });
  hero.addEventListener('pointerleave', () => { hovering = false; schedule(); });
  hero.addEventListener('focusin', () => { focused = true; schedule(); });
  hero.addEventListener('focusout', () => {
    // Wait for the browser to update focus before deciding whether to resume.
    window.setTimeout(() => { focused = hero.contains(document.activeElement); schedule(); }, 0);
  });
  hero.addEventListener('touchstart', (event) => {
    const touch = event.touches[0];
    touchStart = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  hero.addEventListener('touchend', (event) => {
    const touch = event.changedTouches[0];
    if (touchStart && touch && !event.target.closest('button, a')) {
      const dx = touch.clientX - touchStart.x;
      const dy = touch.clientY - touchStart.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) showSlide(current + (dx > 0 ? -1 : 1), true);
    }
    touchStart = null;
  }, { passive: true });
  document.addEventListener('visibilitychange', schedule);
  motionPreference.addEventListener('change', () => { paused = motionPreference.matches; updatePauseButton(); });
  const observer = new MutationObserver(schedule);
  observer.observe(hero, { attributes: true, attributeFilter: ['hidden'] });
  document.querySelectorAll('dialog').forEach((dialog) => observer.observe(dialog, { attributes: true, attributeFilter: ['open'] }));

  showSlide(0);
  updatePauseButton();
})();
