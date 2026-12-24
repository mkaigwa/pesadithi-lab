// Stamps each script and stylesheet link in app/index.html with a short hash of its contents, so a browser never pairs
// a new page with an old cached file. Run `npm run stamp` after changing anything in app/js or app/*.css.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const APP = path.join(__dirname, '..', '..', 'app');
function stamped(html) {
  return html.replace(/((?:src|href)=")((?:js\/[\w-]+\.js)|(?:[\w-]+\.css))(?:\?v=\w+)?"/g, (m, a, f) => `${a}${f}?v=${crypto.createHash('sha256').update(fs.readFileSync(path.join(APP, f))).digest('hex').slice(0, 8)}"`);
}
if (require.main === module) { const f = path.join(APP, 'index.html'); fs.writeFileSync(f, stamped(fs.readFileSync(f, 'utf8'))); console.log('stamped'); }
module.exports = { stamped };
