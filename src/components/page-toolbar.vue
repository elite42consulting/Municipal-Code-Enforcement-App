<script setup lang="ts">
import {mdiChevronLeft} from "@mdi/js";

const props = defineProps<{
  title: string
  backTo?: string
}>()
</script>

<template>
  <v-toolbar elevation="1" class="position-sticky top-0 d-print-none" color="grey-lighten-4" style="top:0;z-index: 900">
    <v-toolbar-title>
      <v-btn v-if="props.backTo" :icon="mdiChevronLeft" :to="props.backTo" exact></v-btn>
      {{ props.title }}
    </v-toolbar-title>
    <v-spacer></v-spacer>
    <slot name="default"></slot>
  </v-toolbar>
</template>

<style scoped>

</style>
