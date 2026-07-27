<template>
  <v-app>
    <v-main>
      <router-view />
    </v-main>
  </v-app>
</template>

<script lang="ts" setup>
//The unauthenticated shell for /public/*. Deliberately bare: no AppBar, no
//navigation, no sign-in menu and no data-sync chrome, because a resident
//arriving from their town's website has no account here and nothing to
//navigate to. Pages carry their own municipality branding header instead.
</script>
