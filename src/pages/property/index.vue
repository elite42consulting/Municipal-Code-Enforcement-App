<script setup lang="ts">
import {computed, onMounted, Ref, ref, watch} from "vue"
import {mdiAlert, mdiFilterRemoveOutline} from "@mdi/js";
import IMunicipality from "@/interfaces/api/IMunicipality";
import IProperty from "@/interfaces/api/IProperty";
import {addressOneLine} from "@/interfaces/api/IAddress";
import UiState from "@/models/UiState";
import * as constants from "@/constants";
import PageToolbar from "@/components/page-toolbar.vue";
import type {VDataTable} from 'vuetify/components'
import MyApiService from "@/services/MyApiService";

//Properties are created by the API's propertyResolver (complaint triage / case
//opening geocodes an address and reuses or creates the property), so this list
//has no Add button: GET /property/new is not a route the API serves.
const ui: Ref<UiState> = ref(new UiState())

const title: string = 'Properties'
let properties: Ref<IProperty[]> = ref([])
let municipalities: Ref<IMunicipality[]> = ref([])

//filters
const municipalityId: Ref<string | null> = ref(null)

const municipalityNames = computed((): Record<string, string> => {
  const names: Record<string, string> = {}
  for (const municipality of municipalities.value) {
    names[municipality._id] = municipality.name
  }
  return names
})

type ReadonlyHeaders = VDataTable['$props']['headers']
const headers: ReadonlyHeaders = [
  {
    title: 'Address',
    align: 'start',
    sortable: true,
    value: 'formattedAddress'
  },
  {
    title: 'Municipality',
    align: 'start',
    sortable: true,
    value: 'municipalityId'
  },
  {
    title: 'Tax Account',
    align: 'start',
    sortable: true,
    value: 'taxAccountId'
  },
  {
    title: 'Geocode',
    align: 'start',
    sortable: true,
    value: 'geocodeStatus'
  },
  {
    title: '',
    value: `_id`,
    align: 'end',
    sortable: false
  }
]

const geocodeColor = (status: string): string => {
  if (status === 'ok') {
    return 'success'
  }
  if (status === 'failed') {
    return 'error'
  }
  return 'warning'
}

/** The address the API resolved, falling back to what the reporter entered. */
const displayFor = (property: IProperty): string =>
  property.formattedAddress !== '' ? property.formattedAddress : addressOneLine(property.displayAddress)

watch(municipalityId, () => {
  _loadProperties()
})

const _loadProperties = async () => {
  ui.value.loading = true;
  ui.value.loadingError.reset()

  try {
    const query = municipalityId.value ? '&municipalityId=' + municipalityId.value : ''
    let apiResponse = await MyApiService.get('/property?limit=10000' + query);
    properties.value = await apiResponse.json();
  }
  catch (e: unknown) {
    ui.value.loadingError.error = true
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Error getting properties'
    }
  }
  finally {
    ui.value.loading = false;
  }
}

const _loadMunicipalities = async () => {
  try {
    let apiResponse = await MyApiService.get('/municipality?limit=10000');
    municipalities.value = await apiResponse.json();
  }
  catch {
    //the municipality filter is an optional convenience; the table still works
    //without it, showing raw ids in the municipality column
    municipalities.value = []
  }
}

const _entry = async () => {
  _loadMunicipalities()
  _loadProperties()
}

onMounted((): void => {
  _entry()
})
</script>

<template>
  <page-toolbar :title="title">
    <v-btn variant="text"
           size="small"
           color="primary"
           v-if="municipalityId"
           @click="municipalityId = null">
      <v-icon :icon="mdiFilterRemoveOutline"></v-icon>
      <v-tooltip activator="parent" location="bottom">Clear the municipality filter</v-tooltip>
    </v-btn>
  </page-toolbar>


  <v-container>
    <v-row>
      <v-col cols="12" md="4">
        <v-select v-model="municipalityId"
                  :items="municipalities"
                  item-title="name"
                  item-value="_id"
                  clearable
                  density="compact"
                  label="Municipality"></v-select>
      </v-col>
    </v-row>

    <v-skeleton-loader v-if="ui.loading" type="table"></v-skeleton-loader>

    <v-alert v-else-if="!ui.loading && ui.loadingError.error" :text="ui.loadingError.errorMessage" type="warning" :icon="mdiAlert"></v-alert>

    <v-data-table v-else :headers="headers" :items="properties" :items-per-page="-1">
      <template #[`item.formattedAddress`]="{ item }">
        {{ displayFor(item) }}
      </template>
      <template #[`item.municipalityId`]="{ value }">
        {{ municipalityNames[value] ?? value }}
      </template>
      <template #[`item.geocodeStatus`]="{ value }">
        <v-chip size="small" :color="geocodeColor(value)">
          {{ constants.labelFor(constants.GEOCODE_STATUSES, value) }}
        </v-chip>
      </template>
      <template #[`item._id`]="{ value }">
        <v-btn size="small" variant="tonal" color="primary" :to="'/property/' + value">Detail</v-btn>
      </template>
      <template #[`header._id`]>

      </template>
    </v-data-table>
  </v-container>
</template>

<route lang="json">
{
"meta": {
"requiresAuth": true,
"requiredRoles": ["CodeEnforcement.Officer"]
}
}
</route>
