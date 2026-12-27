const choose = 'guide-choosing-candle-fragrance-oils';
const calculate = 'guide-fragrance-load-calculator';
const compareThrow = 'guide-cold-throw-hot-throw';
const testSamples = 'guide-fragrance-sample-testing';
const plan = 'guide-building-candle-collection';
const bulk = 'guide-bulk-candle-fragrance-order';
const perfume = 'guide-choosing-perfume-fragrance-oils';
const oilTypes = 'guide-candle-fragrance-oils-vs-essential-oils';
const christmas = 'guide-christmas-candle-fragrance-oils';
const packSizes = 'guide-candle-fragrance-oil-pack-sizes';
const soap = 'guide-choosing-soap-detergent-fragrance-oils';
const supplierDocuments = 'guide-fragrance-oil-ifra-sds-coa';

// Follow the reader's next decision: choose, run a trial, then buy.
const incense = 'guide-agarbatti-fragrance-samples';
export const journalPathways = {
  [incense]: [supplierDocuments, testSamples],
  [choose]: [oilTypes, packSizes, testSamples],
  [calculate]: [bulk, compareThrow, packSizes],
  [compareThrow]: [testSamples, calculate, christmas],
  [testSamples]: [packSizes, compareThrow, plan],
  [plan]: [christmas, packSizes, bulk],
  [bulk]: [packSizes, calculate, supplierDocuments],
  [perfume]: [supplierDocuments, soap, testSamples],
  [oilTypes]: [choose, calculate, testSamples],
  [christmas]: [packSizes, compareThrow, plan],
  [packSizes]: [christmas, testSamples, bulk],
  [soap]: [supplierDocuments, perfume],
  [supplierDocuments]: [incense, bulk, soap],
};
