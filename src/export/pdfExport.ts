import * as vscode from 'vscode';
import { getEngineOptions, getFontConfig, getPdfOptions } from '../config';
import { ABNT } from '../core/abnt/profile';
import { analyzeAbnt } from '../core/abnt/structure';
import { collectAssets, type ExportWarning } from '../core/exportAssets';
import {
  lengthToPoints,
  pageSizeTwips,
  previewFontSize,
  parseDocumentMeta,
  resolvePdfOptions,
} from '../core/exportOptions';
import type { PdfImage } from '../core/pdf/PdfRenderer';
import { renderDiagrams } from './diagrams';
import {
  abntFonts,
  abntOptions,
  abntPage,
  documentTitle,
  type ExportContext,
} from './exportContext';
import { loadExporter } from './exporterModule';
import { loadPictures } from './pictures';

export async function exportPdf(context: ExportContext): Promise<ExportWarning[]> {
  const { document, engine, signal } = context;
  const exporter = await loadExporter();
  const parsed = engine.parse(document.getText());
  const meta = parseDocumentMeta(parsed.frontMatter);
  const abnt = abntOptions(document, meta);
  const defaults = getPdfOptions(document.uri);
  const options = resolvePdfOptions(abnt ? { ...defaults, ...abntPage() } : defaults, meta.pdf);
  const title = documentTitle(document, parsed.headings, meta.title);
  const plan = abnt && analyzeAbnt(parsed.tokens, abnt, meta);
  const assets = collectAssets(parsed.tokens, getEngineOptions(document.uri));

  const [pictures, diagrams] = await Promise.all([
    loadPictures(document.uri, assets.images, signal, exporter),
    renderDiagrams(
      context.extensionUri,
      assets.graphics.filter((g) => g.kind === 'mermaid').map((g) => g.source),
      signal,
    ),
  ]);
  signal.throwIfAborted();

  // Vectors where possible; other bitmaps (GIF, WebP) become PNG. SVGs with <use> can
  // expand without bound in svg-to-pdfkit, so they go through resvg (which caps its nodes).
  const images = new Map<string, PdfImage>();
  for (const [src, picture] of pictures) {
    const raster =
      picture.kind === 'bitmap' || (picture.kind === 'svg' && /<use[\s/>]/i.test(picture.svg));
    if (raster) {
      const svg =
        picture.kind === 'bitmap'
          ? exporter.bitmapSvg(picture.mime, picture.data, picture.width, picture.height)
          : picture.svg;
      try {
        const data = exporter.svgToPng(svg, { width: picture.width });
        images.set(src, { kind: 'png', data, width: picture.width, height: picture.height });
      } catch {
        // Damaged, a <use> bomb, or too large: the alt text is used instead, with a warning.
      }
    } else {
      images.set(src, picture);
    }
  }

  const page = pageSizeTwips(options);
  const points = (length: string) => lengthToPoints(length) ?? 56.7;
  const fontConfig = abnt ? abntFonts(getFontConfig(document.uri)) : getFontConfig(document.uri);
  const result = await exporter.renderPdf(parsed.tokens, {
    title,
    lang: abnt ? ABNT.lang : vscode.env.language,
    page: {
      width: page.width / 20,
      height: page.height / 20,
      margin: {
        top: points(options.margin.top),
        right: points(options.margin.right),
        bottom: points(options.margin.bottom),
        left: points(options.margin.left),
      },
    },
    fontSize:
      fontConfig.fontSize ??
      previewFontSize(page.width / 20 - points(options.margin.left) - points(options.margin.right)),
    fonts: exporter.resolveFonts(exporter.systemFontIndex(), process.platform, fontConfig),
    header: options.header,
    footer: options.footer,
    date: new Date().toLocaleDateString(vscode.env.language),
    loadImage: (src) => images.get(src),
    loadDiagram: (source) => {
      const diagram = diagrams.get(source);
      if (!diagram) return undefined;
      const size = exporter.svgSize(diagram.svg);
      // Diagrams with emoji come as PNG: pdfkit cannot draw SVG text in color.
      return diagram.png
        ? { kind: 'png', data: diagram.png, ...size }
        : { kind: 'svg', svg: diagram.svg, ...size };
    },
    highlight: (code, lang) => engine.highlightTokens(code, lang),
    abnt: plan ? { plan, options: abnt } : undefined,
  });
  signal.throwIfAborted();
  await vscode.workspace.fs.writeFile(context.target, result.data);
  return [...result.warnings, ...(plan ? plan.warnings : [])];
}
