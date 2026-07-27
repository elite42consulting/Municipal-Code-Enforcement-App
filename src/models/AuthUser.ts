import IAuthUser from "@/interfaces/IAuthUser"
import router from "@/router"
import {RouteRecordNormalized} from "vue-router";
import {INavigation} from "@/router/navigation";

export default class AuthUser implements IAuthUser {
  email: string = '';
  externalId: string = '';
  externalProvider: string = '';
  name: string = '';
  roles: string[] = [];
  userId: string = '';
  username: string = '';

  constructor({ email='', externalId='', externalProvider='', name='', roles=[], userId='', username='' }:IAuthUser) {
    this.email = email ?? ''
    this.externalId = externalId ?? ''
    this.externalProvider = externalProvider ?? ''
    this.name = name ?? ''
    this.roles = roles ?? []
    this.userId = userId ?? ''
    this.username = username ?? ''
  }

  hasRole(role:string=''): boolean {
      return this.roles.includes(role);
  }
  hasAllRoles(roles: string[]): boolean {
    for (const role of roles) {
      if (!this.roles.includes(role)) {
        return false
      }
    }
    return true
  }

  canViewNavigationItem(navigationItem:INavigation): boolean {
    const routes:RouteRecordNormalized[] = router.getRoutes();

    for (const route of routes) {
      if(route.path==navigationItem.path && !(route.meta.requiresAuth ?? false)) {
        return true
      }
      else if(route.path==navigationItem.path && (route.meta.requiresAuth ?? true)) {
        return this.hasAllRoles( route.meta.requiredRoles ?? [])
      }
    }
    return false
  }
}
