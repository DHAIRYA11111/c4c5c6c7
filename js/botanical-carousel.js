const carousel = document.querySelector('[data-botanical-carousel]');

if (carousel) {
  const viewport = carousel.querySelector('[data-botanical-viewport]');
  const controls = carousel.querySelector('[data-botanical-controls]');
  const pauseButton = controls.querySelector('[data-botanical-pause]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const tiles = Array.from(viewport.children);
  const restTime = 1000;
  let timer;
  let paused = false;
  let hovered = false;
  let pointerId = null;
  let inView = !('IntersectionObserver' in window);

  function move(direction) {
    const stride = (tiles[1]?.offsetLeft ?? tiles[0].offsetLeft) - tiles[0].offsetLeft;
    const end = viewport.scrollWidth - viewport.clientWidth;
    if (stride <= 0 || end <= 0) return;
    const left = viewport.scrollLeft;

    if (direction > 0 && left >= end - 2) {
      viewport.scrollTo({left: 0, behavior: 'instant'});
    } else if (direction < 0 && left <= 2) {
      viewport.scrollTo({left: end, behavior: 'instant'});
    } else {
      const position = left / stride;
      const next = direction > 0 ? Math.floor(position + 0.025) + 1 : Math.ceil(position - 0.025) - 1;
      viewport.scrollTo({
        left: Math.max(0, Math.min(end, next * stride)),
        behavior: reducedMotion.matches ? 'instant' : 'smooth'
      });
    }
  }

  function schedule() {
    clearTimeout(timer);
    if (paused || hovered || pointerId !== null || !inView || document.hidden ||
        reducedMotion.matches || carousel.contains(document.activeElement)) return;
    timer = setTimeout(() => {
      move(1);
      schedule();
    }, restTime);
  }

  function syncControls() {
    controls.hidden = viewport.scrollWidth <= viewport.clientWidth;
    pauseButton.hidden = reducedMotion.matches;
    pauseButton.textContent = paused ? 'Play' : 'Pause';
    pauseButton.setAttribute('aria-label', paused ? 'Play ingredient carousel' : 'Pause ingredient carousel');
    schedule();
  }

  controls.querySelector('[data-botanical-previous]').addEventListener('click', () => move(-1));
  controls.querySelector('[data-botanical-next]').addEventListener('click', () => move(1));
  pauseButton.addEventListener('click', () => {
    paused = !paused;
    syncControls();
  });
  // Reset the timer while the row is moving, so each tile rests for a full second.
  viewport.addEventListener('scroll', schedule, {passive: true});
  carousel.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    hovered = true;
    schedule();
  });
  carousel.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return;
    hovered = false;
    schedule();
  });
  viewport.addEventListener('pointerdown', event => {
    pointerId = event.pointerId;
    schedule();
  });
  for (const name of ['pointerup', 'pointercancel']) {
    window.addEventListener(name, event => {
      if (event.pointerId !== pointerId) return;
      pointerId = null;
      schedule();
    });
  }
  carousel.addEventListener('focusin', schedule);
  carousel.addEventListener('focusout', () => queueMicrotask(schedule));
  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', syncControls);
  window.addEventListener('resize', syncControls, {passive: true});

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    }, {threshold: 0.25});
    observer.observe(carousel);
  }

  syncControls();
}
