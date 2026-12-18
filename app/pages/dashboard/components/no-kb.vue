<template>
	<div class="rg-card">
		<div class="rg-empty">
			<div class="rg-empty-icon">
				<el-icon><Collection /></el-icon>
			</div>
			<div class="rg-empty-title">还没有知识库</div>
			<div class="rg-empty-desc">{{ hint }}</div>
			<el-button type="primary" @click="navigate('knowledgeBases', { create: '1' })">创建知识库</el-button>
		</div>
	</div>
</template>

<script setup>
import { Collection } from '@element-plus/icons-vue';
import { useNavigate } from '../common/use-knowledge-bases.js';

defineProps({
	hint: { type: String, default: '先创建一个知识库并上传文档，然后再回到这里。' },
});

const navigate = useNavigate();
</script>
