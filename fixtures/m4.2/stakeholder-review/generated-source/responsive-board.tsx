import { useSyncExternalStore } from 'react';
import styles from '../styles/responsive-board.module.css';
import { Layer39, Layer17, Layer14, Layer13, Layer12, Layer4, Layer1, Layer85, Layer63, Layer60, Layer59, Layer58, Layer51, Layer43, Layer132, Layer110, Layer107, Layer106, Layer105, Layer97, Layer89 } from '../components/layers';

function MobileCanvas() {
  return (
    <main className={styles.layer0} data-source-id="node:034fec5f-a6df-812c-8009-279bc2b90bde:034fec5f-a6df-812c-8009-279bc2b90bdf:a942958c-03b5-8075-8009-279cf426853b">
      <Layer1 />
      <Layer4 />
      <Layer12 />
      <Layer13 />
      <Layer14 />
      <Layer17 />
      <Layer39 />
    </main>
  );
}

function TabletCanvas() {
  return (
    <main className={styles.layer42} data-source-id="node:034fec5f-a6df-812c-8009-279bc2b90bde:034fec5f-a6df-812c-8009-279bc2b90bdf:a942958c-03b5-8075-8009-279cd5f73ac7">
      <Layer43 />
      <Layer51 />
      <Layer58 />
      <Layer59 />
      <Layer60 />
      <Layer63 />
      <Layer85 />
    </main>
  );
}

function DesktopCanvas() {
  return (
    <main className={styles.layer88} data-source-id="node:034fec5f-a6df-812c-8009-279bc2b90bde:034fec5f-a6df-812c-8009-279bc2b90bdf:a942958c-03b5-8075-8009-279cc4bf3b8a">
      <Layer89 />
      <Layer97 />
      <Layer105 />
      <Layer106 />
      <Layer107 />
      <Layer110 />
      <Layer132 />
    </main>
  );
}

const ranges = [
  { role: "mobile", query: "(width \u003c 768px)" },
  { role: "tablet", query: "(width >= 768px) and (width \u003c 1200px)" },
  { role: "desktop", query: "(width >= 1200px)" },
] as const;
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
    case "mobile": return <div className={styles.viewportMobile} data-viewport-layout="mobile"><MobileCanvas /></div>;
    case "tablet": return <div className={styles.viewportTablet} data-viewport-layout="tablet"><TabletCanvas /></div>;
    case "desktop": return <div className={styles.viewportDesktop} data-viewport-layout="desktop"><DesktopCanvas /></div>;
  }
}
