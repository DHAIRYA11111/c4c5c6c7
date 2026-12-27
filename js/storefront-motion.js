import '../storefront-polish.css';

// Content stays visible until it enters the viewport, even if scripting fails.
const motion = matchMedia('(prefers-reduced-motion: reduce)');
if (!motion.matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('store-enter');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.08 });
  document.querySelectorAll('.collection-card,.maker-assurances,.catalogue-faq,.journal-cta,.sample-benefits').forEach(element => observer.observe(element));
  motion.addEventListener('change', () => {
    if (motion.matches) observer.disconnect();
  });
}
