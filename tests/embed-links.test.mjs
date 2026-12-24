import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// lab-embed.js removes links that leave the lab. Code that sets properties on such a link must allow for its absence.
test('embedded labs do not depend on links that the embed removes', () => {
  for (const lab of fs.readdirSync('labs')) {
    const html = `labs/${lab}/index.html`; if (!fs.existsSync(html)) continue;
    const ids = [...fs.readFileSync(html, 'utf8').matchAll(/<a\b[^>]*>/g)].map(m => m[0]).filter(a => /href="\.\.\//.test(a)).map(a => a.match(/\bid="([^"]+)"/)?.[1]).filter(Boolean);
    for (const file of fs.readdirSync(`labs/${lab}`).filter(f => f.endsWith('.js'))) {
      const js = fs.readFileSync(`labs/${lab}/${file}`, 'utf8');
      for (const id of ids) assert.doesNotMatch(js, new RegExp(`\\(['"]#?${id}['"]\\)\\.(?!closest|matches)`), `${lab}/${file} uses #${id} without a check`);
    }
  }
});
