// Penpot WebGL text edges blend closer to linear light; CSS normally blends in sRGB.
// Project the linear-light blend back onto the ink/background line. This changes only
// alpha coverage, preserving exact endpoint colors and transparency outside each glyph.
export function inkCoverage(ink: string, background: string) {
  if (!/^#[\da-f]{6}$/i.test(ink) || !/^#[\da-f]{6}$/i.test(background)) return undefined;
  const rgb = (value: string) => value.slice(1).match(/../g)!.map(pair => Number.parseInt(pair, 16));
  const linear = (value: number) => {
    const x = value / 255;
    return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
  };
  const srgb = (x: number) => 255 * (x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055);
  const front = rgb(ink), back = rgb(background);
  const span = front.map((value, i) => value - back[i]!);
  const squared = span.reduce((sum, value) => sum + value * value, 0);
  if (squared < 16 ** 2) return undefined;
  const frontLight = front.map(linear), backLight = back.map(linear);
  const table = Array.from({ length: 33 }, (_, i) => {
    if (i === 0 || i === 32) return i === 0 ? '0' : '1';
    const alpha = i / 32;
    const projection = span.reduce((sum, change, channel) => {
      const mixed = srgb(backLight[channel]! * (1 - alpha) + frontLight[channel]! * alpha);
      return sum + (mixed - back[channel]!) * change;
    }, 0);
    return Math.min(1, Math.max(0, projection / squared)).toFixed(6);
  });
  return { id: `tessera-ink-${ink.slice(1).toLowerCase()}-${background.slice(1).toLowerCase()}`, table: table.join(' ') };
}

export function inkFilterModule(filters: ReadonlyMap<string, string>) {
  return `// Alpha-only filters for verified opaque ink/backdrop pairs.\nexport function InkFilters() {\n  return <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>\n    <defs>\n${[...filters].map(([id, table]) =>
    `      <filter id="${id}" colorInterpolationFilters="sRGB"><feComponentTransfer><feFuncA type="table" tableValues="${table}" /></feComponentTransfer></filter>`).join('\n')}\n    </defs>\n  </svg>;\n}\n`;
}
