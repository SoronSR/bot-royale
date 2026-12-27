import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import play from './server/plugin.js';

// Versionen er de to første tal fra package.json og antallet af commits, så den stiger af sig selv
function version() {
  const [major, minor, patch] = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8')).version.split('.');
  try {
    const commits = execFileSync('git', ['rev-list', '--count', 'HEAD'], { cwd: import.meta.dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return `${major}.${minor}.${commits.trim()}`;
  } catch {
    return `${major}.${minor}.${patch}`; // hentet uden git
  }
}

// Tidspunktet for bygget, i dansk tid: 27. december 2026 kl. 21.45
const now = () => {
  const at = (o) => new Intl.DateTimeFormat('da-DK', { timeZone: 'Europe/Copenhagen', ...o }).format(new Date());
  return `${at({ day: 'numeric', month: 'long', year: 'numeric' })} kl. ${at({ hour: '2-digit', minute: '2-digit' }).replace(':', '.')}`;
};

export default defineConfig(({ command }) => {
  const v = version();
  return {
    base: './',
    define: {
      __VERSION__: JSON.stringify(v),
      __PUBLISHED__: JSON.stringify(command === 'build' ? now() : ''),
    },
    plugins: [
      play(),
      { name: 'bot-royale-version', transformIndexHtml: (html) => html.replace('<title>Bot Royale</title>', `<title>Bot Royale ${v}</title>`) },
    ],
    server: { port: 5220, strictPort: true, host: true, watch: { ignored: ['**/bots/**'] } },
    worker: { format: 'es' },
    build: { chunkSizeWarningLimit: 2000 },
  };
});
