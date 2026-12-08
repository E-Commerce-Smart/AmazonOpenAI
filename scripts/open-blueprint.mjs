// OWNER: Wadea — opens the blueprint website in the default browser.
import { exec } from 'node:child_process';
import { join } from 'node:path';
import { ROOT } from './lib/team.mjs';

const file = join(ROOT, 'docs', 'blueprint', 'index.html');
const cmd = process.platform === 'win32' ? `start "" "${file}"` : process.platform === 'darwin' ? `open "${file}"` : `xdg-open "${file}"`;
exec(cmd);
console.log('Opening', file);
