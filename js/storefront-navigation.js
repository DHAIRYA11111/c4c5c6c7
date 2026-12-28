import './storefront-motion.js';
const navigation = document.querySelector('[data-storefront-nav]');
const button = navigation?.querySelector('.spa-nav-toggle');
const links = navigation?.querySelector('.spa-primary-nav');

if (navigation && button && links) {
  const compact = window.matchMedia('(max-width: 1120px)');
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  const shop = links.querySelector('.spa-shop');
  const setOpen = open => {
    button.setAttribute('aria-expanded', String(open));
    if (!open && shop) shop.open = false;
  };
  const closeShop = event => {
    if (shop?.open && !shop.contains(event.target)) shop.open = false;
  };
  document.addEventListener('pointerdown', closeShop);
  document.addEventListener('focusin', event => {
    closeShop(event);
    if (isOpen() && !navigation.contains(event.target)) setOpen(false);
  });

  button.addEventListener('click', () => setOpen(!isOpen()));
  links.addEventListener('click', event => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('pointerdown', event => {
    if (isOpen() && !navigation.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && shop?.open) {
      shop.open = false;
      shop.querySelector('summary').focus();
    } else if (event.key === 'Escape' && isOpen()) {
      button.focus();
      setOpen(false);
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
