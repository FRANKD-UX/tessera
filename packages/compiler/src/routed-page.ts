import type { RouteConfiguration } from '@tessera/ir';
import { stringLiteral } from './style-values';
import type { resolveDelays } from './navigation';

export function routedPage(routes: RouteConfiguration, views: string[], imports: string, gradients: boolean, overlays = false,
  motion?: { delays: ReturnType<typeof resolveDelays> }) {
  const css: string[] = [];
  const canvases: string[] = [];
  let offset = 0;
  const pages = routes.pages.map((page, index) => {
    const viewports = page.viewports.map(({ role, minWidth, boardId }, i) => {
      const next = page.viewports[i + 1]?.minWidth;
      const query = [minWidth ? `(width >= ${minWidth}px)` : '', next ? `(width < ${next}px)` : ''].filter(Boolean).join(' and ');
      const key = `page${index}${role}`;
      const canvas = `Canvas${offset}`;
      canvases.push(`function ${canvas}() {\n${views[offset++]}\n}`);
      css.push(`.${key} {\n  display: none;\n  inline-size: 100%;\n  min-inline-size: 0;\n}\n@media ${query} {\n  .${key} { display: block; }\n}`);
      const delayed = motion?.delays.get(boardId);
      return `{ role: ${stringLiteral(role)}, query: ${stringLiteral(query)}, Canvas: ${canvas}, className: styles.${key}${motion?.delays.size
        ? `, delayed: ${delayed ? JSON.stringify(delayed) : 'undefined'} as Delayed | undefined` : ''} }`;
    });
    return `  { path: ${stringLiteral(page.path)}, title: ${stringLiteral(page.name)}, viewports: [${viewports.join(', ')}] },`;
  });
  if (motion) css.push(`.motionStage { position: relative; }\n.motionStage[data-route-transition] { overflow: clip; isolation: isolate; }\n.motionIncoming { position: relative; z-index: 1; }\n.motionStage[data-route-preparing] .motionIncoming { opacity: 0; }\n.motionOutgoing { position: absolute; inset: 0; pointer-events: none; }`);
  const source = `import { useEffect, useSyncExternalStore${gradients ? ', useId' : ''}${motion ? ', useLayoutEffect, useRef, useState' : ''} } from 'react';
import { NavigationTarget, usePath${motion ? ', routeMotion, completeRouteMotion' : ''}${motion?.delays.size ? ', navigate' : ''} } from '../navigation';
${motion ? "import { animateRoute, canAnimate } from '../motion';\nimport type { RouteMotion } from '../navigation';" : ''}
${imports}
${motion?.delays.size ? "type Delayed = { href: string; delay: number; preserveScroll?: boolean; animation?: RouteMotion['animation'] };" : ''}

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

function PageViewport({ page${motion ? ', request' : ''} }: { page: LogicalPage${motion ? '; request?: RouteMotion' : ''} }) {
  const index = useSyncExternalStore(subscribeViewport, () => page.viewports.findIndex(view => queries.get(view.query)?.matches));
  const { role, Canvas, className${motion?.delays.size ? ', delayed' : ''} } = page.viewports[index < 0 ? 0 : index]!;
${motion?.delays.size ? `  useEffect(() => {
    if (!delayed) return;
    const timer = window.setTimeout(() => navigate(delayed.href, delayed.preserveScroll, delayed.animation), delayed.delay);
    return () => window.clearTimeout(timer);
  }, [delayed, role]);` : ''}
${motion ? `  const initial = useRef({ request, role }).current;
  const [finished, finish] = useState(false);
  const incoming = useRef<HTMLDivElement>(null), outgoing = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);
  const active = initial.request;
  const Outgoing = !finished && active && role === initial.role && canAnimate(active.animation)
    ? pages.find(item => item.path === active.from)?.viewports.find(view => view.role === role)?.Canvas : undefined;
  useLayoutEffect(() => {
    if (!active) return;
    const entry = incoming.current, exit = outgoing.current, wrapper = stage.current;
    if (!Outgoing || !entry || !exit || !wrapper) { completeRouteMotion(active); if (!finished) finish(true); return; }
    wrapper.style.minBlockSize = Math.max(entry.offsetHeight, exit.firstElementChild?.getBoundingClientRect().height ?? 0) + 'px';
    // Measure the actual outgoing content, rather than the absolutely positioned surface's stretched height.
    exit.style.bottom = 'auto';
    // Keep the outgoing paint while the two surfaces' local images decode. Do not spend
    // any of the authored animation duration loading or first decoding those assets.
    wrapper.dataset.routePreparing = 'true';
    let disposed = false, scheduled = 0;
    let cancel: (() => void) | undefined;
    const images = [...entry.querySelectorAll('img'), ...exit.querySelectorAll('img')];
    void Promise.allSettled([document.fonts.ready, ...images.map(image => image.decode())]).then(() => {
      if (disposed) return;
      scheduled = requestAnimationFrame(() => {
        delete wrapper.dataset.routePreparing;
        cancel = animateRoute(active.animation, entry, exit, () => {
          exit.hidden = true;
          completeRouteMotion(active);
          finish(true);
        });
      });
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(scheduled);
      cancel?.();
      delete wrapper.dataset.routePreparing;
      wrapper.style.minBlockSize = '';
      exit.style.bottom = '';
      completeRouteMotion(active);
    };
  }, [active, Outgoing, finished]);
  return <div className={className} data-viewport-layout={role} data-logical-page={page.path}>
    <div ref={stage} className={styles.motionStage} data-route-transition={Outgoing ? 'true' : undefined}>
      <div ref={incoming} className={styles.motionIncoming} data-motion-surface={Outgoing ? 'incoming' : undefined}>${overlays
        ? '<OverlayScope key={role}><Canvas /></OverlayScope>' : '<Canvas />'}</div>
      {Outgoing && <div ref={outgoing} className={styles.motionOutgoing} data-motion-surface="outgoing" inert aria-hidden="true"
        style={{ zIndex: active?.animation.type === 'slide' && active.animation.way === 'out' ? 2 : 0 }}><Outgoing /></div>}
    </div>
  </div>;` : `  return <div className={className} data-viewport-layout={role} data-logical-page={page.path}>${overlays
      ? '<OverlayScope key={page.path + role}><Canvas /></OverlayScope>' : '<Canvas />'}</div>;`}
}

export default function BoardPage() {
  const path = usePath();
  const page = pages.find(item => item.path === path);
  useEffect(() => { document.title = page?.title ?? 'Page not found'; }, [page]);
  if (page) return <PageViewport page={page}${motion ? ' key={path} request={routeMotion(path)}' : ''} />;
  return <main data-route-not-found="true"><h1>Page not found</h1><p>This address is not one of the exported pages.</p>
    <NavigationTarget action={{ kind: 'internal', href: ${stringLiteral(routes.landing)} }}>Go to the landing page</NavigationTarget>
  </main>;
}
`;
  return { source, css: css.join('\n\n') };
}
