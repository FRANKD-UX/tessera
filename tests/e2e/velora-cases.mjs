export const pages = [
  { key: 'home', name: 'VELORA', path: '/' },
  { key: 'detail', name: 'The Atelier Jacket', path: '/atelier-jacket' },
];
export const roles = ['mobile', 'tablet', 'desktop'];
export const widths = { mobile: 390, tablet: 768, desktop: 1280 };
export const overlayTargets = [
  { key: 'menu', name: 'Collection navigation', mode: 'modal' },
  { key: 'preview', name: 'Product image preview', mode: 'modal' },
  { key: 'information', name: 'Material and care', mode: 'nonmodal' },
  { key: 'size', name: 'Size guide', mode: 'modal' },
  { key: 'categories', name: 'Shop by category', mode: 'nonmodal' },
  { key: 'bag', name: 'Shopping bag preview', mode: 'nonmodal' },
];
export const openCases = [
  { key: 'menu', board: 'home-mobile', target: 'menu', source: 'Category control', label: 'Menu' },
  { key: 'preview', board: 'detail-desktop', target: 'preview', source: 'Primary action', label: 'Enlarge product image' },
  { key: 'information', board: 'detail-tablet', target: 'information', source: 'Product information control', label: 'Material and care' },
  { key: 'size', board: 'detail-mobile', target: 'size', source: 'Size guide control', label: 'Size guide' },
  { key: 'categories', board: 'home-desktop', target: 'categories', source: 'Category control', label: 'Categories', hover: true },
  { key: 'bag', board: 'home-tablet', target: 'bag', source: 'Bag control', label: 'Bag (1)' },
  { key: 'nested', board: 'detail-desktop', target: 'preview', source: 'Primary action', label: 'Enlarge product image', nested: 'size' },
];
