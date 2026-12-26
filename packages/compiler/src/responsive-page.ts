import type { ResponsiveMapping } from '@tessera/ir';
import { stringLiteral } from './style-values';

export function responsivePage(mapping: ResponsiveMapping, views: string[], imports: string, gradients: boolean, overlays = false) {
  const ranges = mapping.map(({ role, minWidth }, index) => {
    const next = mapping[index + 1]?.minWidth;
    const query = [minWidth ? `(width >= ${minWidth}px)` : '', next ? `(width < ${next}px)` : ''].filter(Boolean).join(' and ');
    const name = role[0]!.toUpperCase() + role.slice(1);
    return { role, name, query };
  });
  const css = ranges.flatMap(({ name, query }) => [
    `.viewport${name} {\n  display: none;\n  inline-size: 100%;\n  min-inline-size: 0;\n}`,
    `@media ${query} {\n  .viewport${name} { display: block; }\n}`,
  ]).join('\n\n');
  const entries = ranges.map(({ role, query }) => `  { role: ${stringLiteral(role)}, query: ${stringLiteral(query)} },`).join('\n');
  const components = ranges.map(({ name }, index) => `function ${name}Canvas() {\n${views[index]}\n}`).join('\n\n');
  const variants = ranges.map(({ role, name }) =>
    `    case ${stringLiteral(role)}: return <div className={styles.viewport${name}} data-viewport-layout=${stringLiteral(role)}>${overlays ? `<OverlayScope key=${stringLiteral(role)}><${name}Canvas /></OverlayScope>` : `<${name}Canvas />`}</div>;`).join('\n');
  const page = `import { useSyncExternalStore${gradients ? ', useId' : ''} } from 'react';\n${imports}\n\n${components}\n\nconst ranges = [\n${entries}\n] as const;
const queries = ranges.map(range => window.matchMedia(range.query));

function subscribe(update: () => void) {
  for (const query of queries) query.addEventListener('change', update);
  return () => { for (const query of queries) query.removeEventListener('change', update); };
}

function currentRange() {
  return ranges[queries.findIndex(query => query.matches)]?.role ?? 'mobile';
}

export default function BoardPage() {
  // Only the authored composition changes here; CSS owns placement and sizing.
  switch (useSyncExternalStore(subscribe, currentRange)) {
${variants}
  }
}\n`;
  return { page, css };
}
