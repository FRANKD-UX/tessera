export const routes = [
  { key: 'home', title: 'Home', path: '/' },
  { key: 'work', title: 'Work', path: '/work' },
  { key: 'case', title: 'Fieldwork Index', path: '/work/fieldwork' },
  { key: 'services', title: 'Services', path: '/services' },
  { key: 'about', title: 'About', path: '/about' },
];
export const roles = ['mobile', 'tablet', 'desktop'];
export const widths = { mobile: 390, tablet: 768, desktop: 1280 };
export const overlays = [
  { key: 'menu', name: 'Studio navigation', mode: 'modal' },
  { key: 'preview', name: 'Project image preview', mode: 'modal' },
  { key: 'information', name: 'Project information', mode: 'modal' },
  { key: 'service', name: 'Service details', mode: 'nonmodal' },
];
export const pathFor = key => routes.find(route => route.key === key.split('-')[0]).path;
export const cases = [
  { key: 'home-dissolve', from: 'home-desktop', to: 'work-desktop', name: 'Explore work', tracks: 2, frames: true },
  { key: 'work-push', from: 'work-tablet', to: 'case-tablet', name: 'Fieldwork Index', tracks: 2, frames: true },
  { key: 'menu-slide', from: 'home-mobile', to: 'menu', name: 'Menu', tracks: 1, frames: true },
  { key: 'preview-open', from: 'case-tablet', to: 'preview', name: 'View project image', tracks: 1 },
  { key: 'nested-slide', from: 'case-desktop', setup: 'preview', to: 'information', name: 'Project information', tracks: 1, frames: true },
  { key: 'preview-close', from: 'case-tablet', setup: 'preview', to: 'preview', name: 'Close image', close: true, tracks: 1, frames: true },
  { key: 'case-services', from: 'case-desktop', to: 'services-desktop', name: 'Studio services', tracks: 1 },
  { key: 'service-popover', from: 'services-desktop', to: 'service', name: 'Service details', tracks: 0 },
];
