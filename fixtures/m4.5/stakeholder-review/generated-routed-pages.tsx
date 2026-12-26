import { useEffect, useSyncExternalStore, useLayoutEffect, useRef, useState } from 'react';
import { NavigationTarget, usePath, routeMotion, completeRouteMotion } from '../navigation';
import { animateRoute, canAnimate } from '../motion';
import type { RouteMotion } from '../navigation';
import styles from '../styles/routed-pages.module.css';
import { Layer18, Layer11, Layer10, Layer9, Layer8, Layer7, Layer6, Layer5, Layer1, Layer37, Layer30, Layer29, Layer28, Layer27, Layer26, Layer25, Layer24, Layer20, Layer56, Layer49, Layer48, Layer47, Layer46, Layer45, Layer44, Layer43, Layer39, Layer78, Layer71, Layer63, Layer62, Layer58, Layer100, Layer93, Layer85, Layer84, Layer80, Layer122, Layer115, Layer107, Layer106, Layer102 } from '../components/layers';
import { OverlayScope } from '../overlays';


function Canvas0() {
  return (
    <main className={styles.layer0} data-source-id="node:2d7efa44-39d6-809d-8009-27d78234cf72:2d7efa44-39d6-809d-8009-27d78234cf73:dc538b05-6e08-80c4-8009-27d856b2b59b">
      <Layer1 />
      <Layer5 />
      <Layer6 />
      <Layer7 />
      <Layer8 />
      <Layer9 />
      <Layer10 />
      <Layer11 />
      <Layer18 />
    </main>
  );
}

function Canvas1() {
  return (
    <main className={styles.layer19} data-source-id="node:2d7efa44-39d6-809d-8009-27d78234cf72:2d7efa44-39d6-809d-8009-27d78234cf73:dc538b05-6e08-80c4-8009-27d85242f305">
      <Layer20 />
      <Layer24 />
      <Layer25 />
      <Layer26 />
      <Layer27 />
      <Layer28 />
      <Layer29 />
      <Layer30 />
      <Layer37 />
    </main>
  );
}

function Canvas2() {
  return (
    <main className={styles.layer38} data-source-id="node:2d7efa44-39d6-809d-8009-27d78234cf72:2d7efa44-39d6-809d-8009-27d78234cf73:dc538b05-6e08-80c4-8009-27d84b26eda8">
      <Layer39 />
      <Layer43 />
      <Layer44 />
      <Layer45 />
      <Layer46 />
      <Layer47 />
      <Layer48 />
      <Layer49 />
      <Layer56 />
    </main>
  );
}

function Canvas3() {
  return (
    <main className={styles.layer57} data-source-id="node:2d7efa44-39d6-809d-8009-27d78234cf72:2d7efa44-39d6-809d-8009-27d78234cf73:dc538b05-6e08-80c4-8009-27d86c87b3d8">
      <Layer58 />
      <Layer62 />
      <Layer63 />
      <Layer71 />
      <Layer78 />
    </main>
  );
}

function Canvas4() {
  return (
    <main className={styles.layer79} data-source-id="node:2d7efa44-39d6-809d-8009-27d78234cf72:2d7efa44-39d6-809d-8009-27d78234cf73:dc538b05-6e08-80c4-8009-27d8657350ca">
      <Layer80 />
      <Layer84 />
      <Layer85 />
      <Layer93 />
      <Layer100 />
    </main>
  );
}

function Canvas5() {
  return (
    <main className={styles.layer101} data-source-id="node:2d7efa44-39d6-809d-8009-27d78234cf72:2d7efa44-39d6-809d-8009-27d78234cf73:dc538b05-6e08-80c4-8009-27d85d9ead68">
      <Layer102 />
      <Layer106 />
      <Layer107 />
      <Layer115 />
      <Layer122 />
    </main>
  );
}

const pages = [
  { path: "/", title: "KINETIC", viewports: [{ role: "mobile", query: "(width \u003c 768px)", Canvas: Canvas0, className: styles.page0mobile }, { role: "tablet", query: "(width >= 768px) and (width \u003c 1200px)", Canvas: Canvas1, className: styles.page0tablet }, { role: "desktop", query: "(width >= 1200px)", Canvas: Canvas2, className: styles.page0desktop }] },
  { path: "/concept", title: "K1 Concept", viewports: [{ role: "mobile", query: "(width \u003c 768px)", Canvas: Canvas3, className: styles.page1mobile }, { role: "tablet", query: "(width >= 768px) and (width \u003c 1200px)", Canvas: Canvas4, className: styles.page1tablet }, { role: "desktop", query: "(width >= 1200px)", Canvas: Canvas5, className: styles.page1desktop }] },
];
type LogicalPage = typeof pages[number];
const queries = new Map(pages.flatMap(page => page.viewports.map(view => [view.query, window.matchMedia(view.query)] as const)));

function subscribeViewport(update: () => void) {
  for (const query of queries.values()) query.addEventListener('change', update);
  return () => { for (const query of queries.values()) query.removeEventListener('change', update); };
}

function PageViewport({ page, request }: { page: LogicalPage; request?: RouteMotion }) {
  const index = useSyncExternalStore(subscribeViewport, () => page.viewports.findIndex(view => queries.get(view.query)?.matches));
  const { role, Canvas, className } = page.viewports[index < 0 ? 0 : index]!;

  const initial = useRef({ request, role }).current;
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
    const cancel = animateRoute(active.animation, entry, exit, () => {
      exit.hidden = true;
      completeRouteMotion(active);
      finish(true);
    });
    return () => { cancel(); wrapper.style.minBlockSize = ''; exit.style.bottom = ''; completeRouteMotion(active); };
  }, [active, Outgoing, finished]);
  return <div className={className} data-viewport-layout={role} data-logical-page={page.path}>
    <div ref={stage} className={styles.motionStage} data-route-transition={Outgoing ? 'true' : undefined}>
      <div ref={incoming} className={styles.motionIncoming} data-motion-surface={Outgoing ? 'incoming' : undefined}><OverlayScope key={role}><Canvas /></OverlayScope></div>
      {Outgoing && <div ref={outgoing} className={styles.motionOutgoing} data-motion-surface="outgoing" inert aria-hidden="true"
        style={{ zIndex: active?.animation.type === 'slide' && active.animation.way === 'out' ? 2 : 0 }}><Outgoing /></div>}
    </div>
  </div>;
}

export default function BoardPage() {
  const path = usePath();
  const page = pages.find(item => item.path === path);
  useEffect(() => { document.title = page?.title ?? 'Page not found'; }, [page]);
  if (page) return <PageViewport page={page} key={path} request={routeMotion(path)} />;
  return <main data-route-not-found="true"><h1>Page not found</h1><p>This address is not one of the exported pages.</p>
    <NavigationTarget action={{ kind: 'internal', href: "/" }}>Go to the landing page</NavigationTarget>
  </main>;
}
