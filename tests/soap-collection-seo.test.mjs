import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, access} from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const collection = 'soap-detergent-cosmetic-fragrances.html';
const quoteHref = '/wholesale-fragrance-oils.html?collection=soap-detergent&amp;intent=quote#quote';

test('soap catalogue targets cosmetic buyers and opens the category-selected quote', async () => {
  const html = await read(collection);
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  assert.match(title, /Soap, Detergent &amp; Cosmetic Fragrances in Delhi/);
  assert.ok(title.replaceAll('&amp;', '&').length <= 70);
  assert.ok(html.includes(`property="og:title" content="${title}"`));
  assert.ok(html.includes(`name="twitter:title" content="${title}"`));
  assert.equal(html.split(`href="${quoteHref}"`).length - 1, 4);
  const form = await read('wholesale-fragrance-oils.html');
  assert.match(form, /<section id="quote"/);
  assert.match(form, /<option value="soap-detergent">Soap &amp; detergent<\/option>/);
  assert.match(await read("scripts/generate-support-pages.mjs"), /<option value="quote"/);
});

test('application links point to genuine indexed catalogue product pages', async () => {
  const html = await read(collection);
  const answers = html.match(/<section class="catalogue-faq"[\s\S]+?<\/section>/)[0];
  for (const slug of ['fresh-linen', 'lemon', 'lavender', 'aloe-vera', 'jasmine', 'rose']) {
    const path = `soap-fragrance-${slug}.html`;
    assert.ok(answers.includes(`href="/${path}"`));
    await access(new URL(path, root));
    assert.ok((await read(path)).includes(`rel="canonical" href="https://www.shivpremagencies.in/${path}"`));
  }
});
