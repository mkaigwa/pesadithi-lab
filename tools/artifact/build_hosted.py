"""Build the hosted (claude.ai artifact) copy of the app: libraries from cdnjs, fonts from Google Fonts.
Usage: python3 tools/artifact/build_hosted.py OUTDIR"""
import os, re, shutil, sys
SRC = os.path.join(os.path.dirname(__file__), '..', '..', 'app'); OUT = sys.argv[1]
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
for d in ('js', 'demo', 'img'): shutil.copytree(os.path.join(SRC, d), os.path.join(OUT, d))
shutil.copytree(os.path.join(SRC, 'vendor', 'logos'), os.path.join(OUT, 'vendor', 'logos'))
shutil.copytree(os.path.join(SRC, 'vendor', 'ocr'), os.path.join(OUT, 'vendor', 'ocr'))
os.remove(os.path.join(OUT, 'demo', 'demo-mpesa-statement.pdf'))  # hosts may refuse embedded PDFs
s = open(os.path.join(SRC, 'index.html')).read()

def swap(old, new, count=None, regex=False):
    """Replace old with new in the page, and stop the build if old is not there (or not there count times).
    The page text changes often; a silent miss would ship a preview whose privacy wording is wrong."""
    global s
    n = len(re.findall(old, s)) if regex else s.count(old)
    if n == 0 or (count is not None and n != count):
        sys.exit('build_hosted: expected %s match(es) for %r, found %d. Update tools/artifact/build_hosted.py to match app/index.html.' % (count or 'some', old[:90], n))
    s = re.sub(old, lambda m: new, s) if regex else s.replace(old, new)

# No Content Security Policy here: the preview loads libraries and fonts from other sites
swap(r'<meta http-equiv="Content-Security-Policy"[^>]*>', '''<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Roboto:wght@400;500&family=Besley:ital,wght@0,400..900;1,400..900&display=swap">
<script>window.PD_PDFJS_LIB='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs';window.PD_PDFJS_WORKER='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';</script>''', count=1, regex=True)
# No subresource integrity: these cdnjs files are not the vendored ones (d3 7.9.0 here, 7.9.2 vendored; pdf.js standard
# build here, legacy build vendored), so their hashes can't be worked out from this repo. pdf.js is loaded with import(),
# which takes no integrity attribute in any case.
swap('<script src="vendor/d3.min.js" defer></script>', '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js" defer></script>', count=1)
# Privacy wording that is true of the main site but not of this preview. mk.js counts nothing off mark.co.ke and
# Cloudflare's counter is added by the main site's host, so this preview runs neither counter.
swap('Apart from two anonymous visit counters (GoatCounter and Cloudflare Web Analytics), the page loads only its own files: fonts, a chart library, a PDF reader and, for screenshots, a text reader.',
     'This preview loads two open-source libraries (d3 for charts, pdf.js for statements) from cdnjs and its fonts from Google Fonts; those requests carry none of your money data. The screenshot text reader comes with the page, and the visit counters are off. The main site, pesa.mark.co.ke, serves these files itself.', count=1)
swap('Visits are counted anonymously; your statement and everything worked out from it', 'Your statement and everything worked out from it', count=1)
swap('We count visits and anonymous steps, like "story made", to see if the tool works for people; never your amounts, names or messages.',
     'The main site counts visits and anonymous steps, like "story made", never your amounts, names or messages; this preview counts nothing.', count=1)
swap('We count visits and anonymous steps, like \\"story made\\", to see if the tool works for people; never your amounts, names or messages.',
     'The main site counts visits and anonymous steps, like \\"story made\\", never your amounts, names or messages; this preview counts nothing.', count=1)
swap("the page's security settings stop it connecting anywhere except its own address and two anonymous visit counters,",
     "the main site's security settings stop it connecting anywhere except its own address and two anonymous visit counters,", count=2)
open(os.path.join(OUT, 'index.html'), 'w').write(s)
css = open(os.path.join(SRC, 'pesadithi.css')).read()
open(os.path.join(OUT, 'pesadithi.css'), 'w').write('\n'.join(l for l in css.split('\n') if not l.startswith('@font-face')))
shutil.copy(os.path.join(SRC, 'home.css'), OUT)
print('built', OUT)
