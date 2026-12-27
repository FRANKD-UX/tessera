import { digest, imageForPackaging, inspectImage } from '@tessera/assets';
import { compilerVersion, compile } from '@tessera/compiler';
import type { FilePlan, LocalImage } from '@tessera/compiler';
import { limits, parseIR, validateOverlayConfiguration, validateResponsiveMapping, validateRoutes } from '@tessera/ir';
import type { Diagnostic } from '@tessera/ir';
import { strToU8, zipSync } from 'fflate';
import type { Zippable } from 'fflate';
import ofl from '../assets/ofl-sourcesanspro.txt?raw';
import workSansOfl from '../assets/ofl-worksans.txt?raw';
import indexHtml from '../template/index.html?raw';
import main from '../template/main.tsx?raw';
import packageLock from '../template/package-lock.json?raw';
import packageJson from '../template/package.json?raw';
import tsconfig from '../template/tsconfig.json?raw';
import viteConfig from '../template/vite.config.ts?raw';
import scaffoldLicense from '../template/licenses/tessera-scaffold-MIT.txt?raw';
import scaffoldScope from '../template/licenses/tessera-scaffold-scope.txt?raw';

type FileData = string | Uint8Array;
export type Attachment = { id: string; data: Uint8Array };
export type ImagePermission = 'owned' | 'redistribution-permitted';
export type PreparedExport = {
  files: ReadonlyMap<string, FileData>;
  diagnostics: Diagnostic[];
  partial: boolean;
  blocked: boolean;
};

const fonts = import.meta.glob<string>('../assets/*.woff', { query: '?inline', eager: true, import: 'default' });
const fontNotices = { 'ofl-sourcesanspro.txt': ofl, 'ofl-worksans.txt': workSansOfl };
const json = (data: unknown) => `${JSON.stringify(data, null, 2)}\n`;
const sortByKey = ([a]: readonly [string, unknown], [b]: readonly [string, unknown]) => a < b ? -1 : a > b ? 1 : 0;

function readFont(face: FilePlan['fonts'][number]): Uint8Array<ArrayBuffer> {
  const fontData = fonts[`../assets/${face.file}`] ?? '';
  const prefix = 'base64,';
  const split = fontData.indexOf(prefix);
  if (split < 0) throw new Error('The qualified local font could not be read.');
  const bytes = Uint8Array.from(atob(fontData.slice(split + prefix.length)), character => character.charCodeAt(0));
  if (digest(bytes) !== face.sha256) throw new Error('A qualified local font does not match its published checksum.');
  return bytes;
}

