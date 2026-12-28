/**
 * Content-Security-Policy for the preview webview. Scripts run only with the nonce,
 * everything else is denied by default. Remote (`https:`) images are allowed only when
 * the workspace is trusted: otherwise opening the preview of an untrusted document would
 * reveal the reader's IP and the time to whatever server the images name.
 */
export function buildPreviewCsp(
  cspSource: string,
  nonce: string,
  allowRemoteImages: boolean,
): string {
  const img = allowRemoteImages ? `${cspSource} https: data:` : `${cspSource} data:`;
  return [
    "default-src 'none'",
    `img-src ${img}`,
    `style-src ${cspSource} 'unsafe-inline'`,
    `font-src ${cspSource}`,
    `script-src 'nonce-${nonce}'`,
  ].join('; ');
}
