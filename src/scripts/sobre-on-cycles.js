const transition = document.querySelector('[data-story-transition]');
const hero = document.querySelector('[data-story-hero]');
const heroSection = document.querySelector('.oc-story-hero');
const heroVideo = document.querySelector('[data-story-hero-video]');
const filmVideo = document.querySelector('[data-story-film-video]');
const filmContent = document.querySelector('[data-story-film-content]');
const cards = [...document.querySelectorAll('[data-story-card]')];

if (transition && hero && heroSection && heroVideo && filmVideo && filmContent && cards.length === 4) {
  const desktopPointer = window.matchMedia(
    '(min-width: 1025px) and (hover: hover) and (pointer: fine)',
  );
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let hovering = false;
  let progress = 0;
  let frame = 0;

  const play = (video) => {
    if (document.hidden || reducedMotion.matches || !video.paused) return;
    const attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
  };

  const updateHero = () => {
    if (reducedMotion.matches || progress >= 0.28 || document.hidden) {
      heroVideo.pause();
    } else if (desktopPointer.matches) {
      if (hovering) play(heroVideo);
      else heroVideo.pause();
    } else {
      play(heroVideo);
    }
  };

  const smoothstep = (from, to, value) => {
    const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  const updateTransition = () => {
    frame = 0;
    if (reducedMotion.matches) {
      heroSection.inert = false;
      filmContent.inert = false;
      cards.forEach((card) => { card.inert = false; });
      transition.style.removeProperty('--story-veil');
      transition.style.removeProperty('--story-film-visible');
      transition.style.removeProperty('--story-film-shade');
      transition.style.removeProperty('--story-copy-opacity');
      transition.style.removeProperty('--story-copy-y');
      heroVideo.pause();
      filmVideo.pause();
      return;
    }

    const bounds = transition.getBoundingClientRect();
    const scrollInScene = Math.max(0, -bounds.top / window.innerHeight);
    // La primera fundición conserva su recorrido; el tramo añadido revela el contenido.
    progress = Math.max(0, Math.min(1, scrollInScene / 1.5));

    // El fondo de la bajada empieza a revelarse cuando el HERO ya está oscuro,
    // antes de que el velo llegue a negro. Sin fotograma negro intermedio.
    const darkness = 0.72 * smoothstep(0.05, 0.22, progress)
      * (1 - smoothstep(0.22, 0.62, progress));
    const filmReveal = smoothstep(0.18, 0.55, progress);

    transition.style.setProperty('--story-veil', darkness.toFixed(3));
    transition.style.setProperty('--story-film-visible', filmReveal.toFixed(3));
    heroSection.inert = filmReveal > 0.5;

    const copyVisibility = smoothstep(1.12, 1.7, scrollInScene);
    // La primera card entra con el vídeo todavía visible. Durante su avance,
    // el texto sube como si la card lo empujara y desaparece al final.
    const firstCardStart = 1.88;
    const cardDuration = 1.05;
    const cardInterval = 0.78;
    const copyTravel = smoothstep(1.85, 2.95, scrollInScene);
    const copyExit = 1 - smoothstep(2.46, 2.92, scrollInScene);
    // La escena de la bajada entra ya oscurecida, cerca de la luminosidad
    // del mosaico. Después conserva ese tono hasta que aparezca el texto.
    const shade = 0.52 + 0.16 * smoothstep(1, 1.58, scrollInScene)
      + 0.32 * smoothstep(1.87, 3.07, scrollInScene);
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

    updateHero();
    if (filmReveal > 0.02 && scrollInScene < 3.07 && bounds.bottom > 0 && bounds.top < window.innerHeight) {
      play(filmVideo);
    } else {
      filmVideo.pause();
    }
  };

  const scheduleTransition = () => {
    if (!frame) frame = requestAnimationFrame(updateTransition);
  };

  hero.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') {
      hovering = true;
      updateHero();
    }
  });
  hero.addEventListener('pointerleave', () => {
    hovering = false;
    updateHero();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      heroVideo.pause();
      filmVideo.pause();
    } else {
      scheduleTransition();
    }
  });
  window.addEventListener('scroll', scheduleTransition, { passive: true });
  window.addEventListener('resize', scheduleTransition, { passive: true });
  desktopPointer.addEventListener('change', updateHero);
  reducedMotion.addEventListener('change', scheduleTransition);
  heroVideo.addEventListener('canplay', updateHero, { once: true });

  updateTransition();
}
