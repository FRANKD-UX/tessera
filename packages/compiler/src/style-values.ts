export function observation<T>(field: { value: T } | { state: string } | undefined): T | undefined {
  return field && 'value' in field ? field.value : undefined;
}

export function stringLiteral(value: string) {
  return JSON.stringify(value).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
}

export function withOpacity(hex: string, opacity: number) {
  if (opacity === 1) return hex;
  const [r, g, b, a = 255] = hex.slice(1).match(/../g)!.map(pair => Number.parseInt(pair, 16));
  return `rgba(${r}, ${g}, ${b}, ${(a / 255) * opacity})`;
}

export function withTokenOpacity(color: string, opacity: number) {
  if (opacity === 1) return color;
  return color.startsWith('var(') ? `color-mix(in srgb, ${color} ${100 * opacity}%, transparent)` : withOpacity(color, opacity);
}
