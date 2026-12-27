import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const [destination] = process.argv.slice(2);
assert(destination, 'Provide a new distribution output directory.');
const output = resolve(destination);
const run = (command, args, options = {}) => execFileSync(command, args, { cwd: root, encoding: 'utf8', ...options });
assert.equal(run('git', ['status', '--porcelain']), '', 'Build from a clean source checkout.');
const commit = run('git', ['rev-parse', 'HEAD']).trim();
const readJson = name => JSON.parse(readFileSync(join(root, name), 'utf8'));
const { version } = readJson('apps/plugin/package.json');
const locks = readJson('package-lock.json').packages;
const penpotOrigin = 'http://localhost:19001', pluginOrigin = 'http://localhost:19003';
run('npm', ['run', 'build'], { stdio: 'inherit', env: { ...process.env,
  VITE_TESSERA_PENPOT_ORIGIN: penpotOrigin, VITE_TESSERA_PLUGIN_ORIGIN: pluginOrigin } });

mkdirSync(output);
const staging = mkdtempSync(join(output, '.plugin-'));
const docs = ['docs/release/INSTALL.md', 'docs/release/QUICKSTART.md', 'docs/release/SUPPORT.md',
  'docs/release/RELEASE-NOTES.md', 'docs/release/THIRD-PARTY.md'];
const included = new Set(['LICENSE', 'NOTICE', 'LICENSING.md', 'SECURITY.md', ...docs]);
try {
  cpSync(join(root, 'apps/plugin/dist'), staging, { recursive: true });
  for (const file of included) {
    const target = join(staging, file);
    mkdirSync(dirname(target), { recursive: true });
    const text = readFileSync(join(root, file), 'utf8').replace(/\]\(([^)]+)\)/g, (link, href) => {
      if (/^https?:|^#/.test(href)) return link;
      const [path, anchor] = href.split('#');
      const resolved = relative(root, resolve(root, dirname(file), path));
      if (included.has(resolved)) return link;
      const view = statSync(join(root, resolved)).isDirectory() ? 'tree' : 'blob';
      return `](https://github.com/FRANKD-UX/tessera/${view}/${commit}/${resolved}${anchor ? `#${anchor}` : ''})`;
    });
    writeFileSync(target, text);
  }
  const notices = join(staging, 'licenses/third-party');
  mkdirSync(notices, { recursive: true });
  for (const name of ['@noble/hashes', 'fflate', 'react', 'react-dom', 'scheduler', 'zod']) {
    const pkg = readJson(`node_modules/${name}/package.json`);
    assert.equal(pkg.version, locks[`node_modules/${name}`].version);
    assert.equal(pkg.license, 'MIT');
    copyFileSync(join(root, `node_modules/${name}/LICENSE`), join(notices, `${name.replace(/^@/, '').replace('/', '-')}-${pkg.version}-LICENSE.txt`));
  }
  for (const font of ['ofl-sourcesanspro.txt', 'ofl-worksans.txt']) {
    copyFileSync(join(root, 'packages/exporter/assets', font), join(notices, font));
  }
  mkdirSync(join(staging, 'packages/exporter/template/licenses'), { recursive: true });
  cpSync(join(root, 'packages/exporter/template/licenses'), join(staging, 'packages/exporter/template/licenses'), { recursive: true });
  writeFileSync(join(staging, 'BUILD-PROVENANCE.json'), `${JSON.stringify({ version, commit, penpotOrigin, pluginOrigin,
    node: process.version, npm: run('npm', ['--version']).trim(), lockSha256: createHash('sha256').update(readFileSync(join(root, 'package-lock.json'))).digest('hex') }, null, 2)}\n`);
  const archive = join(output, `tessera-plugin-${version}.tar`);
  run('tar', ['--format=ustar', '--sort=name', '--mtime=2000-01-01 00:00Z', '--owner=0', '--group=0', '--numeric-owner', '-cf', archive, '-C', staging, '.']);
  console.log(`${createHash('sha256').update(readFileSync(archive)).digest('hex')}  ${archive}`);
} finally { rmSync(staging, { recursive: true, force: true }); }
