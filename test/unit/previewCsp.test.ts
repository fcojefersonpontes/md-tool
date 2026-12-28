import { describe, expect, it } from 'vitest';
import { buildPreviewCsp } from '../../src/core/previewCsp';

describe('buildPreviewCsp', () => {
  const source = 'vscode-webview://abc';
  const nonce = 'N0NCE';

  it('allows remote images only when the workspace is trusted', () => {
    expect(buildPreviewCsp(source, nonce, true)).toContain(`img-src ${source} https: data:`);
    const untrusted = buildPreviewCsp(source, nonce, false);
    expect(untrusted).toContain(`img-src ${source} data:`);
    expect(untrusted).not.toContain('https:');
  });

  it('keeps inline/data images and the extension source in both modes', () => {
    for (const trusted of [true, false]) {
      const csp = buildPreviewCsp(source, nonce, trusted);
      expect(csp).toContain(`img-src ${source}`);
      expect(csp).toContain('data:');
    }
  });

  it('denies everything by default and runs scripts only with the nonce', () => {
    const csp = buildPreviewCsp(source, nonce, true);
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain(`script-src 'nonce-${nonce}'`);
    // No general script source, so inline/remote scripts cannot run.
    expect(csp).not.toMatch(/script-src[^;]*https:/);
  });
});
