/** What clicking a link of a document may do. */
export type LinkTarget =
  /** Opened outside VS Code (web pages and e-mail). */
  | { kind: 'external'; url: string }
  /** A `file:` URL on this computer, opened in VS Code. */
  | { kind: 'file'; url: string }
  /** A path relative to the document, or an anchor. */
  | { kind: 'relative' }
  /** Not opened: other schemes, and files on network servers. */
  | { kind: 'blocked' };

export function linkTarget(href: string): LinkTarget {
  // `//host/page` is a web link without its scheme. As a file, it would name a server.
  if (href.startsWith('//')) return { kind: 'external', url: `https:${href}` };
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(href)?.[1].toLowerCase();
  if (!scheme) return { kind: 'relative' };
  if (scheme === 'http' || scheme === 'https' || scheme === 'mailto') {
    return { kind: 'external', url: href };
  }
  if (scheme === 'file' && isLocalFile(href)) return { kind: 'file', url: href };
  return { kind: 'blocked' };
}

/** False for `file://server/share` and its variants, which make Windows contact the server. */
function isLocalFile(href: string): boolean {
  try {
    const url = new URL(href);
    const path = decodeURIComponent(url.pathname).replace(/\\/g, '/');
    return !url.hostname && !path.startsWith('//');
  } catch {
    return false;
  }
}
