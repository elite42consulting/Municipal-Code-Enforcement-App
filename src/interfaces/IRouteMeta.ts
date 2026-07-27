// It can also be added to a `.d.ts` file. Make sure it's included in
// project's tsconfig.json "files"
import 'vue-router'

// To ensure it is treated as a module, add at least one `export` statement
export {}

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    requiredRoles?: string[]
    /**
     * Layout file under src/layouts to wrap the page in. Defaults to 'default'
     * (the signed-in app shell); the unauthenticated public pages set 'public'.
     * `false` renders the page with no layout at all.
     */
    layout?: string | false
  }
}
