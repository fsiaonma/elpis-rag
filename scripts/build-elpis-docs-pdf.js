#!/usr/bin/env node
/**
 * 把 Elpis 官方文档（Markdown）按主题合并成几份 PDF，用作 elpis-rag 的上传测试语料。
 *
 *   npm run fixtures:elpis-pdf
 *
 * 流程：Markdown --(marked)--> HTML --(本机 Chrome headless 打印)--> PDF。
 * 文档内容原样来自 Elpis 仓库的 docs 目录，本脚本只做合并与排版，不改写正文。
 *
 * 环境变量：
 *   ELPIS_DOCS_DIR  Elpis 文档目录，默认 ../elpis/docs
 *   CHROME_PATH     Chrome / Chromium 可执行文件路径
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { marked } = require('marked');

const ROOT = path.resolve(__dirname, '..');
const DOCS_DIR = path.resolve(process.env.ELPIS_DOCS_DIR || path.join(ROOT, '../elpis/docs'));
const OUT_DIR = path.join(ROOT, 'fixtures/elpis-docs-pdf');

// 章节顺序与 Elpis 文档站的侧边栏一致。
const VOLUMES = [
	{
		file: '01-Elpis-快速开始与工程指南.pdf',
		title: '快速开始与工程指南',
		summary: '安装、目录结构、配置分层、开发与部署。',
		pages: ['index', 'guide/quick-start', 'guide/structure', 'guide/config', 'guide/dev-deploy'],
	},
	{
		file: '02-Elpis-服务端开发.pdf',
		title: '服务端开发',
		summary: '请求链路、Controller、Service、Job、DTO 校验、鉴权与内置接口。',
		pages: [
			'server/pipeline',
			'server/controller',
			'server/service',
			'server/job',
			'server/dto',
			'server/auth',
			'server/builtin-api',
		],
	},
	{
		file: '03-Elpis-前端与配置化页面.pdf',
		title: '前端与配置化页面',
		summary: '页面入口、model 与菜单、schema 驱动的表格 / 搜索 / 表单、组件、请求与扩展点。',
		pages: [
			'frontend/entry',
			'frontend/model',
			'frontend/menu',
			'frontend/schema-view',
			'frontend/schema-table',
			'frontend/schema-search-bar',
			'frontend/schema-form',
			'frontend/components',
			'frontend/curl',
			'frontend/extension',
		],
	},
	{
		file: '04-Elpis-AI-基础能力.pdf',
		title: 'AI 基础能力',
		summary: 'AI 运行时概览、LLM 配置、Agent、Skill、Tool 与 MCP。',
		pages: ['ai/overview', 'ai/llm', 'ai/agent', 'ai/skill', 'ai/tool', 'ai/mcp'],
	},
	{
		file: '05-Elpis-AI-进阶能力.pdf',
		title: 'AI 进阶能力',
		summary: 'RAG、Memory、多 Agent 协作、Guardrail、Trace 与评测、AI 接口。',
		pages: ['ai/rag', 'ai/memory', 'ai/multi-agent', 'ai/guardrail', 'ai/trace-eval', 'ai/api'],
	},
];

const CHROME_CANDIDATES = [
	process.env.CHROME_PATH,
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
	'/Applications/Chromium.app/Contents/MacOS/Chromium',
	'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
	'/usr/bin/google-chrome',
	'/usr/bin/google-chrome-stable',
	'/usr/bin/chromium',
	'/usr/bin/chromium-browser',
].filter(Boolean);

function findChrome() {
	const found = CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate));
	if (!found) {
		throw new Error('未找到 Chrome / Chromium。请安装 Chrome，或用 CHROME_PATH 指定可执行文件路径。');
	}
	return found;
}

function escapeHtml(text) {
	return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function pageTitle(markdown, fallback) {
	const match = markdown.match(/^#\s+(.+)$/m);
	return match ? match[1].trim() : fallback;
}

/** 文档里的图片写的是相对文档根目录的路径（assets/xxx.svg），换成本地绝对地址。 */
function absolutizeAssets(html) {
	return html.replace(/(<img\b[^>]*\bsrc=")([^"]+)(")/g, (match, head, src, tail) => {
		if (/^(https?:|data:|file:)/.test(src)) return match;
		const file = path.join(DOCS_DIR, src);
		return fs.existsSync(file) ? `${head}${pathToFileURL(file).href}${tail}` : match;
	});
}

