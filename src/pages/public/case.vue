<script setup lang="ts">
import {onMounted, onUnmounted, Ref, ref, watch} from "vue";
import {mdiAlert, mdiMagnify} from "@mdi/js";
import IPublicCase from "@/interfaces/api/IPublicCase";
import IPublicMunicipality from "@/interfaces/api/IPublicMunicipality";
import * as constants from "@/constants";
import {useRoute} from "vue-router";
import MyApiService from "@/services/MyApiService";

/**
 * The unauthenticated case lookup, reached from a town's own website — typically
 * as `/public/case?municipality=OAKLAND`, which brands the page.
 *
 * The API returns a hand-built allowlist projection: case number, town, status,
 * dates, action *types*, and inspection photos. There is deliberately no
 * summary, officer, reporter detail, letter text or fine amount here, and this
 * page must never ask for more than the projection gives.
 */
const route = useRoute()

//This page's states are search-driven rather than load-driven, so it tracks
//`searching` / `searchError` directly instead of a UiState load cycle.
const municipality: Ref<IPublicMunicipality | undefined> = ref(undefined)

const caseNumber: Ref<string> = ref('')
const address: Ref<string> = ref('')
const searchBy: Ref<string> = ref('caseNumber')

const searching: Ref<boolean> = ref(false)
const searched: Ref<boolean> = ref(false)
const searchError: Ref<string> = ref('')
const results: Ref<IPublicCase[]> = ref([])

//inspection photos, fetched as object urls because the photo route is on the
//api rather than at an address a plain <img src> could reach
const photoUrls: Ref<Record<string, string>> = ref({})

const _loadMunicipality = async () => {
  const code = (route.query.municipality as string | undefined)?.toUpperCase()
  if (!code) {
    return
  }
  try {
    const apiResponse = await MyApiService.get('/public/municipality/' + code, {}, false);
    municipality.value = await apiResponse.json();
  } catch {
    //an unbranded lookup page still works
    municipality.value = undefined
  }
}

const search = async () => {
  searchError.value = ''
  results.value = []
  _revokePhotoUrls()

  const term = searchBy.value === 'caseNumber' ? caseNumber.value.trim() : address.value.trim()
  if (term === '') {
    searchError.value = searchBy.value === 'caseNumber'
      ? 'Enter a case number.'
      : 'Enter a property address.'
    return
  }

  searching.value = true
  try {
    const query = searchBy.value === 'caseNumber'
      ? '?caseNumber=' + encodeURIComponent(term)
      : '?address=' + encodeURIComponent(term)
    const apiResponse = await MyApiService.get('/public/case/lookup' + query, {}, false);
    const data = await apiResponse.json()

    //a case-number lookup returns one case, an address lookup returns a list
    results.value = Array.isArray(data) ? data : [data]
    searched.value = true

  } catch (e: unknown) {
    searched.value = true
    searchError.value = e instanceof Error
      ? e.message
      : 'No case was found.'
  } finally {
    searching.value = false
  }
}

const _loadPhotoUrls = async () => {
  for (const publicCase of results.value) {
    for (const inspection of publicCase.inspections) {
      for (const photoUrl of inspection.photoUrls) {
        if (photoUrls.value[photoUrl]) {
          continue
        }
        try {
          photoUrls.value[photoUrl] = await MyApiService.getObjectUrl(photoUrl, false)
        } catch {
          //a missing photo just renders no thumbnail
        }
      }
    }
  }
}

const _revokePhotoUrls = () => {
  for (const url of Object.values(photoUrls.value)) {
    window.URL.revokeObjectURL(url)
  }
  photoUrls.value = {}
}

watch(results, () => {
  _loadPhotoUrls()
})

onMounted((): void => {
  _loadMunicipality()
})

onUnmounted((): void => {
  _revokePhotoUrls()
})

