import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compactProductTitle, journalPageTitle} from '../scripts/seo-titles.mjs';
const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const longProductTitles = [
  "Pink Fairy Gumdrop Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Rose Amber Oudh Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Orange Cinnamon Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Cedar & Balsam Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Apple Cinnamon Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Cherry Blossom Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Ylang & Vanilla Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "White Patchouli Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Geranium Bergamot Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Lemongrass Candle Fragrance Oil Wholesale India | Shiv Prem Agencies",
  "Ylang Ylang Candle Fragrance Oil Wholesale India | Shiv Prem Agencies",
  "Lavender Candle Fragrance Oil Wholesale India | Shiv Prem Agencies",
  "Jaguar Classic Black-Inspired Perfume Oil | Bulk Supply | Shiv Prem",
  "Blueberry Weekend Man Perfume Fragrance Oil | Bulk Supply | Shiv Prem",
  "Light Blue Summer Vibes-Inspired Perfume Oil | Bulk Supply | Shiv Prem",
  "Stronger With You Amber-Inspired Perfume Oil | Bulk Supply | Shiv Prem",
  "Black Opium Over Red-Inspired Perfume Oil | Bulk Supply | Shiv Prem",
  "Mancera Cedrat Boise-Inspired Perfume Oil | Bulk Supply | Shiv Prem",
  "Tom Ford Ombre Leather-Inspired Perfume Oil | Bulk Supply | Shiv Prem",
  "JPG Le Male Le Parfum-Inspired Perfume Oil | Bulk Supply | Shiv Prem",
  "Gentle Fluidity Gold-Inspired Perfume Oil | Bulk Supply | Shiv Prem",
  "Jicky Eau De Parfum-Inspired Perfume Oil | Bulk Supply | Shiv Prem",
  "Cardamom & Saffron Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Himalayan Vetiver Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Whisky Reserve Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Leather Patchouli Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Blackberry Merlot Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Tobacco Patchouli Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Patchouli Amber Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Amber & Patchouli Fragrance Oil for Candles | Bulk Supply | Shiv Prem",
  "Cranberry Wine Fragrance Oil for Candles | Bulk Supply | Shiv Prem"
];
test('audited long product titles keep intent and fit within 65 characters', () => {
 const shortened = longProductTitles.map(compactProductTitle);
 assert.equal(new Set(shortened).size, shortened.length);
 for (let i=0;i<longProductTitles.length;i++) {
  const original=longProductTitles[i], title=shortened[i];
  assert.ok([...title].length<=65, title);
  assert.match(title, /(?:Bulk|Wholesale)/);
  assert.match(title, /(?:Candle Fragrance Oil|Perfume (?:Fragrance )?Oil)/);
  if(original.includes('-Inspired')) assert.ok(title.includes('-Inspired'));
 }
 assert.equal(compactProductTitle('Rose Candle Fragrance Oil | Shiv Prem'), 'Rose Candle Fragrance Oil | Shiv Prem');
});
test('guide page titles are concise and article headings remain unaffected', () => {
 for (const path of ['guide-choosing-candle-fragrance-oils.html','guide-choosing-soap-detergent-fragrance-oils.html','guide-fragrance-load-calculator.html']) assert.ok(journalPageTitle('Original article heading',path).length<=65);
 assert.equal(journalPageTitle('A test guide','guide-test.html'),'A test guide | Shiv Prem Agencies');
});
test('journal generator links to genuine buyer pathways and records the editorial update', async () => {
 const generator=await read('scripts/generate-content.mjs');
 const section=generator.match(/<section class="journal-author" aria-labelledby="journal-applications">[\s\S]+?<\/section>/)?.[0];
 assert.ok(section);
 for (const path of ['guide-choosing-candle-fragrance-oils.html','guide-fragrance-load-calculator.html','guide-choosing-perfume-fragrance-oils.html','guide-choosing-soap-detergent-fragrance-oils.html','agarbatti-fragrances.html','wholesale-fragrance-oils.html','guide-fragrance-oil-ifra-sds-coa.html']) {
  assert.ok(section.includes('/'+path),path);
  const html=await read(path);
  assert.ok(html.includes('https://www.shivpremagencies.in/'+path), path);
 }
 assert.match(await read('scripts/finalize-sitemap.mjs'), /editorialDates\.set\('journal\.html', '2026-12-29'\)/);
});