const STYLE = `
@page { size: A4; margin: 20mm 18mm 20mm 18mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body {
	margin: 0;
	color: #1f2430;
	font-family: 'Hiragino Sans GB', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif;
	font-size: 10.5pt;
	line-height: 1.75;
}
.cover { height: 250mm; display: flex; flex-direction: column; justify-content: center; page-break-after: always; }
.cover .kicker { font-size: 11pt; color: #5b6578; }
.cover h1 { margin: 10mm 0 4mm; font-size: 30pt; line-height: 1.25; border: 0; padding: 0; }
.cover .summary { font-size: 12pt; color: #4a5366; }
.cover .rule { width: 24mm; height: 1.2mm; margin: 10mm 0; background: #3b6fe0; }
.cover .toc-title { margin-bottom: 3mm; font-size: 10pt; font-weight: 600; color: #5b6578; }
.cover ol { margin: 0; padding-left: 6mm; font-size: 11pt; line-height: 2; }
.cover .source { margin-top: auto; font-size: 9pt; color: #7a8395; }
article { page-break-before: always; }
article:first-of-type { page-break-before: avoid; }
h1 { margin: 0 0 6mm; padding-bottom: 3mm; font-size: 20pt; line-height: 1.3; border-bottom: 0.5mm solid #e3e7ef; }
h2 { margin: 9mm 0 3mm; font-size: 14pt; line-height: 1.4; }
h3 { margin: 6mm 0 2mm; font-size: 11.5pt; }
h1, h2, h3, h4 { page-break-after: avoid; color: #141925; }
p { margin: 0 0 3mm; }
a { color: #2f5fd0; text-decoration: none; }
ul, ol { margin: 0 0 3mm; padding-left: 6mm; }
li { margin: 1mm 0; }
img { display: block; max-width: 100%; margin: 4mm auto; page-break-inside: avoid; }
blockquote { margin: 0 0 3mm; padding: 2mm 4mm; color: #4a5366; background: #f4f6fb; border-left: 1mm solid #b9c6e6; }
blockquote p:last-child { margin-bottom: 0; }
code { padding: 0.3mm 1.2mm; border-radius: 1mm; font-family: 'SF Mono', Menlo, Consolas, monospace; font-size: 9pt; background: #eef1f6; }
pre { margin: 0 0 4mm; padding: 3mm 4mm; border-radius: 1.5mm; background: #f6f8fb; border: 0.2mm solid #e1e6ef; white-space: pre-wrap; word-break: break-all; page-break-inside: avoid; }
pre code { padding: 0; background: none; font-size: 8.6pt; line-height: 1.6; }
table { width: 100%; margin: 0 0 4mm; border-collapse: collapse; font-size: 9.5pt; page-break-inside: avoid; }
th, td { padding: 1.8mm 2.5mm; text-align: left; vertical-align: top; border: 0.2mm solid #dfe4ee; }
th { background: #f1f4f9; font-weight: 600; }
hr { margin: 6mm 0; border: 0; border-top: 0.2mm solid #e3e7ef; }
`;

function renderVolume(volume) {
	const sections = volume.pages.map((page) => {
		const file = path.join(DOCS_DIR, `${page}.md`);
		if (!fs.existsSync(file)) {
			throw new Error(`文档不存在：${file}`);
		}
		const markdown = fs.readFileSync(file, 'utf8');
		return {
			page,
			title: pageTitle(markdown, page),
			html: absolutizeAssets(marked.parse(markdown, { gfm: true })),
		};
	});

	const toc = sections.map((section) => `<li>${escapeHtml(section.title)}</li>`).join('\n');
	const body = sections.map((section) => `<article data-source="${section.page}.md">\n${section.html}\n</article>`).join('\n');

	return {
		sections,
		html: `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>Elpis 文档 · ${escapeHtml(volume.title)}</title>
<style>${STYLE}</style>
</head>
<body>
<section class="cover">
	<div class="kicker">Elpis Framework 官方文档</div>
	<h1>${escapeHtml(volume.title)}</h1>
	<div class="summary">${escapeHtml(volume.summary)}</div>
	<div class="rule"></div>
	<div class="toc-title">本册内容</div>
	<ol>${toc}</ol>
	<div class="source">内容来自 Elpis 仓库 docs 目录，由 elpis-rag 的 scripts/build-elpis-docs-pdf.js 合并排版，正文未改写。</div>
</section>
${body}
</body>
</html>`,
	};
}

function main() {
	if (!fs.existsSync(DOCS_DIR)) {
		throw new Error(`未找到 Elpis 文档目录：${DOCS_DIR}（可用 ELPIS_DOCS_DIR 指定）`);
	}
	const chrome = findChrome();
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-docs-pdf-'));
	fs.mkdirSync(OUT_DIR, { recursive: true });

	try {
		for (const volume of VOLUMES) {
			const { html, sections } = renderVolume(volume);
			const htmlFile = path.join(tmp, `${path.basename(volume.file, '.pdf')}.html`);
			const pdfFile = path.join(OUT_DIR, volume.file);
			fs.writeFileSync(htmlFile, html);

			execFileSync(
				chrome,
				[
					'--headless=new',
					'--disable-gpu',
					'--no-pdf-header-footer',
					`--user-data-dir=${path.join(tmp, 'chrome-profile')}`,
					`--print-to-pdf=${pdfFile}`,
					pathToFileURL(htmlFile).href,
				],
				{ stdio: 'ignore', timeout: 120000 },
			);

			if (!fs.existsSync(pdfFile) || fs.statSync(pdfFile).size < 1024) {
				throw new Error(`PDF 生成失败：${volume.file}`);
			}
			const kb = (fs.statSync(pdfFile).size / 1024).toFixed(0);
			console.log(`${volume.file}  ${sections.length} 篇  ${kb} KB`);
		}
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true });
	}
	console.log(`\n已生成到 ${path.relative(ROOT, OUT_DIR)}/`);
}

try {
	main();
} catch (error) {
	console.error(error.message);
	process.exit(1);
}
