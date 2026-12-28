import * as vscode from 'vscode';
import { fetchRemoteImage } from '../core/net/remoteImage';
import { resolveLocalResource } from './exportContext';

/**
 * Reads the bytes of an image `src` as written in a document: a path relative to
 * it, an http(s) URL or a data URI. `undefined` when missing or unreadable.
 */
export async function loadImageData(
  document: vscode.Uri,
  src: string,
  signal: AbortSignal,
): Promise<Uint8Array | undefined> {
  try {
    const dataUri = /^data:[^,]*;base64,(.*)$/is.exec(src);
    if (dataUri) return Buffer.from(dataUri[1], 'base64');
    if (/^data:[^,]*,(.*)$/is.test(src)) {
      return Buffer.from(decodeURIComponent(src.slice(src.indexOf(',') + 1)), 'utf8');
    }

    if (/^https?:\/\//i.test(src)) return await fetchRemoteImage(src, signal);

    const local = resolveLocalResource(document, src);
    return local ? await vscode.workspace.fs.readFile(local.uri) : undefined;
  } catch {
    if (signal.aborted) throw signal.reason;
    return undefined; // the alt text is used instead
  }
}
