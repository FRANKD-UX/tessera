import type { RouteConfiguration } from '@tessera/ir';
import { stringLiteral } from './style-values';

export function routedPage(routes: RouteConfiguration, views: string[], imports: string, gradients: boolean, overlays = false) {
  const css: string[] = [];
  const canvases: string[] = [];
  let offset = 0;
  const pages = routes.pages.map((page, index) => {
    const viewports = page.viewports.map(({ role, minWidth }, i) => {
      const next = page.viewports[i + 1]?.minWidth;
      const query = [minWidth ? `(width >= ${minWidth}px)` : '', next ? `(width < ${next}px)` : ''].filter(Boolean).join(' and ');
      const key = `page${index}${role}`;
      const canvas = `Canvas${offset}`;
      canvases.push(`function ${canvas}() {\n${views[offset++]}\n}`);
      css.push(`.${key} {\n  display: none;\n  inline-size: 100%;\n  min-inline-size: 0;\n}\n@media ${query} {\n  .${key} { display: block; }\n}`);
      return `{ role: ${stringLiteral(role)}, query: ${stringLiteral(query)}, Canvas: ${canvas}, className: styles.${key} }`;
    });
    return `  { path: ${stringLiteral(page.path)}, title: ${stringLiteral(page.name)}, viewports: [${viewports.join(', ')}] },`;
  });
  const source = `import { useEffect, useSyncExternalStore${gradients ? ', useId' : ''} } from 'react';
import { NavigationTarget, usePath } from '../navigation';
${imports}

${canvases.join('\n\n')}

const pages = [
${pages.join('\n')}
];
type LogicalPage = typeof pages[number];
const queries = new Map(pages.flatMap(page => page.viewports.map(view => [view.query, window.matchMedia(view.query)] as const)));

function subscribeViewport(update: () => void) {
  for (const query of queries.values()) query.addEventListener('change', update);
  return () => { for (const query of queries.values()) query.removeEventListener('change', update); };
}

function PageViewport({ page }: { page: LogicalPage }) {
  const index = useSyncExternalStore(subscribeViewport, () => page.viewports.findIndex(view => queries.get(view.query)?.matches));
  const { role, Canvas, className } = page.viewports[index < 0 ? 0 : index]!;
  return <div className={className} data-viewport-layout={role} data-logical-page={page.path}>${overlays
    ? '<OverlayScope key={page.path + role}><Canvas /></OverlayScope>' : '<Canvas />'}</div>;
}

export default function BoardPage() {
  const path = usePath();
  const page = pages.find(item => item.path === path);
  useEffect(() => { document.title = page?.title ?? 'Page not found'; }, [page]);
  if (page) return <PageViewport page={page} />;
  return <main data-route-not-found="true"><h1>Page not found</h1><p>This address is not one of the exported pages.</p>
    <NavigationTarget action={{ kind: 'internal', href: ${stringLiteral(routes.landing)} }}>Go to the landing page</NavigationTarget>
  </main>;
}
`;
  return { source, css: css.join('\n\n') };
}
