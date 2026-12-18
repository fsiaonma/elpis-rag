<template>
	<el-select
		:model-value="modelValue"
		:loading="loading"
		placeholder="选择知识库"
		no-data-text="还没有知识库"
		class="kb-select"
		@update:model-value="(value) => emit('update:modelValue', value)"
	>
		<template #prefix>
			<el-icon><Collection /></el-icon>
		</template>
		<el-option v-for="kb in list" :key="kb.id" :label="kb.name" :value="kb.id">
			<div class="kb-option">
				<span class="kb-option-name">{{ kb.name }}</span>
				<span class="kb-option-meta">{{ kb.documentCount || 0 }} 篇文档</span>
			</div>
		</el-option>
	</el-select>
</template>

<script setup>
import { Collection } from '@element-plus/icons-vue';

defineProps({
	modelValue: { type: String, default: '' },
	list: { type: Array, default: () => [] },
	loading: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue']);
</script>

<style scoped>
.kb-select {
	width: 260px;
}

.kb-option {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
}

.kb-option-name {
	overflow: hidden;
	text-overflow: ellipsis;
}

.kb-option-meta {
	flex-shrink: 0;
	font-size: 12px;
	color: var(--rg-text-3);
}
</style>
