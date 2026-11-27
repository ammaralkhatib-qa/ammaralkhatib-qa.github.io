// Static link checker: every internal href/src in every page must point to a
// file that exists, and every #fragment must match an id on the target page.
// External links are listed, not fetched (run with --external to request them).
const fs = require('fs');
const path = require('path');
const { ROOT } = require('./serve');

// Files the site references on purpose before they exist.
const OPTIONAL = new Set(['assets/img/profile.jpg']); // owner's photo; the page falls back to initials

const SKIP_DIRS = new Set(['node_modules', '.git', 'docs', 'scripts', 'test-results']);

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return SKIP_DIRS.has(entry.name) ? [] : htmlFiles(full);
    return entry.name.endsWith('.html') ? [full] : [];
  });
}

const idCache = new Map();
function idsIn(file) {
  if (!idCache.has(file)) {
    const html = fs.readFileSync(file, 'utf8');
    idCache.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(file);
}

function linksIn(html) {
  // Drop inline scripts (JSON-LD URLs are data, not links).
  const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
  return [...markup.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((m) => m[1]);
}

async function main() {
  const checkExternal = process.argv.includes('--external');
  const pages = htmlFiles(ROOT);
  const problems = [];
  const warnings = [];
  const external = new Set();
  let checked = 0;

  for (const page of pages) {
    const rel = path.relative(ROOT, page).replace(/\\/g, '/');
    for (const link of linksIn(fs.readFileSync(page, 'utf8'))) {
      if (/^(mailto:|tel:)/.test(link)) continue;
      if (/^https?:\/\//.test(link)) { external.add(link); continue; }
      if (!link) { problems.push(`${rel}: empty link`); continue; }
      checked++;

      const [target, fragment] = link.split('#');
      let file = page;
      if (target) {
        const base = target.startsWith('/') ? ROOT : path.dirname(page);
        file = path.join(base, target.replace(/^\//, ''));
        if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      }
      const fileRel = path.relative(ROOT, file).replace(/\\/g, '/');

      if (!fs.existsSync(file)) {
        if (OPTIONAL.has(fileRel)) warnings.push(`${rel}: ${link} (optional file not added yet)`);
        else problems.push(`${rel}: ${link} -> missing file ${fileRel}`);
        continue;
      }
      if (fragment && file.endsWith('.html') && !idsIn(file).has(fragment)) {
        problems.push(`${rel}: ${link} -> no element with id="${fragment}" in ${fileRel}`);
      }
    }
  }

  if (checkExternal) {
    for (const url of external) {
      try {
        const res = await fetch(url, { method: 'GET', redirect: 'follow' });
        // LinkedIn answers bots with 999; treat it as reachable.
        if (!res.ok && res.status !== 999) problems.push(`external ${url} -> HTTP ${res.status}`);
      } catch (err) {
        problems.push(`external ${url} -> ${err.message}`);
      }
    }
  }

  console.log(`Pages scanned: ${pages.length}`);
  console.log(`Internal links checked: ${checked}`);
  console.log(`External links found: ${external.size}${checkExternal ? ' (requested)' : ' (not requested; use --external)'}`);
  warnings.forEach((w) => console.log(`WARN  ${w}`));
  problems.forEach((p) => console.log(`FAIL  ${p}`));
  console.log(problems.length ? `\n${problems.length} broken link(s).` : '\nNo broken links.');
  process.exitCode = problems.length ? 1 : 0;
}

main();
