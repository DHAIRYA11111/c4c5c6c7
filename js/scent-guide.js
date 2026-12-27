import profiles from '../content/scent-guides.json' with {type: 'json'};
import winter from '../content/christmas-scents.json' with {type: 'json'};

export function scentProfile(product) {
  const profile = winter[product.sku] || profiles[product.sku];
  return profile?.productName === product.name ? profile : null;
}
