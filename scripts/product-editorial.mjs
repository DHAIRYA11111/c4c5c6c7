const candleProfiles = {
 floral: 'Compare how recognisable the flower character is after the wax cures. During your burn test, notice whether the scent holds together or becomes less distinct.',
 fresh: 'Check whether the clean or green character is still easy to recognise in warm wax. Record both the initial impression and how it reads later in the burn test.',
 woody: 'Compare the depth of the wood or amber impression at the same point in each trial. Record whether it gives enough contrast beside the lighter scents in your proposed collection.',
 gourmand: 'Decide whether you want a sweet bakery effect or just a warm accent. Compare the finished candles blind to see if you can still tell the gourmand profiles apart.',
 fruity: 'Record which fruit impression is easiest to recognise after curing. Compare its character during a burn test before deciding if it belongs in the same range as your other scents.',
};

const application = {
 candle: {
  trial: 'Pour small, labelled trials using the same wax, vessel and wick. Weigh each oil using a fragrance load supported for that oil and wax. Record any colour changes and compare the scent of the cured candle with the scent during a burn test.',
  order: 'The Discovery Box lets you choose seven different 10 ml candle oils for comparison. Once you have approved a trial, compare the 100 ml bottle with weight packs from 500 g to 10 kg. Keep the tested product code and batch reference with your wax, wick and vessel details.',
 },
 'fragrance-oil': {
  trial: 'Ask which trial quantities and application documents are available for your intended perfume. Compare the shortlisted concentrates in the same compatible base at documented use levels. Evaluate on labelled blotters at the same intervals, and note the opening, the later character and any clarity changes.',
  order: 'Once you choose an oil, record the code, batch, base and measured quantities that produced the result you approved. Choose a 100 ml bottle for another trial or compare weight packs for production. Confirm the specification if you plan to switch bases.',
 },
 agarbatti: {
  trial: 'Tell our team whether you are working with incense sticks or dhoop before requesting a trial. Check the product guidance for your base and method. Compare samples prepared the same way and record the dry aroma, the character during use and the scent that remains afterwards.',
  order: 'Keep samples with distinct product codes separate even when their names look similar. Save your base, method, trial quantity and any batch reference with the approved code. Confirm trial availability and the appropriate pack size before committing to a production order.',
 },
 'essential-oil': {
  trial: 'Ask for the current grade and batch specification for this material before choosing it for your formulation. Compare small, labelled trials in your intended base and record the aroma, colour and consistency alongside your formula. Similar scent descriptions do not establish that two ingredients are interchangeable.',
  order: 'Check whether your formula uses volume or weight. To compare a 100 ml bottle with packs sold by weight, request the batch density and confirm the unit on your quote. Keep the approved specification, product code and batch reference with your reorder so the supplier can identify the material precisely.',
 },
};

export function productEditorial(product, {profile, directions}) {
 const guidance = application[product.category];
 if (!guidance) return null;
 const incense = product.category === 'agarbatti';
 const incenseType = product.sku.startsWith('DH-') ? 'dhoop' : 'agarbatti';
 const detail = product.category === 'candle'
  ? candleProfiles[directions[0]]
  : incense
    ? `Use ${product.name} (${product.sku}) when asking about a ${incenseType} trial, so the supplier can match the sample to the correct catalogue entry.`
    : product.category === 'essential-oil' && product.kind
      ? `The catalogue lists ${product.name} as a ${product.kind.toLowerCase() === 'essential oil' ? 'botanical essential oil' : product.kind.toLowerCase()}. Use product code ${product.sku} when requesting the specification.`
      : undefined;
 return {profile, detail, ...guidance};
}
