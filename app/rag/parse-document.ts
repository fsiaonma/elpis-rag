import fs from 'fs/promises';
import path from 'path';

const HTML_STRIP = /<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/gi;

export interface ParsedDocument {
  text: string;
  pages?: Array<{ page: number; text: string }>;
}

export async function parseDocumentFile(filePath: string, extension: string): Promise<ParsedDocument> {
  const ext = extension.toLowerCase();
  if (ext === '.txt' || ext === '.md' || ext === '.markdown') {
    const text = await fs.readFile(filePath, 'utf-8');
    return { text };
  }
  if (ext === '.html' || ext === '.htm') {
    const raw = await fs.readFile(filePath, 'utf-8');
    const text = raw.replace(HTML_STRIP, ' ').replace(/\s+/g, ' ').trim();
    return { text };
  }
  if (ext === '.docx') {
    const mammoth = await import('mammoth');
    const buffer = await fs.readFile(filePath);
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value.trim() };
  }
  if (ext === '.pdf') {
    return parsePdf(await fs.readFile(filePath));
  }
  throw new Error(`Unsupported format: ${ext}`);
}

export function fileExtension(name: string): string {
  return path.extname(name).toLowerCase();
}

/**
 * PDF 里的部分中文字体（常见于 Chrome / macOS 导出的 PDF）会把「页、门、长」等字映射到
 * 「部首」码位（⻚ ⻔ ⻓），肉眼看不出差别，但与正常文字不是同一个字符，检索时匹配不上。
 * 这里把部首码位还原为对应的汉字。
 */
const CJK_RADICAL_TO_IDEOGRAPH: Record<string, string> = {
  '\u2EC1': '虎', '\u2EC4': '西', '\u2EC5': '见', '\u2EC6': '角', '\u2EC9': '贝', '\u2ECB': '车',
  '\u2ED3': '长', '\u2ED4': '门', '\u2ED8': '青', '\u2ED9': '韦', '\u2EDA': '页', '\u2EDB': '风',
  '\u2EDC': '飞', '\u2EDD': '食', '\u2EE2': '马', '\u2EE3': '骨', '\u2EE4': '鬼', '\u2EE5': '鱼',
  '\u2EE6': '鸟', '\u2EE7': '卤', '\u2EE8': '麦', '\u2EE9': '黄', '\u2EEA': '黾', '\u2EEC': '齐',
  '\u2EEE': '齿', '\u2EF0': '龙',
};

export function normalizePdfText(text: string): string {
  return text
    // 康熙部首区（U+2F00–U+2FD5）及 U+2E9F / U+2EF3 有标准的兼容分解，直接用 NFKC 还原。
    .replace(/[\u2F00-\u2FD5\u2E9F\u2EF3]/g, (char) => char.normalize('NFKC'))
    .replace(/[\u2E80-\u2EF2]/g, (char) => CJK_RADICAL_TO_IDEOGRAPH[char] ?? char);
}

interface PdfTextItem {
  str: string;
  transform: number[];
  width?: number;
}

/** 纵坐标相差不超过该值（PDF 单位）视为同一行。 */
const SAME_LINE_TOLERANCE = 3;
/** 同一行内两段文字的水平间隔超过该值（PDF 单位）时补一个空格。 */
const CELL_GAP = 6;

interface PdfPageData {
  pageIndex?: number;
  getTextContent(options: Record<string, boolean>): Promise<{ items: PdfTextItem[] }>;
}

/**
 * 逐页提取 PDF 文本。pdf-parse 默认只返回拼在一起的全文，拿不到页码；
 * 这里通过它的 pagerender 钩子按页收集，全文由各页以空行连接而成，
 * 因此 `pages[i].text` 在 `text` 中的位置是确定的，切片时可以据此反查页码。
 */
async function parsePdf(buffer: Buffer): Promise<ParsedDocument> {
  const pdfParse = (await import('pdf-parse')).default;
  const pageTexts: string[] = [];

  await pdfParse(buffer, {
    pagerender: async (pageData: PdfPageData) => {
      const content = await pageData.getTextContent({
        normalizeWhitespace: false,
        disableCombineTextItems: false,
      });
      // 同一行里混排的行内代码、粗体等字体基线会差零点几到一两个单位，
      // 按「纵坐标完全相等」判断会把一句话拆成很多行；这里允许小幅偏差，
      // 并在同一行内相隔较远的两段文字（如表格的相邻单元格）之间补一个空格。
      let lastY: number | undefined;
      let lastEndX = 0;
      let text = '';
      for (const item of content.items) {
        const x = item.transform[4];
        const y = item.transform[5];
        if (lastY === undefined) {
          text += item.str;
        } else if (Math.abs(y - lastY) <= SAME_LINE_TOLERANCE) {
          text += x - lastEndX > CELL_GAP ? ` ${item.str}` : item.str;
        } else {
          text += `\n${item.str}`;
        }
        lastY = y;
        lastEndX = x + (item.width ?? 0);
      }
      const index = typeof pageData.pageIndex === 'number' ? pageData.pageIndex : pageTexts.length;
      pageTexts[index] = normalizePdfText(text).replace(/\r\n/g, '\n').trim();
      return text;
    },
  });

  const pages: Array<{ page: number; text: string }> = [];
  for (let index = 0; index < pageTexts.length; index += 1) {
    const text = pageTexts[index];
    if (text) {
      pages.push({ page: index + 1, text });
    }
  }
  return {
    text: pages.map((page) => page.text).join(PDF_PAGE_SEPARATOR),
    pages: pages.length ? pages : undefined,
  };
}

/** 各页文本拼成全文时使用的分隔符。 */
export const PDF_PAGE_SEPARATOR = '\n\n';

/**
 * 根据切片在全文中的起始位置反查页码。`pages` 与 `text` 必须来自同一次解析
 * （全文 = 各页文本以 PDF_PAGE_SEPARATOR 连接）。
 */
export function createPageLocator(pages: Array<{ page: number; text: string }>): (offset: number) => number {
  const starts: Array<{ start: number; page: number }> = [];
  let cursor = 0;
  for (const page of pages) {
    starts.push({ start: cursor, page: page.page });
    cursor += page.text.length + PDF_PAGE_SEPARATOR.length;
  }
  return (offset: number) => {
    let found = starts[0]?.page ?? 1;
    for (const entry of starts) {
      if (entry.start > offset) break;
      found = entry.page;
    }
    return found;
  };
}
