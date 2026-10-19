import { injectAssets } from './inject-assets.mjs';

test('replaces content between markers and is idempotent', () => {
  const html = '<body>\n<!-- ec2-app:assets:start -->old<!-- ec2-app:assets:end -->\n</body>';
  const manifest = { 'src/main.tsx': { file: 'assets/main-ab12.js', css: ['assets/main-cd34.css'] } };
  const once = injectAssets(html, manifest, 'ec2-design/');
  expect(once).toContain('<link rel="stylesheet" href="ec2-design/assets/main-cd34.css">');
  expect(once).toContain('<script type="module" src="ec2-design/assets/main-ab12.js"></script>');
  expect(once).not.toContain('old');
  expect(injectAssets(once, manifest, 'ec2-design/')).toBe(once);
});

test('throws when markers are missing', () => {
  expect(() => injectAssets('<body></body>', {}, 'ec2-design/')).toThrow(/markers/);
});