const statusColor = (value: string): string => {
  if (value === 'closed') {
    return 'success'
  }
  if (value === 'violationIssued') {
    return 'error'
  }
  if (value === 'warningIssued') {
    return 'warning'
  }
  return 'primary'
}
</script>

<template>
  <v-container class="py-8" style="max-width: 800px">

    <public-municipality-header :municipality="municipality"
                                subtitle="Code Enforcement Case Lookup"></public-municipality-header>

    <p class="text-body-large mb-6">
      Look up the status of a code enforcement case by its case number, or find the cases
      recorded at a property address. Only the case status and dates are published — case
      notes, officer details, and the people who reported a concern are not.
    </p>

    <v-row>
      <v-col cols="12" md="4">
        <v-select v-model="searchBy"
                  :items="[{value:'caseNumber', title:'Case Number'},{value:'address', title:'Property Address'}]"
                  label="Search by"></v-select>
      </v-col>
      <v-col cols="12" md="6">
        <v-text-field v-if="searchBy=='caseNumber'"
                      v-model="caseNumber"
                      label="Case Number"
                      @keyup.enter="search"></v-text-field>
        <v-text-field v-else
                      v-model="address"
                      label="Property Address"
                      @keyup.enter="search"></v-text-field>
      </v-col>
      <v-col cols="12" md="2" class="align-self-center">
        <v-btn color="primary" :prepend-icon="mdiMagnify" :loading="searching" @click="search">
          Search
        </v-btn>
      </v-col>
    </v-row>

    <v-alert v-if="searchError" :text="searchError" type="warning" :icon="mdiAlert" class="mt-4"></v-alert>

    <v-skeleton-loader v-else-if="searching" type="card" class="mt-4"></v-skeleton-loader>

    <v-alert v-else-if="searched && results.length==0" type="info" class="mt-4">
      No cases were found.
    </v-alert>

    <v-card v-for="publicCase in results"
            :key="publicCase.caseNumber"
            class="mt-4"
            variant="tonal">
      <v-card-item :title="publicCase.caseNumber" :subtitle="publicCase.municipalityName"></v-card-item>
      <v-card-text>
        <v-chip size="small" :color="statusColor(publicCase.status)" class="mb-3">
          {{ constants.labelFor(constants.CASE_STATUSES, publicCase.status) }}
        </v-chip>

        <div class="text-body-medium">
          Opened {{ constants.formatDate(publicCase.openedAt) }}
          <span v-if="publicCase.closedAt">· Closed {{ constants.formatDate(publicCase.closedAt) }}</span>
        </div>

        <template v-if="publicCase.actions.length>0">
          <div class="text-title-large mt-4 mb-1">History</div>
          <v-list density="compact" bg-color="transparent">
            <v-list-item v-for="(action, actionIndex) in publicCase.actions"
                         :key="publicCase.caseNumber + '-action-' + actionIndex"
                         :title="constants.labelFor(constants.CASE_ACTION_TYPES, action.type)"
                         :subtitle="constants.formatDate(action.at)"></v-list-item>
          </v-list>
        </template>

        <template v-if="publicCase.inspections.length>0">
          <div class="text-title-large mt-4 mb-1">Inspections</div>
          <div v-for="(inspection, inspectionIndex) in publicCase.inspections"
               :key="publicCase.caseNumber + '-inspection-' + inspectionIndex"
               class="mb-3">
            <div class="text-body-medium">{{ constants.formatDate(inspection.at) }}</div>
            <v-img v-for="photoUrl in inspection.photoUrls"
                   :key="photoUrl"
                   :src="photoUrls[photoUrl]"
                   width="140"
                   height="140"
                   cover
                   class="d-inline-block mr-2 mt-2 rounded"></v-img>
          </div>
        </template>
      </v-card-text>
    </v-card>

  </v-container>
</template>

<route lang="json">
{
"meta": {
"requiresAuth": false,
"requiredRoles": [],
"layout": "public"
}
}
</route>
