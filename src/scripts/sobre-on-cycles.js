const transition = document.querySelector('[data-story-transition]');
const heroSection = document.querySelector('.oc-story-hero');
const heroTitle = document.querySelector('[data-story-hero-title]');
const heroTagline = document.querySelector('[data-story-hero-tagline]');
const mosaicSection = document.querySelector('[data-story-mosaic]');
const mosaicMotion = document.querySelector('[data-story-mosaic-motion]');
const mosaicVideo = document.querySelector('[data-story-mosaic-video]');
const filmVideo = document.querySelector('[data-story-film-video]');
const filmContent = document.querySelector('[data-story-film-content]');
const cards = [...document.querySelectorAll('[data-story-card]')];

if (transition && heroSection && heroTitle && heroTagline && mosaicSection && mosaicMotion && mosaicVideo && filmVideo && filmContent && cards.length === 4) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopPointer = window.matchMedia('(min-width: 1025px) and (hover: hover) and (pointer: fine)');
  let mosaicHovering = false;
  let frame = 0;

  const play = (video) => {
    if (document.hidden || reducedMotion.matches || !video.paused) return;
    const attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
  };

  const animateHeroTitle = () => {
    if (reducedMotion.matches || window.scrollY > 20 || !heroTitle.animate) {
      heroTitle.classList.add('is-settled');
      heroTagline.classList.add('is-visible');
      return;
    }

    const words = [...heroTitle.querySelectorAll('span')];
    if (words.length !== 2) {
      heroTitle.classList.add('is-settled');
      heroTagline.classList.add('is-visible');
      return;
    }

    const [first, second] = words.map((word) => word.getBoundingClientRect());
    const gap = parseFloat(getComputedStyle(heroTitle).fontSize) * .28;
    const initialScale = Math.min(1, (window.innerWidth - 32) / (first.width + gap + second.width));
    const initialLeft = (window.innerWidth - (first.width + gap + second.width) * initialScale) / 2;
    const initialTop = (window.innerHeight - first.height * initialScale) / 2;
    const taglineText = heroTagline.textContent.trim();
    heroTagline.textContent = '';

    const animations = words.map((word, index) => {
      const rect = index === 0 ? first : second;
      const x = initialLeft + (index === 0 ? 0 : (first.width + gap) * initialScale) - rect.left;
      const y = initialTop - rect.top;
      const atCenter = `translate3d(${x}px, ${y}px, 0) scale(${initialScale})`;
      return word.animate([
        { opacity: 0, transform: `translate3d(${x}px, ${y + 16}px, 0) scale(${initialScale})`, offset: 0 },
        { opacity: 1, transform: atCenter, offset: .22 },
        { opacity: 1, transform: atCenter, offset: .45 },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)', offset: 1 },
      ], { duration: 2700, delay: 180, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' });
    });

    Promise.all(animations.map((animation) => animation.finished)).then(() => {
      heroTitle.classList.add('is-settled');
      animations.forEach((animation) => animation.cancel());
      const characters = Array.from(taglineText);
      let visible = 0;
      heroTagline.classList.add('is-visible', 'is-typing');
      const typeNext = () => {
        visible += 1;
        heroTagline.textContent = characters.slice(0, visible).join('');
        if (visible < characters.length) setTimeout(typeNext, 55);
        else heroTagline.classList.remove('is-typing');
      };
      setTimeout(typeNext, 220);
    }).catch(() => {
      heroTitle.classList.add('is-settled');
      heroTagline.textContent = taglineText;
      heroTagline.classList.add('is-visible');
    });
  };

  const smoothstep = (from, to, value) => {
    const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  const updateTransition = () => {
    frame = 0;
    if (reducedMotion.matches) {
      heroSection.inert = false;
      mosaicSection.inert = false;
      filmContent.inert = false;
      cards.forEach((card) => { card.inert = false; });
      transition.style.removeProperty('--story-veil');
      transition.style.removeProperty('--story-film-visible');
      transition.style.removeProperty('--story-mosaic-visible');
      transition.style.removeProperty('--story-mosaic-pointer');
      transition.style.removeProperty('--story-film-shade');
      transition.style.removeProperty('--story-copy-opacity');
      transition.style.removeProperty('--story-copy-y');
      mosaicVideo.pause();
      filmVideo.pause();
      return;
    }

    const bounds = transition.getBoundingClientRect();
    const scrollInScene = Math.max(0, -bounds.top / window.innerHeight);
    // HERO → mosaico → bajada. El velo alcanza su máximo mientras cambia
    // cada escena y se retira de forma continua, también al subir.
    const mosaicReveal = smoothstep(0.15, 0.75, scrollInScene);
    const filmReveal = smoothstep(1.25, 1.88, scrollInScene);
    const mosaicVisibility = mosaicReveal * (1 - filmReveal);
    const firstVeil = 0.64 * smoothstep(0.08, 0.48, scrollInScene)
      * (1 - smoothstep(0.48, 0.95, scrollInScene));
    const secondVeil = 0.72 * smoothstep(1.18, 1.48, scrollInScene)
      * (1 - smoothstep(1.48, 2.12, scrollInScene));
    const darkness = Math.max(firstVeil, secondVeil);

    transition.style.setProperty('--story-veil', darkness.toFixed(3));
    transition.style.setProperty('--story-mosaic-visible', mosaicVisibility.toFixed(3));
    transition.style.setProperty('--story-mosaic-pointer', mosaicVisibility > 0.95 ? 'auto' : 'none');
    transition.style.setProperty('--story-film-visible', filmReveal.toFixed(3));
    heroSection.inert = mosaicReveal > 0.5;
    mosaicSection.inert = mosaicVisibility < 0.95;

    const copyVisibility = smoothstep(2.16, 2.7, scrollInScene);
    // La primera card entra con el vídeo todavía visible. Durante su avance,
    // el texto sube como si la card lo empujara y desaparece al final.
    const firstCardStart = 2.88;
    const cardDuration = 1.05;
    const cardInterval = 0.78;
    const copyTravel = smoothstep(2.85, 3.95, scrollInScene);
    const copyExit = 1 - smoothstep(3.46, 3.92, scrollInScene);
    // La escena de la bajada entra ya oscurecida, cerca de la luminosidad
    // del mosaico. Después conserva ese tono hasta que aparezca el texto.
    const shade = 0.52 + 0.16 * smoothstep(2.15, 2.6, scrollInScene)
      + 0.32 * smoothstep(2.87, 4.07, scrollInScene);
    transition.style.setProperty('--story-film-shade', shade.toFixed(3));
    transition.style.setProperty('--story-copy-opacity', (copyVisibility * copyExit).toFixed(3));
    transition.style.setProperty('--story-copy-y', `${((1 - copyVisibility) * 32 - copyTravel * window.innerHeight * 0.92).toFixed(1)}px`);
    filmContent.inert = copyVisibility * copyExit < 0.95;

    // Cada card entra desde abajo. La siguiente tapa a la anterior y deja visible
    // una pequeña pestaña en su borde superior. El progreso depende solo del scroll:
    // al volver hacia arriba, todo el movimiento se reproduce en sentido inverso.
    cards.forEach((card, index) => {
      const start = firstCardStart + index * cardInterval;
      const arrival = smoothstep(start, start + cardDuration, scrollInScene);
      const following = cards.slice(index + 1).reduce((count, _next, offset) =>
        count + smoothstep(firstCardStart + (index + offset + 1) * cardInterval,
          firstCardStart + (index + offset + 1) * cardInterval + cardDuration, scrollInScene), 0);
      const y = (1 - arrival) * window.innerHeight * 1.12 - following * 19;
      card.style.setProperty('--card-y', `${y.toFixed(1)}px`);
      card.style.setProperty('--card-scale', (1 - following * 0.013).toFixed(3));
      card.style.setProperty('--card-opacity', Math.min(1, arrival * 5).toFixed(3));
      card.inert = arrival < 0.98;
    });

    const mosaicActive = mosaicVisibility > 0.1 && bounds.bottom > 0 && bounds.top < window.innerHeight;
    if (mosaicActive && (!desktopPointer.matches || mosaicHovering)) play(mosaicVideo);
    else mosaicVideo.pause();

    if (filmReveal > 0.02 && scrollInScene < 4.07 && bounds.bottom > 0 && bounds.top < window.innerHeight) {
      play(filmVideo);
    } else {
      filmVideo.pause();
    }
  };

  const scheduleTransition = () => {
    if (!frame) frame = requestAnimationFrame(updateTransition);
  };

  mosaicMotion.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') {
      mosaicHovering = true;
      scheduleTransition();
    }
  });
  mosaicMotion.addEventListener('pointerleave', () => {
    mosaicHovering = false;
    mosaicVideo.pause();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      mosaicVideo.pause();
      filmVideo.pause();
    } else {
      scheduleTransition();
    }
  });
  window.addEventListener('scroll', scheduleTransition, { passive: true });
  window.addEventListener('resize', scheduleTransition, { passive: true });
  reducedMotion.addEventListener('change', scheduleTransition);
  desktopPointer.addEventListener('change', scheduleTransition);

  updateTransition();
  (document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(animateHeroTitle));
}
