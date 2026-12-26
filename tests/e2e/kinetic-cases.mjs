export const pages = [{ key: 'studio', name: 'KINETIC', path: '/' }, { key: 'concept', name: 'K1 Concept', path: '/concept' }];
export const roles = ['mobile', 'tablet', 'desktop'];
export const widths = { mobile: 390, tablet: 768, desktop: 1280 };
export const overlayTargets = [
  { key: 'menu', name: 'Studio navigation' }, { key: 'preview', name: 'Vehicle preview' }, { key: 'power', name: 'Energy architecture' },
];
export const cases = [
  { key: 'route-dissolve', board: 'studio-desktop', source: 'Concept call to action', label: 'Explore the K1 concept', target: 'concept-desktop', tracks: 2 },
  { key: 'route-push', board: 'studio-tablet', source: 'Primary navigation', label: 'K1 concept', target: 'concept-tablet', tracks: 2 },
  { key: 'route-slide-in', board: 'concept-tablet', source: 'Primary navigation', label: 'The studio', target: 'studio-tablet', tracks: 2 },
  { key: 'route-slide-out', board: 'concept-desktop', source: 'Wordmark', label: 'KINETIC', target: 'studio-desktop', tracks: 2 },
  { key: 'menu-slide', board: 'studio-mobile', source: 'Primary navigation', label: 'Menu', target: 'menu', tracks: 1 },
  { key: 'preview-dissolve', board: 'concept-tablet', source: 'View angle', label: 'View vehicle angle', target: 'preview', tracks: 1 },
  { key: 'preview-close', board: 'concept-tablet', setup: 'preview', source: 'Panel close', label: 'Close preview', target: 'preview', close: true, tracks: 1 },
  { key: 'nested-slide', board: 'concept-desktop', setup: 'preview', source: 'Energy profile', label: 'Energy profile', target: 'power', tracks: 1 },
  { key: 'power-close', board: 'concept-mobile', setup: 'power', source: 'Panel close', label: 'Close powertrain', target: 'power', close: true, tracks: 1 },
];
