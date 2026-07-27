<script setup lang="ts">
import {onMounted, Ref, ref, watch} from "vue"
import {mdiAlert, mdiFilterRemoveOutline} from "@mdi/js";
import IComplaint from "@/interfaces/api/IComplaint";
import UiState from "@/models/UiState";
import * as constants from "@/constants";
import {useMunicipalityStore} from "@/store/municipality.store";
import PageToolbar from "@/components/page-toolbar.vue";
import type {VDataTable} from 'vuetify/components'
import MyApiService from "@/services/MyApiService";

//Complaints are written by the public tip endpoint and by town officials, never
//from these screens, so there is no Add button. The officer's job here is
//triage, which happens on the detail page.
const ui: Ref<UiState> = ref(new UiState())
const municipalityStore = useMunicipalityStore()

const title: string = 'Complaints'
let complaints: Ref<IComplaint[]> = ref([])

//filters — new tips first, because untriaged tips are the work
const status: Ref<string | null> = ref('new')

type ReadonlyHeaders = VDataTable['$props']['headers']
const headers: ReadonlyHeaders = [
  {
    title: 'Submitted',
    align: 'start',
    sortable: true,
    value: 'submittedAt'
  },
  {
    title: 'Status',
    align: 'start',
    sortable: true,
    value: 'status'
  },
  {
    title: 'Reported Address',
    align: 'start',
    sortable: true,
    value: 'propertyAddressRaw'
  },
  {
    title: 'Description',
    align: 'start',
    sortable: false,
    value: 'description'
  },
  {
    title: 'Reporter',
    align: 'start',
    sortable: true,
    value: 'reporterName'
  },
  {
    title: 'Municipality',
    align: 'start',
    sortable: true,
    value: 'municipalityId'
  },
  {
    title: '',
    value: `_id`,
    align: 'end',
    sortable: false
  }
]

const statusColor = (value: string): string => {
  if (value === 'new') {
    return 'warning'
  }
  if (value === 'dismissed') {
    return 'grey'
  }
  return 'success'
}

const excerpt = (value: string): string =>
  value.length > 90 ? value.slice(0, 90).trimEnd() + '…' : value

const resetFilters = () => {
  status.value = 'new'
  municipalityStore.selectedId = null
}

watch([status, () => municipalityStore.selectedId], () => {
  _entry()
})

const _entry = async () => {
  ui.value.loading = true;
  ui.value.loadingError.reset()

  try {
    const query = (status.value ? '&status=' + status.value : '') + municipalityStore.filterQuery
    let apiResponse = await MyApiService.get('/complaint?limit=10000' + query);
    complaints.value = await apiResponse.json();
  }
  catch (e: unknown) {
    ui.value.loadingError.error = true
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Error getting complaints'
    }
  }
  finally {
    ui.value.loading = false;
  }
}

onMounted((): void => {
  municipalityStore.load()
  _entry()
})
</script>

<template>
  <page-toolbar :title="title">
    <v-btn variant="text"
           size="small"
           color="primary"
           v-if="status!='new' || municipalityStore.selectedId"
           @click="resetFilters">
      <v-icon :icon="mdiFilterRemoveOutline"></v-icon>
      <v-tooltip activator="parent" location="bottom">Reset filters to new complaints in every town</v-tooltip>
    </v-btn>
  </page-toolbar>


  <v-container>
    <v-row>
      <v-col cols="12" md="4">
        <v-select v-model="status"
                  :items="constants.COMPLAINT_STATUSES"
                  label="Status"
                  density="compact"
                  clearable
                  hide-details></v-select>
      </v-col>
      <v-col cols="12" md="4">
        <municipality-filter></municipality-filter>
      </v-col>
    </v-row>

    <v-skeleton-loader v-if="ui.loading" type="table" class="mt-4"></v-skeleton-loader>

    <v-alert v-else-if="!ui.loading && ui.loadingError.error" :text="ui.loadingError.errorMessage" type="warning" :icon="mdiAlert" class="mt-4"></v-alert>

    <v-data-table v-else :headers="headers" :items="complaints" :items-per-page="-1" class="mt-4">
      <template #[`item.submittedAt`]="{ value }">
        {{ constants.formatDateTime(value) }}
      </template>
      <template #[`item.status`]="{ value }">
        <v-chip size="small" :color="statusColor(value)">
          {{ constants.labelFor(constants.COMPLAINT_STATUSES, value) }}
        </v-chip>
      </template>
      <template #[`item.description`]="{ value }">
        {{ excerpt(value ?? '') }}
      </template>
      <template #[`item.municipalityId`]="{ value }">
        {{ municipalityStore.nameFor(value) }}
      </template>
      <template #[`item._id`]="{ value }">
        <v-btn size="small" variant="tonal" color="primary" :to="'/complaint/' + value">Detail</v-btn>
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
