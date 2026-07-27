<script setup lang="ts">
import {onUnmounted, ref, Ref, watch} from "vue";
import {mdiEmailOutline, mdiMapMarkerOutline, mdiPhoneOutline, mdiWeb} from "@mdi/js";
import IPublicMunicipality from "@/interfaces/api/IPublicMunicipality";
import MyApiService from "@/services/MyApiService";

/**
 * Branding header for the unauthenticated public pages: the town's own logo,
 * name, mailing address, contact details and accent color, so a resident
 * arriving from their municipality's website sees that municipality rather than
 * an unbranded county system.
 *
 * The logo is fetched through the api service with authentication switched off
 * — `GET /public/municipality/{code}/logo` is an unauthenticated route, and an
 * <img src> pointing at it directly would not carry the api base url or the
 * request headers the service adds.
 */
const props = defineProps<{
  municipality?: IPublicMunicipality
  subtitle?: string
}>()

const logoUrl: Ref<string> = ref('')

const revokeLogo = (): void => {
  if (logoUrl.value !== '') {
    window.URL.revokeObjectURL(logoUrl.value)
    logoUrl.value = ''
  }
}

watch(
  () => props.municipality?.code,
  async (): Promise<void> => {
    revokeLogo()
    if (!props.municipality?.hasLogo || !props.municipality?.logoUrl) {
      return
    }
    try {
      logoUrl.value = await MyApiService.getObjectUrl(props.municipality.logoUrl, false)
    } catch {
      //a missing logo just falls back to the town name on its own
      logoUrl.value = ''
    }
  },
  {immediate: true}
)

onUnmounted((): void => {
  revokeLogo()
})

const addressOneLine = (): string => {
  const address = props.municipality?.mailingAddress
  if (!address) {
    return ''
  }
  const parts: string[] = []
  const street = [address.line1, address.line2].filter(Boolean).join(' ').trim()
  if (street !== '') {
    parts.push(street)
  }
  const cityState = [address.city, address.state].filter(Boolean).join(', ')
  const cityStateZip = [cityState, address.zip].filter(Boolean).join(' ').trim()
  if (cityStateZip !== '') {
    parts.push(cityStateZip)
  }
  return parts.join(', ')
}
</script>

<template>
  <v-sheet v-if="props.municipality"
           class="pa-4 mb-6 rounded"
           :style="{ borderTop: '6px solid ' + props.municipality.primaryColorHex }"
           elevation="1">
    <v-row no-gutters>
      <v-col v-if="logoUrl" cols="auto" class="mr-4 align-self-center">
        <v-img :src="logoUrl" :alt="props.municipality.name + ' logo'" width="88" max-height="88"></v-img>
      </v-col>
      <v-col class="align-self-center">
        <div class="text-headline-large">{{ props.municipality.name }}</div>
        <div v-if="props.subtitle" class="text-body-large">{{ props.subtitle }}</div>

        <div class="text-body-small mt-2">
          <div v-if="addressOneLine()">
            <v-icon size="small">{{ mdiMapMarkerOutline }}</v-icon>
            {{ addressOneLine() }}
          </div>
          <div v-if="props.municipality.phone">
            <v-icon size="small">{{ mdiPhoneOutline }}</v-icon>
            {{ props.municipality.phone }}
          </div>
          <div v-if="props.municipality.email">
            <v-icon size="small">{{ mdiEmailOutline }}</v-icon>
            {{ props.municipality.email }}
          </div>
          <div v-if="props.municipality.websiteUrl">
            <v-icon size="small">{{ mdiWeb }}</v-icon>
            <a :href="props.municipality.websiteUrl" target="_blank" rel="noopener">
              {{ props.municipality.websiteUrl }}
            </a>
          </div>
        </div>
      </v-col>
    </v-row>
  </v-sheet>
</template>
