const fs = require('fs');
const path = require('path');
const url = require('url');

const publicDir = path.resolve(__dirname, '../public');

function getAllFiles(dir, ext = '.html') {
  let files = [];
  for (const item of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      files = files.concat(getAllFiles(fullPath, ext));
    } else if (item.endsWith(ext)) {
      files.push(fullPath);
    }
  }
  return files;
}

const htmlFiles = getAllFiles(publicDir);
let brokenLinks = 0;
let brokenAssets = 0;
let indexHtmlLinks = 0;

const hrefRegex = /<(?:a|area)\s+[^>]*?href=["']([^"']+)["']/gi;
const srcRegex = /<img\s+[^>]*?src=["']([^"']+)["']/gi;
const bgUrlRegex = /background-image:\s*url\((?:&quot;|["'])?([^)"'&]+)(?:&quot;|["'])?\)/gi;

function toLocalSitePath(rawUrl) {
  if (!rawUrl || rawUrl.startsWith('data:')) return null;
  if (rawUrl.startsWith('https://genesisrpg.com/')) {
    return rawUrl.slice('https://genesisrpg.com'.length);
  }
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
    return null;
  }
  return rawUrl;
}

for (const file of htmlFiles) {
  const content = fs.readFileSync(file, 'utf8');
  let match;

  while ((match = hrefRegex.exec(content)) !== null) {
    const rawHref = match[1].trim();
    if (!rawHref || rawHref.startsWith('http://') || rawHref.startsWith('https://') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:') || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) {
      continue;
    }
    const parsedPath = url.parse(rawHref).pathname;
    if (!parsedPath) continue;
    if (parsedPath.endsWith('/index.html') || parsedPath === 'index.html') {
      console.error(`[Non-Canonical Link] Internal /index.html link in ${path.relative(publicDir, file)} -> ${rawHref}`);
      indexHtmlLinks++;
    }
    // Firebase Hosting SPA rewrites (served by /machina/index.html in firebase.json)
    if (parsedPath === '/tapes' || parsedPath.startsWith('/tapes/')) {
      continue;
    }

    const target = parsedPath.startsWith('/')
      ? path.join(publicDir, parsedPath.replace(/^\//, ''))
      : path.resolve(path.dirname(file), parsedPath);

    if (fs.existsSync(target)) {
      if (fs.statSync(target).isDirectory() && !fs.existsSync(path.join(target, 'index.html'))) {
        console.error(`[Broken Link] Directory missing index.html in ${path.relative(publicDir, file)} -> ${rawHref}`);
        brokenLinks++;
      }
    } else if (!fs.existsSync(target + '.html')) {
      console.error(`[Broken Link] File not found in ${path.relative(publicDir, file)} -> ${rawHref}`);
      brokenLinks++;
    }
  }

  for (const regex of [srcRegex, bgUrlRegex]) {
    regex.lastIndex = 0;
    while ((match = regex.exec(content)) !== null) {
      const localRef = toLocalSitePath(match[1].trim());
      if (!localRef) continue;
      const parsedPath = url.parse(localRef).pathname;
      if (!parsedPath) continue;

      const target = parsedPath.startsWith('/')
        ? path.join(publicDir, parsedPath.replace(/^\//, ''))
        : path.resolve(path.dirname(file), parsedPath);

      if (!fs.existsSync(target)) {
        console.error(`[Broken Asset] Image not found in ${path.relative(publicDir, file)} -> ${match[1].trim()}`);
        brokenAssets++;
      }
    }
  }
}

console.log(`Audited ${htmlFiles.length} HTML files.`);
if (brokenLinks === 0 && brokenAssets === 0 && indexHtmlLinks === 0) {
  console.log('✅ All internal links and media assets resolved successfully (0 errors, 0 /index.html links).');
  process.exit(0);
} else {
  console.error(`❌ Found ${brokenLinks} broken links, ${brokenAssets} broken assets, and ${indexHtmlLinks} non-canonical /index.html links.`);
  process.exit(1);
}

