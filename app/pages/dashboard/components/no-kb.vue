<template>
	<div class="rg-card">
		<div class="rg-empty">
			<div class="rg-empty-icon">
				<el-icon><Collection /></el-icon>
			</div>
			<div class="rg-empty-title">{{ t('noKb.title') }}</div>
			<div class="rg-empty-desc">{{ hint || t('noKb.hint') }}</div>
			<el-button type="primary" @click="navigate('knowledgeBases', { create: '1' })">
				{{ t('common.createKb') }}
			</el-button>
		</div>
	</div>
</template>

<script setup>
import { Collection } from '@element-plus/icons-vue';
import { t } from '../common/i18n.js';
import { useNavigate } from '../common/use-knowledge-bases.js';

defineProps({
	hint: { type: String, default: '' },
});

const navigate = useNavigate();
</script>
