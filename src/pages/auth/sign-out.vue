<script setup lang="ts">
import {useRoute, useRouter} from 'vue-router'
import {useUserStore} from "@/store/user.store";
import {onMounted, watch} from "vue";
import {useUiStore} from "@/store/ui.store";
import MyApiService from "@/services/MyApiService";

//configuration
const uiStore = useUiStore()
const userStore = useUserStore()
const router = useRouter()
const route = useRoute()

//data

//lifecycle
const _entry = async () => {
  if (!userStore.isSignedIn) {
    await router.push('/auth/sign-in')
  }

  try {
    await MyApiService.get('/auth/out')
  } catch (e) {
    console.log(e)
  }
  userStore.reset();

  uiStore.sendSnackbar({message: 'Signed out successfully', color: 'orange'})

  await router.push('/auth/sign-in')
}

watch(
  () => route.params,
  () => {
    _entry()
  },
  {deep: true}
)

onMounted((): void => {
  _entry()
})
//methods
</script>

<template>

  <v-container>
    <v-progress-circular class="mt-16" :size="70" :width="7" indeterminate color="blue"></v-progress-circular>
    <div>Signing Out</div>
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
