// Generated only for advanced text. Read the first CSS line baseline once the local faces load.
// Relative positioning keeps native wrapping in the DOM without moving the authored layer box.
export const textFlowComponent = `import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';

export function TextFlow({ children, className, baseline }: { children: ReactNode; className: string; baseline?: number }) {
  const flow = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (baseline === undefined) return;
    const target = baseline;
    const body = flow.current;
    const layer = body?.parentElement;
    const marker = body?.querySelector('[data-text-baseline]');
    if (!body || !layer || !marker) return;
    let active = true;
    function align() {
      if (!active || !body || !layer || !marker) return;
      body.style.setProperty('--tessera-flow-shift', '0px');
      const browserBaseline = marker.getBoundingClientRect().top - layer.getBoundingClientRect().top;
      body.style.setProperty('--tessera-flow-shift', (target - browserBaseline) + 'px');
    }
    align();
    void document.fonts.ready.then(align);
    const observer = new ResizeObserver(align);
    observer.observe(body);
    return () => { active = false; observer.disconnect(); };
  }, [baseline]);
  return <div className={className} ref={flow}>{children}</div>;
}
`;
