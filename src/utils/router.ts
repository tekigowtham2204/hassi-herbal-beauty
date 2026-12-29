export function navigate(to: string) {
  if (to !== window.location.pathname + window.location.hash) {
    window.history.pushState(null, '', to);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export type SitePage = 'home' | 'services' | 'shop' | 'faq';

export function pageFromPath(path: string): SitePage {
  if (path === '/services' || path === '/combos' || path === '/bridal') return 'services';
  if (path === '/shop') return 'shop';
  if (path === '/faq') return 'faq';
  return 'home';
}
