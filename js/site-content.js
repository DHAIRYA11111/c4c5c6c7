import {optimizedImage,applyResponsiveImages} from './optimized-images.js';
import { supabase } from './supabase.js';

// Editable homepage content (managed from /admin.html > Site content).
const optimizedSettings = value => typeof value==='string' ? optimizedImage(value) : Array.isArray(value) ? value.map(optimizedSettings) : value&&typeof value==='object' ? Object.fromEntries(Object.entries(value).map(([key,item])=>[key,optimizedSettings(item)])) : value;
const esc = v => String(v ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));

export async function loadSettings() {
  let fromLocal = {};
  try { fromLocal = JSON.parse(localStorage.getItem('spa_site_settings') || '{}'); } catch(e) {}
  if (!supabase) return optimizedSettings(fromLocal);
  try {
    const { data, error } = await supabase.from('site_settings').select('key,value');
    if (!error && data?.length) {
      const fromRemote = Object.fromEntries(data.map(row => [row.key, row.value]));
      return optimizedSettings({ ...fromLocal, ...fromRemote });
    }
  } catch(e) {}
  return optimizedSettings(fromLocal);
}

export function applyAnnouncement(s) {
  const ann = s.announcement;
  const bars = document.querySelectorAll('.announcement');
  if (!bars.length) return;

  if (ann && ann.enabled === false) {
    bars.forEach(b => b.style.display = 'none');
    return;
  }

  const raw = ann?.text?.trim() || '25+ years of perfecting fragrance ✦ Fragrance partners for 500+ businesses ✦ Dispatch in 3–4 business days';
  const speed = ann?.speed === 'slow' ? '38s' : ann?.speed === 'fast' ? '18s' : '26s';

  bars.forEach(bar => {
    bar.style.display = 'flex';
    bar.innerHTML = `
      <div class="ticker-track" style="animation-duration:${speed}">
        <div class="ticker-content">${esc(raw)} <span>✦</span> </div>
        <div class="ticker-content" aria-hidden="true">${esc(raw)} <span>✦</span> </div>
      </div>
    `;
  });
}

function applyHero(s) {
  const hero = s.hero || {};
  const bgContainer = document.getElementById('hero-bg-container');

  // Hero background video (.mp4/.webm/.mov) or image fallback
  if (bgContainer) {
    const rawUrl = hero.video_url || hero.image_url || '';
    const isVideo = hero.video_url || (rawUrl && (rawUrl.includes('.mp4') || rawUrl.includes('.webm') || rawUrl.includes('.mov') || rawUrl.includes('.m4v')));

    if (isVideo && rawUrl) {
      bgContainer.innerHTML = `<video autoplay muted loop playsinline src="${esc(rawUrl)}" class="hero-bg-video"></video>`;
    } else {
      bgContainer.innerHTML = '';
    }
  }

  // Atmospheric background image fallback (when set)
  if (hero.image_url && !hero.image_url.match(/\.(mp4|webm|mov|m4v)$/i)) {
    const featureImage = document.getElementById('hero-feature-image');
    if (featureImage) { featureImage.src = hero.image_url; featureImage.alt = 'Shiv Prem Agencies fragrance collection'; }
    const value = `url("${hero.image_url}")`;
    document.documentElement.style.setProperty('--sc-hero', value);
    document.documentElement.style.setProperty('--hero-image', value);
    document.querySelectorAll('#home, .hero').forEach(h => {
      h.style.setProperty('--hero-image', value);
    });
  }
}

function applyCategories(s) {
  const images = s.categories || {}, keys = ['candle', 'agarbatti', 'soap', 'oils', 'supplies'];
  document.querySelectorAll('.category-browse-card').forEach((card, i) => {
    card.style.removeProperty('background-image');
    card.style.removeProperty('background-size');
    card.style.removeProperty('background-position');
    card.style.background = 'transparent';

    const url = images[keys[i]];
    if (url) {
      const imgEl = card.querySelector('.cb-arch-image img');
      if (imgEl) imgEl.src = url;
    }
  });
  document.querySelectorAll('.collection-card').forEach((card, i) => {
    const url = images[keys[i]]; if (!url) return;
    const img = card.querySelector('img');
    if (img) img.src = url;
  });
}

function applySlideshow(s) {
  const slides = (s.slideshow?.slides || []).filter(slide => slide.image_url);
  if (!slides.length) return;
  const stage = document.querySelector('#campaign-gallery');
  if (!stage) return;
  stage.innerHTML = slides.map((slide, i) => `
    <figure class="gallery-slide ${i === 0 ? 'active' : ''}">
      <img src="${esc(slide.image_url)}" alt="${esc(slide.title || 'Campaign photograph')}" loading="lazy">
      <figcaption><span>0${i + 1}</span> ${esc(slide.title || 'SHIV PREM BLEND')} <small>${esc(slide.caption || 'Crafted in Delhi')}</small></figcaption>
    </figure>
  `).join('');
  const counter = document.querySelector('#gallery-counter');
  if (counter) counter.textContent = `01 / ${String(slides.length).padStart(2, '0')}`;
}

export const siteSettingsReady = (async () => {
  const s = await loadSettings();
  applyAnnouncement(s);
  applyHero(s);
  applyCategories(s);
  applySlideshow(s);
  applyResponsiveImages();
  window.dispatchEvent(new CustomEvent('site-settings-loaded', { detail: s }));
  return s;
})();
