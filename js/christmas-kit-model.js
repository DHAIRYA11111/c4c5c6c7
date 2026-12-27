import {BASE_SHIPPING} from './shipping.js';

export const CHRISTMAS_KIT = {
  sku: 'XMAS-5X50',
  name: 'Christmas Candle Fragrance Oil Kit — 5 × 50 ml',
  volumeMl: 50,
  price: 1299,
  shipping: BASE_SHIPPING,
  contents: [
    {sku: 'C-003', name: 'Pumpkin Spice Candle'},
    {sku: 'C-032', name: 'Ginger Bread'},
    {sku: 'C-042', name: 'Coffee'},
    {sku: 'C-015', name: 'Cherry Blossom'},
    {sku: 'C-039', name: 'Vanilla Candle'}
  ]
};

export const kitSubtotal = Math.round(CHRISTMAS_KIT.price * 100 / 1.18) / 100;
export const kitGst = Math.round((CHRISTMAS_KIT.price - kitSubtotal) * 100) / 100;
export const kitTotal = CHRISTMAS_KIT.price + CHRISTMAS_KIT.shipping;
