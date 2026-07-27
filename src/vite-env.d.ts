/// <reference types="vite/client" />
/// <reference types="vite-plugin-vue-layouts-next/client" />

declare module '*.vue' {
  import type {DefineComponent} from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}

interface ImportMetaEnv {
  readonly VUE_APP_CODE_ENFORCEMENT_API_URL: string
readonly VUE_APP_CODE_ENFORCEMENT_API_URL_PARAMS: string
readonly VUE_APP_CODE_ENFORCEMENT_API_CLIENT_ID: string
readonly VUE_APP_CODE_ENFORCEMENT_APP_URL: string
readonly VUE_APP_MICROSOFT_CLIENT_ID: string
readonly VUE_APP_MICROSOFT_AUTHORITY: string
readonly VUE_APP_LOGIN_REDIRECT_PATH: string
readonly VUE_APP_POST_LOGOUT_PATH: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
