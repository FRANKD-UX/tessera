import styles from '../styles/routed-pages.module.css';
import { Layer136, Layer135, Layer134, Layer133, Layer141, Layer140, Layer139, Layer138, Layer146, Layer145, Layer144, Layer143, Layer153, Layer152, Layer151, Layer150, Layer149, Layer148, Layer159, Layer158, Layer157, Layer156, Layer155, Layer164, Layer163, Layer162, Layer161 } from '../components/layers';

function Overlay0() {
  return (
    <div className={styles.layer132} data-source-id="node:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd52c6ab4a">
      <Layer133 />
      <Layer134 />
      <Layer135 />
      <Layer136 />
    </div>
  );
}

function Overlay1() {
  return (
    <div className={styles.layer137} data-source-id="node:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd546bbf2f">
      <Layer138 />
      <Layer139 />
      <Layer140 />
      <Layer141 />
    </div>
  );
}

function Overlay2() {
  return (
    <div className={styles.layer142} data-source-id="node:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd5578fc03">
      <Layer143 />
      <Layer144 />
      <Layer145 />
      <Layer146 />
    </div>
  );
}

function Overlay3() {
  return (
    <div className={styles.layer147} data-source-id="node:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd57881306">
      <Layer148 />
      <Layer149 />
      <Layer150 />
      <Layer151 />
      <Layer152 />
      <Layer153 />
    </div>
  );
}

function Overlay4() {
  return (
    <div className={styles.layer154} data-source-id="node:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd5c640e6b">
      <Layer155 />
      <Layer156 />
      <Layer157 />
      <Layer158 />
      <Layer159 />
    </div>
  );
}

function Overlay5() {
  return (
    <div className={styles.layer160} data-source-id="node:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd605434bd">
      <Layer161 />
      <Layer162 />
      <Layer163 />
      <Layer164 />
    </div>
  );
}

export const overlayBoards = new Map([
  ["board:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd52c6ab4a", { name: "Collection navigation", width: 283.99999141693115, height: 143.00000741305183, modal: true, Canvas: Overlay0 }],
  ["board:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd546bbf2f", { name: "Product image preview", width: 283.99999141693115, height: 362.00002236719513, modal: true, Canvas: Overlay1 }],
  ["board:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd5578fc03", { name: "Material and care", width: 283.99999141693115, height: 143.00000741305183, modal: false, Canvas: Overlay2 }],
  ["board:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd57881306", { name: "Size guide", width: 283.99999141693115, height: 199.00001042860538, modal: true, Canvas: Overlay3 }],
  ["board:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd5c640e6b", { name: "Shop by category", width: 283.99999141693115, height: 171.00000087420142, modal: false, Canvas: Overlay4 }],
  ["board:034fec5f-a6df-812c-8009-27bb2661676c:034fec5f-a6df-812c-8009-27bb2661676d:934ea83c-b51f-80b1-8009-27bd605434bd", { name: "Shopping bag preview", width: 283.99999141693115, height: 143.0000074130519, modal: false, Canvas: Overlay5 }],
]);
