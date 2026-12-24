// The page must link the current version of every file. If this fails, run: npm run stamp
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { stamped } = require('../tools/stamp/stamp');
test('script and stylesheet links carry the current file hashes', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.equal(html, stamped(html));
  assert.ok((html.match(/\?v=/g) || []).length >= 11);
});
