// Make the Elpis header brand (logo + project name) a link to the official site.
// Demo builds set window.__ELPIS_SITE_HOME__ to the site root; a local server
// falls back to the public GitHub Pages homepage.

import { lang, LANG_CHANGE_EVENT } from './i18n.js';

const OFFICIAL_HOME = 'https://fsiaonma.github.io/elpis-rag/';

function homeHref() {
	if (typeof window.__ELPIS_SITE_HOME__ === 'string' && window.__ELPIS_SITE_HOME__) {
		return window.__ELPIS_SITE_HOME__;
	}
	return OFFICIAL_HOME;
}

function applyLabel(link) {
	const label = lang.value === 'zh' ? '返回官网首页' : 'Back to official website';
	link.setAttribute('title', label);
	link.setAttribute('aria-label', label);
}

function bind(panel) {
	if (panel.querySelector('.rg-brand-home')) return;
	const link = document.createElement('a');
	link.className = 'rg-brand-home';
	link.href = homeHref();
	while (panel.firstChild) link.appendChild(panel.firstChild);
	panel.appendChild(link);
	applyLabel(link);
	window.addEventListener(LANG_CHANGE_EVENT, () => applyLabel(link));
}

function watchHeader() {
	const existing = document.querySelector('.header-container .title-panel');
	if (existing) {
		bind(existing);
		return;
	}
	const observer = new MutationObserver(() => {
		const panel = document.querySelector('.header-container .title-panel');
		if (!panel) return;
		bind(panel);
		observer.disconnect();
	});
	observer.observe(document.documentElement, { childList: true, subtree: true });
}

if (typeof document !== 'undefined') {
	watchHeader();
}