/** Qualify captured assets and build the complete file plan before asking for acknowledgment. */
export function prepareExport(irJson: string, attachments: readonly Attachment[], permissions: ReadonlyMap<string, ImagePermission> = new Map(), responsive?: unknown, routes?: unknown, overlays?: unknown): PreparedExport {
  const result = parseIR(irJson);
  if (!result.ok) throw new Error(result.issue);
  const ir = result.ir;
  if (overlays !== undefined) {
    const verified = validateOverlayConfiguration(overlays, ir.boards);
    if (!verified.ok) throw new Error(verified.issue);
    ir.overlays = verified.configuration;
  }
  const pageSources = { boards: ir.boards.filter(board => !ir.overlays?.targets.some(target => target.boardId === board.id)), nodes: ir.nodes };
  if (responsive !== undefined) {
    const mapping = validateResponsiveMapping(responsive, pageSources);
    if (!mapping.ok) throw new Error(mapping.issue);
    ir.responsive = mapping.mapping;
  }
  if (routes !== undefined) {
    if (ir.responsive) throw new Error('Choose routed pages or a single responsive composition.');
    const verified = validateRoutes(routes, pageSources);
    if (!verified.ok) throw new Error(verified.issue);
    ir.routes = verified.routes;
  }
  if (attachments.length > limits.assets) throw new Error('Too many image attachments.');
  let attachmentBytes = 0;
  for (const { data } of attachments) {
    if (!(data instanceof Uint8Array) || data.byteLength > limits.assetBytes) throw new Error('An image attachment exceeds its byte limit or is invalid.');
    attachmentBytes += data.byteLength;
  }
  if (attachmentBytes > limits.totalAssetBytes) throw new Error('Image attachments exceed the total byte limit.');
  const byId = new Map(attachments.map(attachment => [attachment.id, attachment.data]));
  if (byId.size !== attachments.length) throw new Error('Duplicate image attachments.');
  const images = new Map<string, LocalImage>();
  const packaged = new Map<string, {
    bytes: Uint8Array; sha256: string; mime: string; width: number; height: number;
    sources: { assetId: string; sha256: string; permission: ImagePermission; metadataRemoved: boolean }[];
  }>();
  for (const asset of ir.assets) {
    const bytes = byId.get(asset.id);
    if (!bytes) { images.set(asset.id, { issue: 'missing' }); continue; }
    const info = bytes.byteLength === asset.size && digest(bytes) === asset.digest && inspectImage(bytes);
    if (!info || info.mime !== asset.mime || info.width !== asset.width || info.height !== asset.height) {
      images.set(asset.id, { issue: 'invalid' }); continue;
    }
    const permission = permissions.get(asset.digest);
    if (permission !== 'owned' && permission !== 'redistribution-permitted') {
      images.set(asset.id, { issue: 'not-approved' }); continue;
    }
    const clean = imageForPackaging(bytes, info);
    const sha256 = digest(clean);
    const file = `image-${sha256}.${info.mime === 'image/png' ? 'png' : 'jpg'}`;
    const entry = packaged.get(file) ?? { bytes: clean, sha256, mime: info.mime, width: info.width, height: info.height, sources: [] };
    entry.sources.push({ assetId: asset.id, sha256: asset.digest, permission, metadataRemoved: info.remove.length > 0 });
    packaged.set(file, entry);
    images.set(asset.id, { file, width: info.width, height: info.height });
  }

  const plan = compile(ir, images);
  const diagnostics = plan.diagnostics;
  const blocked = diagnostics.some(diagnostic => diagnostic.severity === 'fatal');
  const partial = diagnostics.some(diagnostic => diagnostic.severity === 'warning' || diagnostic.fidelityLoss);
  if (blocked) return { diagnostics, partial, blocked, files: new Map() };

  const files = new Map<string, FileData>([
    ['package.json', packageJson], ['package-lock.json', packageLock], ['index.html', indexHtml],
    ['vite.config.ts', ir.routes ? viteConfig.replace("base: './'", "base: '/'") : viteConfig], ['tsconfig.json', tsconfig], ['src/main.tsx', main],
    ['README.md', `# Tessera board export\n\n${partial ? '**Partial export.** Review the source-linked findings in \`export-diagnostics.json\`.\n\n' : ''}Use Node 22.12 or newer within Node 22.\n\n\`\`\`sh\nnpm install\nnpm run dev\n\`\`\`\n\nOpen the URL printed by Vite. Use \`npm run build\` to type-check and build, and \`npm run preview\` to serve the production build locally.\n\nThe design is editable in \`src/pages/\` and \`src/components/\`, with CSS Modules in \`src/styles/\`. ${ir.responsive ? 'Explicit viewport ranges and source board IDs are in the manifest. Only the current authored composition is mounted; native CSS handles layout inside each range.' : 'This project uses a single captured viewport.'} Images and fonts, when included, are local and have notices under \`licenses/\`. See \`export-manifest.json\` for source mappings and supported features.\n`],
    ...Object.entries(plan.files),
    ['licenses/tessera-scaffold-MIT.txt', scaffoldLicense],
    ['licenses/tessera-scaffold-scope.txt', scaffoldScope],
  ]);
  const includedAssets = [];
  for (const file of plan.images) {
    const path = `src/assets/${file}`;
    const { bytes, sources, ...metadata } = packaged.get(file)!;
    files.set(path, bytes);
    includedAssets.push({ path, ...metadata, sources: [...sources].sort((a,b) => a.assetId < b.assetId ? -1 : a.assetId > b.assetId ? 1 : 0),
      rights: 'User-confirmed image permissions', notice: 'licenses/image-permissions.txt' });
  }
  if (plan.images.length) {
    files.set('licenses/image-permissions.txt', 'Image inclusion decisions are recorded by source SHA-256 in export-manifest.json.\nThe exporter confirmed the bytes and recorded the user’s ownership or redistribution attestation. This is not independent proof or a license grant. Supply any required attribution or asset license notices before redistribution.\n');
  }
  for (const face of plan.fonts) {
    const path = `src/assets/${face.file}`;
    const notice = `licenses/${face.notice}`;
    files.set(path, readFont(face));
    files.set(notice, fontNotices[face.notice]);
    includedAssets.push({ path, sha256: face.sha256, rights: 'SIL Open Font License 1.1', notice });
  }
  files.set('export-manifest.json', json({
    schemaVersion: ir.schemaVersion, sourceVersion: ir.sourceVersion, sourceRenderer: ir.sourceRenderer, compilerVersion, partial,
    boards: ir.boards, responsive: ir.responsive, routes: ir.routes, overlays: ir.overlays, overlayActions: ir.overlayActions, flows: ir.flows,
    navigation: ir.interactions.length ? ir.interactions : undefined, sourceMap: Object.fromEntries(Object.entries(plan.sourceMap).sort(sortByKey)),
    features: [ir.routes ? 'explicit responsive page routes' : ir.responsive ? 'explicit responsive viewport mapping' : 'single captured viewport', 'editable React layers', 'CSS Modules', 'basic paint and geometry',
      ...plan.visualFeatures,
      ...(plan.usesFont ? ['uniform text with bundled Source Sans Pro Regular'] : []), ...(plan.images.length ? ['permission-confirmed local raster images'] : [])],
    assets: includedAssets,
    warnings: diagnostics.filter(diagnostic => diagnostic.severity === 'warning').map(diagnostic => diagnostic.code),
  }));
  files.set('export-diagnostics.json', json({ partial, diagnostics }));
  if (ir.routes) files.set('HOSTING.md', '# Hosting the routed application\n\nServe `dist/` from the origin root. Serve existing built assets directly and fall back to `index.html` for document paths such as `/destinations/alpine`. Vite dev and preview provide this SPA fallback locally. Do not redirect a document URL to `/` on refresh; the client router selects the explicitly configured page from the original path. Unknown client routes display a not-found view. No backend or hosting dependency is included.\n');
  validateFiles(files);
  return { files, diagnostics, partial, blocked };
}

