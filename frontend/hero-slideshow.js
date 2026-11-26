'use strict';

(() => {
  const hero = document.querySelector('.hero');
  if (!hero) return;

  const slides = [
    {
      slug: 'the-quiet-crown',
      title: 'The Quiet Crown',
      headline: 'The Quiet',
      accent: 'Crown.',
      badge: 'PALACE DRAMA',
      description: 'A reluctant heir. A palace of secrets. A family that will do anything to keep its crown. Enter a world where silence holds the greatest power.',
      rating: 'U/A 16+', year: '2025', format: 'Drama series', languages: 'Hindi · English',
      caption: 'Power, family and the price of silence.'
    },
    {
      slug: 'monsoon-letter',
      title: 'Monsoon Letter',
      headline: 'Monsoon',
      accent: 'Letter.',
      badge: 'A LOVE STORY',
      description: 'Some stories wait for the rain. A misplaced letter leads a photographer back to the hill town she left behind—and a love she never forgot.',
      rating: 'U/A 13+', year: '2025', format: 'Romance film', languages: 'Hindi · English',
      caption: 'One letter. A thousand unspoken words.'
    },
    {
      slug: 'midnight-marine-drive',
      title: 'Midnight at Marine Drive',
      headline: 'Midnight at',
      accent: 'Marine Drive.',
      badge: 'CITY MYSTERY',
      description: 'One night. Three strangers. A city that remembers more than it lets on. Follow the lights into a mystery hiding in plain sight.',
      rating: 'U/A 16+', year: '2025', format: 'Mystery series', languages: 'Hindi · English',
      caption: 'Every city has a story after dark.'
    }
  ];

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
    [slide.rating, slide.year, slide.format, slide.languages].forEach((value, index) => {
      meta.children[index].textContent = value;
    });
    const separator = document.createElement('span');
    separator.textContent = '·';
    document.getElementById('heroCaption').replaceChildren(slide.title.toUpperCase() + ' ', separator, ' ' + slide.caption);
    document.getElementById('heroCounter').textContent = String(current + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
    hero.querySelector('[data-action="hero-play"]').setAttribute('aria-label', 'Play ' + slide.title);
    hero.querySelector('[data-action="hero-details"]').setAttribute('aria-label', 'More about ' + slide.title);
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
