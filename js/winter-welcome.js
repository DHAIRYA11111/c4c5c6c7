import '../winter-welcome.css';

function welcome() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return;
  try {
    if (sessionStorage.getItem('winter-entry-2026')) return;
    sessionStorage.setItem('winter-entry-2026', 'shown');
  } catch { /* The decoration also works without browser storage. */ }

  const scene = document.createElement('div');
  scene.className = 'winter-entry';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = `<svg class="winter-friend" viewBox="0 0 120 144" fill="none">
    <g stroke="#683a2b" stroke-width="4" stroke-linecap="round">
      <path d="M41 100 16 81m9 7-1-12"/>
      <path class="winter-wave" d="M81 100 106 71m-9 10-1-14m7 8 10-2"/>
    </g>
    <ellipse cx="60" cy="107" rx="37" ry="32" fill="#fffaf1" stroke="#b1c8c3" stroke-width="2"/>
    <circle cx="60" cy="60" r="29" fill="#fffaf1" stroke="#b1c8c3" stroke-width="2"/>
    <path d="M33 44Q39 7 72 16Q88 18 93 36Z" fill="#a0102c"/>
    <circle cx="80" cy="14" r="10" fill="#fffaf1"/>
    <path d="M30 45Q54 34 93 37" stroke="#194836" stroke-width="13" stroke-linecap="round"/>
    <g fill="#193a31"><circle cx="49" cy="56" r="3"/><circle cx="70" cy="55" r="3"/><circle cx="60" cy="103" r="3"/><circle cx="60" cy="118" r="3"/></g>
    <path d="M56 59 83 63 56 66Z" fill="#ec8136"/>
    <path d="M49 69Q57 77 68 69" stroke="#543932" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M37 81Q59 90 83 80M72 87l8 24" stroke="#a41330" stroke-width="12" stroke-linecap="round"/>
    <path d="M78 99l-10 4m12 1-10 4" stroke="#ffd18c" stroke-width="2"/>
  </svg><div class="winter-ribbon"></div>`;
  for (let i = 0; i < 42; i++) {
    const flake = document.createElement('i');
    flake.style.left = Math.random() * 100 + '%';
    flake.style.width = (2 + Math.random() * 5) + 'px';
    flake.style.animationDelay = (-Math.random() * 3.5) + 's';
    scene.append(flake);
  }
  document.body.append(scene);
  const clear = () => { scene.remove(); reduced.removeEventListener('change', clear); };
  reduced.addEventListener('change', clear);
  setTimeout(clear, 4900);
}
welcome();
