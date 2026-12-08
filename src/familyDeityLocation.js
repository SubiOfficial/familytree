const GOOGLE_DOMAIN = /(?:^|\.)google\.(?:com(?:\.[a-z]{2})?|co\.[a-z]{2}|[a-z]{2})$/;

export function isGoogleMapsUrl(value) {
  if (typeof value !== 'string' || value.length > 2000) return false;

  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return false;

    const host = url.hostname.toLowerCase();
    if (host === 'maps.app.goo.gl') return url.pathname.length > 1 || url.search.length > 0;
    if (host === 'goo.gl') return /^\/maps(?:\/|$)/.test(url.pathname);
    if (!GOOGLE_DOMAIN.test(host)) return false;

    return /^\/maps(?:\/|$)/.test(url.pathname)
      || (host.startsWith('maps.google.') && ['q', 'query', 'll', 'daddr', 'destination', 'cid'].some(key => url.searchParams.has(key)));
  } catch {
    return false;
  }
}

export function isValidFamilyDeityLocation(location) {
  if (location === null) return true;
  if (!location || typeof location !== 'object' || Array.isArray(location)) return false;

  const validName = typeof location.name === 'string'
    && location.name.trim().length > 0
    && location.name.length <= 150;
  const validUrl = isGoogleMapsUrl(location.url);
  const validLegacyAddress = !Object.prototype.hasOwnProperty.call(location, 'url')
    && typeof location.address === 'string'
    && location.address.trim().length > 0
    && location.address.length <= 500;

  return validName && (validUrl || validLegacyAddress);
}

export function getFamilyDeityMapUrl(location) {
  if (isGoogleMapsUrl(location?.url)) return location.url.trim();
  if (typeof location?.address === 'string' && location.address.trim()) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.address.trim())}`;
  }
  return '';
}
