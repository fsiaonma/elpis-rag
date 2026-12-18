import { markRaw } from 'vue';
import LangSwitch from '../../dashboard/components/lang-switch.vue';

export default {
	userPanel: {
		component: markRaw(LangSwitch),
	},
};
