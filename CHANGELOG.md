# Changelog

## 0.3.10

- Export: fixed a spurious "export outside the workspace?" prompt when the output folder chosen by
  the workspace does not exist yet and its path goes through a symlink or a short (8.3) name, such
  as a temporary folder on Windows or `/var` on macOS.

## 0.3.9

- Security, preview: remote (`https:`) images are loaded only when the workspace is trusted, so
  opening the preview of an untrusted document no longer reveals the reader's IP and the time to
  the servers those images name. Inline and local images still show.
- Security, export: a remote image in a document can no longer be used to reach the loopback
  interface, the cloud metadata address or a machine on the private network; the exporter
  resolves the host first and fetches only public addresses, checks each redirect the same way,
  requires an image content type, and stops reading a response once it passes the size limit.

## 0.3.8

- Security, PDF: pictures that an SVG links to are no longer read from disk or the network;
  only those embedded in the SVG are drawn.
- Security, RTF viewer: a malformed file could freeze VS Code's extensions.
- Security, export: pictures over 16 megapixels are replaced by their alt text, in every format,
  and very large SVGs are drawn at a lower resolution, instead of freezing the export; an SVG
  that links to itself through nested `<use>` can no longer exhaust memory during PDF export.
- Security, RTF viewer: a picture that declares far more pixels than it has data is shown as a
  placeholder instead of being decoded, which could otherwise exhaust the viewer's memory.
- Security, preview: Markdown with very many HTML comments or task-list items no longer freezes
  the editor.
- Security, export: the output folder is resolved through symlinks, so a workspace link cannot
  redirect the file outside the workspace or overwrite a linked file.
- Security, export: `mdTool.export.outputDir` from a workspace is ignored while the workspace is
  untrusted, and needs confirmation when it points outside the workspace.
- Security, preview: links such as `//host/page` open in the browser, and links to files on
  network servers are not opened.
- Updated dependencies with known vulnerabilities, and Mermaid to 12.4.

## 0.3.7

- Tables: short cells also stay on one line when another column has a word too long to fit
  (code, URLs), which was common with the wider fonts of Linux.
- RTF viewer: curly quotes, dashes, bullets and the euro sign written as Windows-1252 bytes show
  correctly in VS Code versions that run on Node 20.

## 0.3.6

- PDF and RTF: emoji in Mermaid diagrams show in color, as in the preview. Diagrams with emoji
  are drawn by VS Code's renderer and embedded as a picture; the others stay vectors.

## 0.3.5

- PDF: documents with emoji export again (they failed with `e._decode is not a function`).
  Emoji are drawn in color from the system emoji font (Segoe UI Emoji), stay whole with skin
  tones, keycaps and joined sequences, and remain text for copying and searching.

## 0.3.4

- Tables: columns are sized like a browser does. Short cells stay on one line, long text wraps
  in its own column, and only very long words (code, URLs) break.

## 0.3.3

- Exported text wraps like the preview: by default (`mdTool.export.fontSize` empty) the body
  size is chosen so a line holds as much text as the preview at full width, about 8 pt on A4
  with 20 mm margins. A heading that takes two lines in the preview takes two in the PDF and
  the RTF. Set a number to fix the size. The ABNT profile keeps its 12 pt.
- Tables: narrow columns keep their words whole; only very long words (code, URLs) break, in
  the columns that hold them. PDF and RTF size columns the same way.

## 0.3.2

