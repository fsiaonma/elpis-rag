<template>
	<div class="lang-switch" role="group" aria-label="Language / 语言">
		<button
			v-for="option in LANGUAGES"
			:key="option.value"
			type="button"
			class="option"
			:class="{ active: lang === option.value }"
			:aria-pressed="lang === option.value"
			:data-lang="option.value"
			:title="option.label"
			@click="setLang(option.value)"
		>{{ option.value === 'zh' ? '中文' : 'EN' }}</button>
	</div>
</template>

<script setup>
import { watch } from 'vue';
import { useMenuStore } from '$elpisStore/menu.js';
import { LANGUAGES, lang, setLang, tOr } from '../common/i18n.js';

const menuStore = useMenuStore();

function translateMenuItems(items) {
	if (!Array.isArray(items)) return;
	for (const item of items) {
		if (!item) continue;
		if (item.key) {
			const next = tOr(`menu.${item.key}`, item.name);
			if (item.name !== next) item.name = next;
		}
		if (Array.isArray(item.subMenu)) translateMenuItems(item.subMenu);
		if (Array.isArray(item.siderConfig?.menu)) translateMenuItems(item.siderConfig.menu);
	}
}

watch(
	[lang, () => menuStore.menuList],
	() => {
		translateMenuItems(menuStore.menuList);
	},
	{ immediate: true },
);
</script>

<style scoped>
.lang-switch {
	display: inline-flex;
	flex: none;
	height: 30px;
	border: 1px solid var(--rg-border-strong, var(--el-border-color));
	border-radius: 8px;
	overflow: hidden;
}

.option {
	padding: 0 11px;
	border: 0;
	background: transparent;
	color: var(--rg-text-3, var(--el-text-color-secondary));
	font: inherit;
	font-size: 12px;
	white-space: nowrap;
	cursor: pointer;
	transition: color 0.15s, background 0.15s;
}

.option + .option {
	border-left: 1px solid var(--rg-border-strong, var(--el-border-color));
}

.option:hover {
	color: var(--rg-text, var(--el-text-color-primary));
	background: var(--rg-surface-2, rgba(241, 237, 228, 0.08));
}

.option.active {
	color: var(--rg-bg, #0f0e0c);
	background: var(--rg-text, #f1ede4);
}

.option:focus-visible {
	outline: 2px solid var(--rg-primary, var(--el-color-primary));
	outline-offset: -2px;
}
</style>
