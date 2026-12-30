export function navigate(to: string) {
  if (to !== window.location.pathname + window.location.hash) {
    window.history.pushState(null, '', to);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export type SitePage = 'home' | 'services' | 'shop' | 'faq' | 'admin' | 'landing' | 'area' | 'telugu';

export const LANDING_SLUGS = new Set([
  '/bridal-makeup-tanuku',
  '/herbal-facials-tanuku',
  '/hair-care-spa-tanuku',
  '/threading-waxing-tanuku',
]);

export const AREA_SLUGS = new Set([
  '/areas/tadepalligudem',
  '/areas/attili',
  '/areas/peravali',
  '/areas/velpur-road',
]);

export const TELUGU_SLUGS = new Set(['/te', '/te/bridal', '/te/services']);

export function pageFromPath(path: string): SitePage {
  if (path === '/owner' || path.startsWith('/owner/') || path === '/admin' || path.startsWith('/admin/')) {
    return 'admin';
  }
  if (TELUGU_SLUGS.has(path)) return 'telugu';
  if (AREA_SLUGS.has(path)) return 'area';
  if (LANDING_SLUGS.has(path)) return 'landing';
  if (path === '/services' || path === '/combos' || path === '/bridal') return 'services';
  if (path === '/shop') return 'shop';
  if (path === '/faq') return 'faq';
  return 'home';
}
