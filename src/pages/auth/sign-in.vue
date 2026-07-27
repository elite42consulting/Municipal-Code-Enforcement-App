<script setup lang="ts">
import {useRoute, useRouter} from 'vue-router'
import {mdiAlert, mdiMicrosoft, mdiRefresh} from "@mdi/js";
import {useUserStore} from "@/store/user.store";
import {onMounted, Ref, watch} from "vue";
import * as constants from "@/constants";
import {useDataSyncStore} from "@/store/dataSync.store";
import {ApiError} from "@gcgov/apiservice";

//configuration
const userStore = useUserStore()
const router = useRouter()
const route = useRoute()
const dataSyncStore = useDataSyncStore()

let errorMessage: string = ''
let code: string = ''
if (route.query.errorMessage && typeof route.query.errorMessage == 'string') {
  errorMessage = route.query.errorMessage ?? ''
}
if (route.query.code && typeof route.query.code == 'string') {
  code = route.query.code ?? ''
}

//data
let signingIn: Ref<boolean> = ref(false)

//lifecycle
const _entry = async () => {
  if (userStore.isSignedIn) {
    signingIn.value = false
  } else if (code) {
    signingIn.value = true
    try {
      await userStore.exchangeAuthorizationGrantCode(code)
    } catch (e: unknown) {
      let code: string|number = 500
      let message: string = 'Unknown sign in error'

      if (e instanceof Error ) {
        message = e.message
      }
      if (e instanceof ApiError) {
        code = e.code ?? 500
      }
      await router.push({
        path: '/auth/error',
        query: {code: code ?? 500, message: message ?? 'Unknown sign in error'}
      })
      return
    }
  }

  if (userStore.isSignedIn) {
    if (dataSyncStore.useOffline && dataSyncStore.needDownloadSync) {
      dataSyncStore.syncDownloadData()
    }
    await router.push('/')
  }

}

watch(
  () => route.params,
  async() => {
    _entry()
  },
  {deep: true}
)

onMounted((): void => {
  _entry()
})
//methods
const authorizationGrantSignIn = (provider: string) => {
  const url = constants.VUE_APP_CODE_ENFORCEMENT_API_URL + 'auth/authorize?response_type=code&client_id=' + constants.VUE_APP_CODE_ENFORCEMENT_API_CLIENT_ID + '&scope=' + provider
  console.log(url)
  window.location.href = url
}


</script>

<template>

  <v-container>
    <div v-if="signingIn">
      <v-progress-circular
        class="mt-16"
        :size="70"
        :width="7"
        indeterminate
        color="blue"
      ></v-progress-circular>
    </div>


    <v-alert :icon="mdiAlert" type="error" class="mb-2" v-if="errorMessage">
      <v-row align="center">
        <v-col>
          <div v-html="errorMessage"></div>
        </v-col>
        <v-col cols="auto">
          <v-btn @click="authorizationGrantSignIn('microsoft')" flat color="transparent text-white" size="small">
            <v-icon small>{{ mdiRefresh }}</v-icon>
            Retry
          </v-btn>
        </v-col>
      </v-row>
    </v-alert>

    <div v-if="!signingIn">
      <v-btn color="primary" @click="authorizationGrantSignIn('microsoft')">
        <v-icon left>{{ mdiMicrosoft }}</v-icon>
        Microsoft Sign In
      </v-btn>

    </div>
  </v-container>
</template>

<style scoped>

</style>

<route lang="json">
{
"meta": {
"requiresAuth": false,
"requiredRoles": []
}
}
</route>
