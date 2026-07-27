/**
 * router/index.ts
 *
 * Automatic routes for `./src/pages/*.vue`
 */
import {createRouter, createWebHistory} from 'vue-router'
import {setupLayouts} from 'virtual:generated-layouts'
import {useUserStore} from "@/store/user.store";
import {useUiStore} from "@/store/ui.store";
import {NavigationGuardNext, RouteLocationNormalized} from "vue-router";
import {routes} from "vue-router/auto-routes";

const router = createRouter({
  history: createWebHistory('/code-enforcement/app/'),
  routes:setupLayouts(routes),
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    } else {
      return { top: 0 }
    }
  },
})

router.beforeEach(async (to:RouteLocationNormalized, from:RouteLocationNormalized, next:NavigationGuardNext):Promise<void> =>{
  const uiStore = useUiStore()
  uiStore.isNavigating = true

  if( to.meta.requiresAuth ) {
    const userStore = useUserStore()
    const requiredRoles:string[] = to.meta.requiredRoles ?? []
    const userHasRequiredRoles:boolean = userStore.user?.hasAllRoles(requiredRoles) ?? false;
    if(!userStore.isSignedIn || !userHasRequiredRoles) {
      try {
        await userStore.getAccessToken()
      }
      catch {
        next({ path:'/auth/sign-in' })
      }
    }
  }

  next()
})

router.afterEach(()=>{
  const uiStore = useUiStore()
  uiStore.isNavigating = false
})

export default router
