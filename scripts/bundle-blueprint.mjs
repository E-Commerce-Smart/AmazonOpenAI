// OWNER: Wadea — builds ONE self-contained file (docs/blueprint/blueprint-standalone.html) you can send to anyone.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/team.mjs';

const dir = join(ROOT, 'docs', 'blueprint');
const read = (f) => readFileSync(join(dir, f), 'utf8');
const safe = (js) => js.replace(/<\/script/gi, '<\\/script');
const html = read('index.html')
  .replace('<link rel="stylesheet" href="styles.css">', () => `<style>\n${read('styles.css')}\n</style>`)
  .replace('<script src="data.js"></script>', () => `<script>\n${safe(read('data.js'))}\n</script>`)
  .replace('<script src="app.js"></script>', () => `<script>\n${safe(read('app.js'))}\n</script>`);
writeFileSync(join(dir, 'blueprint-standalone.html'), html);
console.log('✔ docs/blueprint/blueprint-standalone.html', Math.round(html.length / 1024) + ' KB');
