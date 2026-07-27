// Plugins
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import Fonts from 'unplugin-fonts/vite'
import Layouts from 'vite-plugin-vue-layouts-next'
import Vue from '@vitejs/plugin-vue'
import VueRouter from 'unplugin-vue-router/vite'
import {VueRouterAutoImports} from 'unplugin-vue-router'
import Vuetify, {transformAssetUrls} from 'vite-plugin-vuetify'

// Utilities
import {defineConfig, type ServerOptions} from 'vite'
import {fileURLToPath, URL} from 'node:url'
import * as fs from 'node:fs'

//Version — version.json is written by the deployment script and is not committed
const version: { app?: string; api?: string } = fs.existsSync('version.json')
  ? (JSON.parse(fs.readFileSync('version.json', 'utf8')) as { app?: string; api?: string })
  : {}

// local https requires the county dev certificate — `yarn dev` runs
// dev/generate-certs.mjs first to create it. Fall back to plain http when the
// cert files are unavailable (e.g. off the county network) so dev still boots.
const serverOptions: ServerOptions = { port: 8080 }
if (fs.existsSync('dev/localhost.key') && fs.existsSync('dev/localhost.crt')) {
  serverOptions.https = {
    key: fs.readFileSync('dev/localhost.key'),
    cert: fs.readFileSync('dev/localhost.crt'),
  }
} else {
  console.warn(
    '\n[vite] dev/localhost.key or dev/localhost.crt missing — starting on HTTP.' +
      '\n       Run `yarn certs` (on the county network) to enable HTTPS.\n'
  )
}

// https://vitejs.dev/config/
export default defineConfig({
    base: '/code-enforcement/app/',
    plugins: [
        VueRouter(),
        Layouts(),
        Vue({
            template: {transformAssetUrls},
        }),
        // https://github.com/vuetifyjs/vuetify-loader/tree/master/packages/vite-plugin#readme
        Vuetify({
            autoImport: true,
            styles: {
                configFile: 'src/styles/settings.scss',
            },
        }),
        Components(),
        Fonts({
            google: {
                families: [
                    {
                        name: 'Open Sans',
                        styles: 'ital,wght@0,300;0,400;0,600;0,700;1,300;1,400;1,600;1,700',
                    },
                    {
                        name: 'Libre Caslon Text',
                        styles: 'ital,wght@0,400;0,700;1,400',
                    }
                ],
            },
        }),
        AutoImport({
            imports: [
                'vue',
                VueRouterAutoImports,
                {
                    // add any other imports you were relying on
                    'vue-router': ['useLink']
                },
            ],
            dts: true,
            eslintrc: {
                enabled: true,
            },
            vueTemplate: true,
        }),
    ],
    envPrefix:[
        'VITE_',
        'VUE_APP_',
    ],
    define: {
        'process.env': {},
        '__APP_VERSION__': JSON.stringify(version.app ?? ''),
        '__API_VERSION__': JSON.stringify(version.api ?? '')
    },
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
        extensions: [
            '.js',
            '.json',
            '.jsx',
            '.mjs',
            '.ts',
            '.tsx',
            '.vue',
        ],
    },
    server: serverOptions,
})
