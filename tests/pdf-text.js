// Reads a PDF's text the same way the app does (pdf.js, items joined with spaces), using the vendored pdf.js.
// pdf.js ships as ES modules with a .js extension, so copies with .mjs are made in the OS temp folder.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { APP } = require('./load');

async function pdfText(file, password) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-pdfjs-'));
  for (const f of ['pdf.min.js', 'pdf.worker.min.js']) fs.copyFileSync(path.join(APP, 'vendor', f), path.join(dir, f.replace(/\.js$/, '.mjs')));
  const lib = await import(pathToFileURL(path.join(dir, 'pdf.min.mjs')).href);
  lib.GlobalWorkerOptions.workerSrc = pathToFileURL(path.join(dir, 'pdf.worker.min.mjs')).href;
  const doc = await lib.getDocument({ data: new Uint8Array(fs.readFileSync(file)), isEvalSupported: false, password, verbosity: 0 }).promise;
  let text = '';
  for (let p = 1; p <= doc.numPages; p++) {
    const c = await (await doc.getPage(p)).getTextContent();
    text += ' ' + c.items.map((i) => i.str).join(' ');
  }
  fs.rmSync(dir, { recursive: true, force: true });
  return text;
}

module.exports = { pdfText };
