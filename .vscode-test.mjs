import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig } from '@vscode/test-cli';

const common = { version: '1.90.0', mocha: { ui: 'tdd', timeout: 20000 } };

// A workspace whose settings export to a folder outside it.
const workspaceFolder = path.join(mkdtempSync(path.join(tmpdir(), 'md-tool-ws-')), 'project');
mkdirSync(path.join(workspaceFolder, '.vscode'), { recursive: true });
writeFileSync(path.join(workspaceFolder, 'doc.md'), '# Doc\n');
writeFileSync(
  path.join(workspaceFolder, '.vscode', 'settings.json'),
  JSON.stringify({ 'mdTool.export.outputDir': '../outside' }),
);

export default defineConfig([
  { ...common, label: 'main', files: 'out/integration/*.test.js' },
  { ...common, label: 'workspace', files: 'out/integration/workspace/*.test.js', workspaceFolder },
]);
