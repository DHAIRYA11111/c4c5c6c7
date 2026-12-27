// Integer paise, matching the database's subtotal discount and GST rounding.
export function promoTotals(subtotal, applied = false, shipping = 0) {
 const base = Math.round(Number(subtotal) * 100);
 const discount = applied ? Math.round(base * 5 / 100) : 0;
 const gst = Math.round((base - discount) * 18 / 100);
 return { subtotal:base/100, discount:discount/100, gst:gst/100, total:(base-discount+gst+Math.round(Number(shipping)*100))/100 };
}
export const normalisePromoCode = code => String(code || '').trim().toUpperCase();
