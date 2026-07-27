<script setup lang="ts">
import {onMounted} from "vue";
import {useMunicipalityStore} from "@/store/municipality.store";

/**
 * The shared town picker for list screens. Bound straight to the municipality
 * store, so the choice carries across pages and survives a reload; pages watch
 * `municipalityStore.selectedId` and reload themselves when it changes.
 */
const municipalityStore = useMunicipalityStore()

onMounted((): void => {
  municipalityStore.load()
})
</script>

<template>
  <v-select v-model="municipalityStore.selectedId"
            :items="municipalityStore.municipalities"
            item-title="name"
            item-value="_id"
            :loading="municipalityStore.loading"
            label="Municipality"
            density="compact"
            clearable
            hide-details></v-select>
</template>
