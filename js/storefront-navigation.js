import './winter-welcome.js';
import './storefront-motion.js';
const navigation = document.querySelector('[data-storefront-nav]');
const button = navigation?.querySelector('.spa-nav-toggle');
const links = navigation?.querySelector('.spa-primary-nav');

if (navigation && button && links) {
  const compact = window.matchMedia('(max-width: 1120px)');
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  const setOpen = open => button.setAttribute('aria-expanded', String(open));

  button.addEventListener('click', () => setOpen(!isOpen()));
  links.addEventListener('click', event => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('pointerdown', event => {
    if (isOpen() && !navigation.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      if (navigation.contains(document.activeElement)) button.focus();
    }
  });
  compact.addEventListener('change', () => setOpen(false));
}

const notifications = document.querySelector('.spa-notifications');
const bell = notifications?.querySelector('summary');

if (notifications && bell) {
  const closeOutside = event => {
    if (notifications.open && !notifications.contains(event.target)) notifications.open = false;
  };

  document.addEventListener('pointerdown', closeOutside);
  document.addEventListener('focusin', closeOutside);
  notifications.addEventListener('keydown', event => {
    if (event.key === 'Escape' && notifications.open) {
      notifications.open = false;
      bell.focus();
    }
  });
}
