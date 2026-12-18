<template>
	<span class="brand-mark">
		<svg :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true">
			<rect width="32" height="32" rx="8" fill="var(--rg-primary, #f0a92e)" />
			<g
				fill="none"
				stroke="var(--rg-on-primary, #1a1200)"
				stroke-width="2.5"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<path d="M7.5 9h17" />
				<path d="M7.5 15h3.8" />
				<path d="M7.5 21h5" />
				<circle cx="19.2" cy="17.5" r="4.2" />
				<path d="M22.2 20.5 25 23.3" />
			</g>
		</svg>
		<span v-if="!iconOnly" class="name">{{ label }}</span>
	</span>
</template>

<script setup>
defineProps({
	label: { type: String, default: 'Elpis RAG' },
	size: { type: Number, default: 22 },
	iconOnly: { type: Boolean, default: false },
});
</script>

<style scoped>
.brand-mark {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	color: var(--rg-text, #f1ede4);
	white-space: nowrap;
}

.brand-mark svg {
	flex: none;
	display: block;
}

.name {
	font-size: 14px;
	font-weight: 650;
	letter-spacing: -0.01em;
}
</style>
