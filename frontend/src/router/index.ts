import { createRouter, createWebHistory } from 'vue-router'

import Overview from '@/views/Overview.vue'
import RootRecheckView from '@/views/RootRecheckView.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/root/recheck', name: 'root-recheck', component: RootRecheckView },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
})

export default router