const directories = ['src/assets', 'src/components', 'src/pages', 'src/styles'];
const maxArchiveBytes = limits.totalAssetBytes + 4 * 1024 * 1024;

function validateFiles(files: ReadonlyMap<string, FileData>) {
  if (files.size > 2048) throw new Error('The project exceeds the archive entry limit.');
  const allowedSegment = /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/;
  const windowsReserved = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
  const paths = new Map<string, string>();
  function claim(path: string, directory: boolean) {
    const key = path.toLowerCase();
    const spelling = directory ? `${path}/` : path;
    const seen = paths.get(key);
    if (seen !== undefined && (!directory || seen !== spelling)) throw new Error('The output contains an invalid or colliding path.');
    paths.set(key, spelling);
  }
  claim('src', true);
  for (const directory of directories) claim(directory, true);
  let size = 0;
  for (const [path, value] of files) {
    const parts = path.split('/');
    if (path.length > 200 || parts.some(part => !allowedSegment.test(part) || part.endsWith('.') || windowsReserved.test(part))) {
      throw new Error('The output contains an invalid or colliding path.');
    }
    for (let depth = 1; depth < parts.length; depth++) claim(parts.slice(0, depth).join('/'), true);
    claim(path, false);
    if (typeof value === 'string') {
      if (value.length > maxArchiveBytes - size) throw new Error('The project exceeds the archive size limit.');
      size += strToU8(value).byteLength;
    } else {
      if (!(value instanceof Uint8Array)) throw new Error('The archive contains invalid file data.');
      size += value.byteLength;
    }
    if (size > maxArchiveBytes) throw new Error('The project exceeds the archive size limit.');
  }
}

/** The ZIP is assembled entirely in memory, with fixed timestamps and stable order. */
export function buildZip(prepared: PreparedExport, acknowledgeWarnings: boolean): Uint8Array<ArrayBuffer> {
  if (prepared.blocked || prepared.diagnostics.some(diagnostic => diagnostic.severity === 'fatal')) {
    throw new Error('Resolve blocking findings before downloading.');
  }
  if (prepared.partial && !acknowledgeWarnings) throw new Error('Acknowledge the partial export findings first.');
  validateFiles(prepared.files);
  const entries: Zippable = Object.create(null) as Zippable;
  const mtime = new Date(2000, 0, 1);
  for (const directory of directories) {
    entries[`${directory}/`] = [new Uint8Array(), { mtime, attrs: 0x10 }];
  }
  for (const [path, value] of [...prepared.files].sort(sortByKey)) {
    entries[path] = [typeof value === 'string' ? strToU8(value) : value, { mtime }];
  }
  return Uint8Array.from(zipSync(entries, { level: 0, mtime }));
}
