<script setup lang="ts">
import {mdiAlert} from "@mdi/js";
</script>

<template>
  <v-container>
    <h1 class="text-display-large mb-10">Page Not Found</h1>

    <v-alert type="warning" :icon="mdiAlert">
      <div><strong>URL Does Not Exist</strong></div>
      <div class="mb-2">This link is not valid.</div>
      <RouterLink to="/" class="button is-primary">Go Home</RouterLink>
    </v-alert>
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
