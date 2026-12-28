import * as assert from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';

/** Runs in the workspace made by .vscode-test.mjs, whose settings export to `../outside`. */
suite('Export folder chosen by the workspace', () => {
  const folder = () => vscode.workspace.workspaceFolders![0].uri;
  const exportDoc = () =>
    vscode.commands.executeCommand<vscode.Uri | undefined>(
      'mdTool.exportRtf',
      vscode.Uri.joinPath(folder(), 'doc.md'),
    );

  test('asks before writing outside the workspace', async () => {
    // VS Code refuses to show dialogs in tests, which proves that one was requested.
    await assert.rejects(async () => exportDoc(), /dialog/i);
    assert.ok(!fs.existsSync(path.join(folder().fsPath, '..', 'outside')));
  });

  test('does not ask for a folder inside it', async () => {
    // The folder usually does not exist yet: the "inside" check must still hold, even where the
    // path has a symlink or short-name component (e.g. a Windows temp dir) that only resolves
    // on the parent that exists.
    const config = vscode.workspace.getConfiguration('mdTool.export', folder());
    fs.rmSync(path.join(folder().fsPath, 'out'), { recursive: true, force: true });
    await config.update('outputDir', 'out', vscode.ConfigurationTarget.Workspace);
    try {
      const target = await exportDoc();
      assert.strictEqual(target?.fsPath, path.join(folder().fsPath, 'out', 'doc.rtf'));
      assert.ok(fs.existsSync(target.fsPath));
    } finally {
      await config.update('outputDir', undefined, vscode.ConfigurationTarget.Workspace);
    }
  });

  test('a junction inside the workspace cannot redirect the export outside', async () => {
    const f = folder().fsPath;
    const outside = path.join(f, '..', 'via-junction');
    fs.rmSync(outside, { recursive: true, force: true });
    fs.mkdirSync(outside, { recursive: true });
    const link = path.join(f, 'jlink');
    fs.rmSync(link, { recursive: true, force: true });
    fs.symlinkSync(outside, link, process.platform === 'win32' ? 'junction' : 'dir');
    const config = vscode.workspace.getConfiguration('mdTool.export', folder());
    await config.update('outputDir', 'jlink', vscode.ConfigurationTarget.Workspace);
    try {
      // The real path is outside, so a confirmation dialog is requested (and refused in tests).
      await assert.rejects(async () => exportDoc(), /dialog/i);
      assert.ok(!fs.existsSync(path.join(outside, 'doc.rtf')), 'wrote through the junction');
    } finally {
      await config.update('outputDir', undefined, vscode.ConfigurationTarget.Workspace);
    }
  });

  test('does not follow a symlinked destination file', async function () {
    const f = folder().fsPath;
    const outside = path.join(f, '..', 'link-target.txt');
    fs.writeFileSync(outside, 'ORIGINAL');
    const dest = path.join(f, 'out', 'doc.rtf');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.rmSync(dest, { force: true });
    try {
      fs.symlinkSync(outside, dest, 'file');
    } catch {
      return this.skip(); // creating a file symlink needs privilege on Windows
    }
    const config = vscode.workspace.getConfiguration('mdTool.export', folder());
    await config.update('outputDir', 'out', vscode.ConfigurationTarget.Workspace);
    try {
      await exportDoc();
      assert.strictEqual(fs.readFileSync(outside, 'utf8'), 'ORIGINAL', 'overwrote the link target');
      assert.ok(!fs.lstatSync(dest).isSymbolicLink(), 'destination is still a symlink');
    } finally {
      await config.update('outputDir', undefined, vscode.ConfigurationTarget.Workspace);
    }
  });
});
