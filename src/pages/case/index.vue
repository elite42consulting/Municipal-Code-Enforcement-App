<script setup lang="ts">
import {computed, onMounted, Ref, ref, watch} from "vue"
import {mdiAlert, mdiFilterRemoveOutline, mdiPlus} from "@mdi/js";
import ICodeCase from "@/interfaces/api/ICodeCase";
import IProperty from "@/interfaces/api/IProperty";
import {addressOneLine} from "@/interfaces/api/IAddress";
import UiState from "@/models/UiState";
import * as constants from "@/constants";
import {useMunicipalityStore} from "@/store/municipality.store";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";
import type {VDataTable} from 'vuetify/components'
import MyApiService from "@/services/MyApiService";

const ui: Ref<UiState> = ref(new UiState())
const userStore = useUserStore()
const municipalityStore = useMunicipalityStore()

const title: string = 'Cases'
let cases: Ref<ICodeCase[]> = ref([])
let properties: Ref<IProperty[]> = ref([])

//filters
const status: Ref<string | null> = ref(null)

/**
 * Property addresses for the case rows. GET /case returns propertyId only, so
 * the addresses come from one extra request over the same municipality-scoped
 * working set rather than a fetch per row.
 */
const propertyAddresses = computed((): Record<string, string> => {
  const addresses: Record<string, string> = {}
  for (const property of properties.value) {
    addresses[property._id] = property.formattedAddress !== ''
      ? property.formattedAddress
      : addressOneLine(property.displayAddress)
  }
  return addresses
})

type ReadonlyHeaders = VDataTable['$props']['headers']
const headers: ReadonlyHeaders = [
  {
    title: 'Case',
    align: 'start',
    sortable: true,
    value: 'caseNumber'
  },
  {
    title: 'Status',
    align: 'start',
    sortable: true,
    value: 'status'
  },
  {
    title: 'Property',
    align: 'start',
    sortable: true,
    value: 'propertyId'
  },
  {
    title: 'Violation',
    align: 'start',
    sortable: true,
    value: 'violationType'
  },
  {
    title: 'Opened',
    align: 'start',
    sortable: true,
    value: 'openedAt'
  },
  {
    title: 'Cure Due',
    align: 'start',
    sortable: true,
    value: 'curePeriodDueAt'
  },
  {
    title: '',
    value: `_id`,
    align: 'end',
    sortable: false
  }
]

const statusColor = (value: string): string => {
  if (value === 'closed') {
    return 'grey'
  }
  if (value === 'violationIssued') {
    return 'error'
  }
  if (value === 'warningIssued') {
    return 'warning'
  }
  return 'primary'
}

const resetFilters = () => {
  status.value = null
  municipalityStore.selectedId = null
}

watch([status, () => municipalityStore.selectedId], () => {
  _entry()
})

const _loadProperties = async () => {
  try {
    const apiResponse = await MyApiService.get('/property?limit=10000' + municipalityStore.filterQuery);
    properties.value = await apiResponse.json();
  } catch {
    //addresses are a display convenience; the table still renders without them
    properties.value = []
  }
}

const _entry = async () => {
  ui.value.loading = true;
  ui.value.loadingError.reset()

  try {
    const query = (status.value ? '&status=' + status.value : '') + municipalityStore.filterQuery
    let apiResponse = await MyApiService.get('/case?limit=10000' + query);
    cases.value = await apiResponse.json();
  }
  catch (e: unknown) {
    ui.value.loadingError.error = true
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Error getting cases'
    }
  }
  finally {
    ui.value.loading = false;
  }

  _loadProperties()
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
           v-if="status || municipalityStore.selectedId"
           @click="resetFilters">
      <v-icon :icon="mdiFilterRemoveOutline"></v-icon>
      <v-tooltip activator="parent" location="bottom">Reset filters</v-tooltip>
    </v-btn>
    <v-btn color="primary" small to="/case/new" v-if="!ui.loading && !ui.loadingError.error && userStore.user?.hasRole(constants.ROLE_OFFICER)">
      <v-icon>{{ mdiPlus }}</v-icon>
      Add Case
    </v-btn>
  </page-toolbar>


  <v-container>
    <v-row>
      <v-col cols="12" md="4">
        <v-select v-model="status"
                  :items="constants.CASE_STATUSES"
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

    <v-data-table v-else :headers="headers" :items="cases" :items-per-page="-1" class="mt-4">
      <template #[`item.status`]="{ value }">
        <v-chip size="small" :color="statusColor(value)">
          {{ constants.labelFor(constants.CASE_STATUSES, value) }}
        </v-chip>
      </template>
      <template #[`item.propertyId`]="{ value }">
        {{ propertyAddresses[value] ?? value }}
      </template>
      <template #[`item.violationType`]="{ value }">
        {{ constants.labelFor(constants.VIOLATION_TYPES, value) }}
      </template>
      <template #[`item.openedAt`]="{ value }">
        {{ constants.formatDate(value) }}
      </template>
      <template #[`item.curePeriodDueAt`]="{ value, item }">
        <template v-if="item.status!='closed' && constants.daysOverdue(value)">
          <v-chip size="small" color="warning">
            {{ constants.daysOverdue(value) }}d overdue
          </v-chip>
        </template>
        <template v-else>
          {{ constants.formatDate(value) }}
        </template>
      </template>
      <template #[`item._id`]="{ value }">
        <v-btn size="small" variant="tonal" color="primary" :to="'/case/' + value">Detail</v-btn>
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