- PDF and RTF exports use the preview's text size: `mdTool.export.fontSize` now defaults to
  10.5 pt (the preview's 14 px) instead of 11 pt. The ABNT profile keeps its 12 pt.
- RTF: table columns leave room for bold headers, which no longer wrap mid-word.

## 0.3.1

- Documentation: the ABNT examples use generic sample data.

## 0.3.0

### ABNT profile

- A second layout for exported PDF and RTF files: a formal document following the Brazilian
  ABNT rules (NBR 14724, NBR 6024, NBR 10520). Choose it with `mdTool.export.profile: "abnt"`,
  or per document with `perfil: abnt` in the front matter.
- A4 with 3 cm top and left and 2 cm bottom and right margins, Times New Roman 12 pt (or the
  configured family), black text, justified 1.5-spaced paragraphs with a 1.25 cm first-line
  indent, and page numbers in the top right corner.
- `#` is the document title, centered in upper case, with the subtitle, author, place and date
  from the front matter below it. `##` to `######` are sections numbered automatically
  (`1`, `1.1`, `1.1.1`...), each level with its own emphasis. REFERÊNCIAS, ANEXO, APÊNDICE and
  headings ending in `{.unnumbered}` are centered without a number.
- Lists become alíneas `a)`, `b)` with `–` subalíneas; quotes become long quotations (4 cm
  indent, 10 pt, single-spaced); footnotes go to the foot of the page, under a 5 cm rule.
- Figures and tables get an identification above (`Figura 1 – ...`, `Tabela 1 – ...`) and a
  source below: write `Tabela: title` before a table and `Fonte: ...` after it, or use an
  image's alt text and title. Tables are drawn IBGE style (`Tabela`) or fully ruled (`Quadro`).
- The export warns when a figure or table has no source, or when a heading skips a level.
- The `abnt:` front-matter block changes the details: `lista_nao_ordenada`, `hr`,
  `tabela_padrao`, `primeira_pagina_visivel`, `secao_primaria_nova_pagina`,
  `numeracao_secoes`.

### Changes

- The editor title has two preview buttons with their own icons, so they no longer look like
  VS Code's built-in Markdown preview: **Open Preview** (book) shows it in place of the editor,
  in the same group, and **Open Preview to the Side** keeps working as before. In a preview,
  **Show Markdown Source** goes back to the file.
- The preview text is smaller: 14 px instead of 16 px, like VS Code's own Markdown preview.
- `mdTool.export.fontFamily` and `codeFontFamily` accept a comma-separated list; the first
  installed family is used.
- The RTF viewer shows line spacing.

## 0.2.0

### Export without a browser

- **PDF** and **RTF** are now written entirely by the extension: Chrome, Edge or Chromium are
  no longer needed, so exports can't fail because a browser is missing, updating or blocked.
- PDF: selectable text, internal and external links, a bookmark per heading, highlighted code,
  and formulas, Mermaid diagrams and SVG images as vectors. Your system fonts are embedded,
  with fallbacks for symbols and CJK.
- Formulas are typeset with MathJax; Mermaid diagrams are drawn by VS Code in a temporary panel
  that closes by itself.
- RTF: formulas, diagrams and SVG/GIF/WebP images are converted to PNG inside the extension.
- When an export fails, "Show Details" opens the "MD tool" output channel.

### PDF and RTF viewer

- A simple viewer to check exported files without leaving VS Code: **Preview** in the export
  notification, **Open in PDF / RTF Viewer** in the Explorer, or **Reopen Editor With…** on any
  `.pdf` or `.rtf` file. It reloads when the file changes.
- PDF pages are drawn by pdf.js, with selectable text, links and zoom.
- RTF is read by the extension: formatting, headings, lists, tables, links, footnotes and
  PNG/JPEG pictures.

### Settings

- New: `mdTool.export.fontFamily`, `mdTool.export.codeFontFamily` and `mdTool.export.fontSize`
  (PDF and RTF), and `mdTool.pdf.header` / `mdTool.pdf.footer`: plain text with `{page}`,
  `{pages}`, `{title}` and `{date}`. Front matter accepts `pdf: header` / `footer`.
- Removed: `mdTool.pdf.executablePath`, `mdTool.pdf.headerTemplate`,
  `mdTool.pdf.footerTemplate` and `mdTool.rtf.*`.

### Changes

- The PDF follows its own GitHub-like layout instead of printing the preview; custom
  stylesheets apply to the preview only. Emoji are monochrome in the PDF.

### Fixes

- Exporting from the preview's title buttons failed with "cannot open webview-panel:…".

## 0.1.0

First public release.

### Preview

- Live preview beside the editor, with synchronized scrolling in both directions.
- GitHub-flavored Markdown: tables, clickable task lists, footnotes, hidden front matter.
- Syntax highlighting (GitHub light and dark themes), KaTeX math and Mermaid diagrams.
- Relative links open in the editor (including `file.md#section`); relative images load.
- Automatic, light or dark theme, and custom stylesheets.
- Strict Content Security Policy, sanitized HTML and Workspace Trust support.

### Export

- **PDF** through the installed Chrome, Edge or Chromium, matching the preview: page size,
  orientation, margins, header and footer with page numbers, and per-document options in the
  front matter (`pdf:`).
- **RTF** written by the extension: headings with outline levels and bookmarks, links, lists,
  tasks, tables, code, quotes, footnotes and PNG/JPEG images. Formulas, Mermaid diagrams and
  SVG/GIF/WebP images are rendered by the browser and embedded as PNG.
- Commands in the editor, the Explorer and the preview; cancellable progress and
  "Open" / "Show in Folder" afterwards.

### Editing

- Toggle bold, italic, strikethrough, inline code and code blocks, with multiple cursors.
- Insert link (suggests the URL in the clipboard; a selected URL becomes a link).
- Table formatter, also used by Format Document, with correct widths for CJK and emoji.
- Table of contents between `<!-- toc -->` and `<!-- tocstop -->`, refreshed on save.
- Enter continues bullet, numbered and task lists and block quotes; on an empty item it ends
  the list.

### Other

- English and Brazilian Portuguese interface.
- No telemetry.
