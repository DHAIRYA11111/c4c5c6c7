// Reviews are displayed only when supplied by real customers and approved for publication.
export function getRandomReviews() { return []; }
export function renderReviews(target) {
  const container = typeof target === 'string' ? document.querySelector(target) : target;
  if (container) container.replaceChildren();
}
