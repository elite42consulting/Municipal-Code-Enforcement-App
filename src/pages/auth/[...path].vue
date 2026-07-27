<script setup lang="ts">
import {useRoute, useRouter} from 'vue-router'
import {mdiLogin} from "@mdi/js";
import {useUserStore} from "@/store/user.store";

//configuration
const userStore = useUserStore()
const router = useRouter()
const route = useRoute()

let message: string = ''
if (route.query.message && typeof route.query.message == 'string') {
  message = route.query.message ?? ''
}

//actions
const signInAgain = () => {
  userStore.reset()
  router.replace('/auth/sign-in')
}

</script>

<template>
  <v-container>
    <v-alert type="success" v-if="userStore.isSignedIn">Authentication: <strong>Success</strong></v-alert>
    <v-alert type="error" v-else>Authentication: <strong>Failed</strong></v-alert>

    <div class="mb-4">{{ message }}</div>

    <v-btn @click="signInAgain" class="primary">
      <v-icon left>{{ mdiLogin }}</v-icon>
      Try Signing In Again
    </v-btn>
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
