import { describe, expect, it } from 'vitest';
import { linkTarget } from '../../src/core/linkTarget';

describe('linkTarget', () => {
  it('opens web and mail links outside', () => {
    for (const url of ['https://example.com/a', 'HTTP://example.com', 'mailto:a@example.com']) {
      expect(linkTarget(url)).toEqual({ kind: 'external', url });
    }
  });

  it('treats //host as a web link, not as a network file', () => {
    expect(linkTarget('//example.com/a')).toEqual({
      kind: 'external',
      url: 'https://example.com/a',
    });
  });

  it('opens local files', () => {
    for (const url of ['file:///c:/docs/a.md', 'file:///home/me/a%20b.md']) {
      expect(linkTarget(url)).toEqual({ kind: 'file', url });
    }
  });

  it('blocks files on servers, however they are written', () => {
    for (const url of [
      'file://server/share/a.md',
      'FILE://server/share/a.md',
      'file:////server/share/a.md',
      'file:\\\\server\\share\\a.md',
      'file:///%5C%5Cserver/share/a.md',
      'file:///%2Fserver/share/a.md',
      'file:///%zz',
    ]) {
      expect(linkTarget(url), url).toEqual({ kind: 'blocked' });
    }
  });

  it('blocks other schemes', () => {
    for (const url of ['command:workbench.action.quit', 'javascript:alert(1)', 'vscode://x/y']) {
      expect(linkTarget(url), url).toEqual({ kind: 'blocked' });
    }
  });

  it('leaves paths and anchors to the document', () => {
    for (const href of ['docs/a.md', '../b.md#part', '/root.md', '#part']) {
      expect(linkTarget(href), href).toEqual({ kind: 'relative' });
    }
  });
});
