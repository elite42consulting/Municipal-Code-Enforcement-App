import {mdiAccount, mdiCityVariantOutline, mdiGauge, mdiHomeCityOutline} from "@mdi/js"

export interface INavigation {
  name:string,
  path:string,
  text:string,
  mdiIcon:string,
  params: { [key:string]: string },
  query: { [key:string]: string },
  children:INavigation[]
}

/**
 * The app bar menu. Every entry's `path` must match a real route: the AppBar
 * hides an item unless AuthUser.canViewNavigationItem() finds that route and
 * the user satisfies its meta.requiredRoles. Keep the list flat for the same
 * reason — a group parent with no route of its own is never shown.
 *
 * Complaints, Cases and Fines join this list as their screens land; see
 * docs/ui-implementation-plan.md.
 */
const navigationItems:INavigation[] = [
  {
    name:'/',
    path:'/',
    text:'Dashboard',
    mdiIcon:mdiGauge,
    params:{},
    query:{},
    children:[]
  },
  {
    name:'/property/',
    path:'/property',
    text:'Properties',
    mdiIcon:mdiHomeCityOutline,
    params:{},
    query:{},
    children:[]
  },
  {
    name:'/municipality/',
    path:'/municipality',
    text:'Municipalities',
    mdiIcon:mdiCityVariantOutline,
    params:{},
    query:{},
    children:[]
  },
  {
    name:'/user/',
    path:'/user',
    text:'Users',
    mdiIcon:mdiAccount,
    params:{},
    query:{},
    children:[]
  }
];

export default navigationItems;
