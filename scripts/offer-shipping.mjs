// The published delivery policy gives a dispatch window after payment.
// Courier transit varies by destination.
export function offerShippingDetails(rate) {
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: {'@type': 'MonetaryAmount', value: rate, currency: 'INR'},
    shippingDestination: {'@type': 'DefinedRegion', addressCountry: 'IN'},
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: {'@type': 'QuantitativeValue', minValue: 3, maxValue: 4, unitCode: 'DAY'},
    },
  };
}
