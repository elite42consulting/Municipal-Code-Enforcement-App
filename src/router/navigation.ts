import {
  mdiAccount,
  mdiCashMultiple,
  mdiChartBox,
  mdiCityVariantOutline,
  mdiClipboardTextOutline,
  mdiFileDocumentMultipleOutline,
  mdiGauge,
  mdiHomeCityOutline,
  mdiShieldSearch
} from "@mdi/js"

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
 * The unauthenticated /public/* pages are deliberately absent: they are linked
 * from each town's own website, not navigated to from inside the app.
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
    name:'/complaint/',
    path:'/complaint',
    text:'Complaints',
    mdiIcon:mdiClipboardTextOutline,
    params:{},
    query:{},
    children:[]
  },
  {
    name:'/case/',
    path:'/case',
    text:'Cases',
    mdiIcon:mdiFileDocumentMultipleOutline,
    params:{},
    query:{},
    children:[]
  },
  {
    name:'/fine/',
    path:'/fine',
    text:'Fines',
    mdiIcon:mdiCashMultiple,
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
    name:'/report/monthly',
    path:'/report/monthly',
    text:'Reports',
    mdiIcon:mdiChartBox,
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
  },
  {
    name:'/audit-log/',
    path:'/audit-log',
    text:'Audit Log',
    mdiIcon:mdiShieldSearch,
    params:{},
    query:{},
    children:[]
  }
];

export default navigationItems;
