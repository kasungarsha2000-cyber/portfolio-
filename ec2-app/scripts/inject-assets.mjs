// Writes the built app's <link>/<script> tags into the host page between the asset markers.
// Run after `vite build` (see package.json "build").
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const START = '<!-- ec2-app:assets:start -->';
const END = '<!-- ec2-app:assets:end -->';
const ENTRY = 'src/main.tsx';

export function injectAssets(html, manifest, prefix) {
  const s = html.indexOf(START);
  const e = html.indexOf(END);
  if (s < 0 || e < 0 || e < s) throw new Error(`Host page is missing the ${START} / ${END} markers`);
  const entry = manifest[ENTRY];
  const tags = [];
  if (entry) {
    for (const css of entry.css ?? []) tags.push(`<link rel="stylesheet" href="${prefix}${css}">`);
    tags.push(`<script type="module" src="${prefix}${entry.file}"></script>`);
  }
  return html.slice(0, s + START.length) + tags.join('') + html.slice(e);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const here = dirname(fileURLToPath(import.meta.url));
  const site = resolve(here, '../..');
  const page = resolve(site, 'ec2-rc-design-guide.html');
  const manifest = JSON.parse(readFileSync(resolve(site, 'ec2-design/.vite/manifest.json'), 'utf8'));
  if (!manifest[ENTRY]) throw new Error(`Manifest has no entry for ${ENTRY}`);
  writeFileSync(page, injectAssets(readFileSync(page, 'utf8'), manifest, 'ec2-design/'));
  console.log(`Injected ${manifest[ENTRY].file} into ec2-rc-design-guide.html`);
}
