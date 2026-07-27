<script setup lang="ts">
import {computed, onMounted, Ref, ref, watch} from "vue";
import {mdiAlert, mdiChartBox, mdiFilePdfBox} from "@mdi/js";
import IMonthlyReport from "@/interfaces/api/IMonthlyReport";
import UiState from "@/models/UiState";
import * as constants from "@/constants";
import {useMunicipalityStore} from "@/store/municipality.store";
import {useUiStore} from "@/store/ui.store";
import PageToolbar from "@/components/page-toolbar.vue";
import type {VDataTable} from 'vuetify/components'
import MyApiService from "@/services/MyApiService";

const ui: Ref<UiState> = ref(new UiState())
const uiStore = useUiStore()
const municipalityStore = useMunicipalityStore()

const title: string = 'Monthly Report'
let report: Ref<IMonthlyReport | undefined> = ref(undefined)

//`municipalityId` is required by the API, so the page picks a town before it
//can report anything; `month` is YYYY-MM and defaults to the current month.
const month: Ref<string> = ref('')

const statTiles = computed((): { label: string, value: string }[] => {
  const stats = report.value?.stats
  if (!stats) {
    return []
  }
  return [
    {label: 'Open Cases', value: String(stats.openCases)},
    {label: 'Opened This Month', value: String(stats.openedThisPeriod)},
    {label: 'Closed This Month', value: String(stats.closedThisPeriod)},
    {label: 'Reinspections Due', value: String(stats.reinspectionsDue)},
    {label: 'Fines Issued', value: String(stats.finesIssued)},
    {label: 'Collected', value: constants.formatCurrency(stats.finesCollected)},
  ]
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
    title: 'Address',
    align: 'start',
    sortable: true,
    value: 'address'
  },
  {
    title: 'Status',
    align: 'start',
    sortable: true,
    value: 'status'
  },
  {
    title: 'Last Action',
    align: 'start',
    sortable: true,
    value: 'lastActionType'
  },
  {
    title: 'When',
    align: 'start',
    sortable: true,
    value: 'lastActionAt'
  }
]

const query = (): string =>
  '?municipalityId=' + (municipalityStore.selectedId ?? '') + (month.value ? '&month=' + month.value : '')

watch([month, () => municipalityStore.selectedId], () => {
  _entry()
})

const _entry = async () => {
  report.value = undefined
  ui.value.loadingError.reset()

  if (!municipalityStore.selectedId) {
    return
  }

  ui.value.loading = true
  try {
    const apiResponse = await MyApiService.get('/report/monthly' + query());
    report.value = await apiResponse.json();
  } catch (e: unknown) {
    ui.value.loadingError.error = true
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Error building the monthly report'
    }
  } finally {
    ui.value.loading = false
  }
}

const downloadPdf = async () => {
  ui.value.downloading = true
  try {
    await MyApiService.getDownload('/report/monthly/pdf' + query())
  } catch (e: unknown) {
    if (e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({message: 'Failed to generate the report PDF', color: 'error'})
    }
  } finally {
    ui.value.downloading = false
  }
}

onMounted(async (): Promise<void> => {
  await municipalityStore.load()
  //default to the first town the user can see, so the page has something to show
  if (!municipalityStore.selectedId && municipalityStore.municipalities.length > 0) {
    municipalityStore.selectedId = municipalityStore.municipalities[0]._id
  }
  _entry()
})
</script>

<template>
  <page-toolbar :title="title">
    <v-btn v-if="report"
           color="primary"
           :prepend-icon="mdiFilePdfBox"
           :loading="ui.downloading"
           @click="downloadPdf">
      Download PDF
    </v-btn>
  </page-toolbar>


  <v-container>
    <v-row>
      <v-col cols="12" md="4">
        <municipality-filter></municipality-filter>
      </v-col>
      <v-col cols="12" md="4">
        <v-text-field v-model="month"
                      type="month"
                      label="Month"
                      density="compact"
                      hide-details
                      hint="Defaults to the current month"></v-text-field>
      </v-col>
    </v-row>

    <v-alert v-if="!municipalityStore.selectedId" type="info" class="mt-4">
      Choose a municipality to build its monthly report.
    </v-alert>

    <v-skeleton-loader v-else-if="ui.loading" type="card, table" class="mt-4"></v-skeleton-loader>

    <v-alert v-else-if="ui.loadingError.error"
             :text="ui.loadingError.errorMessage"
             type="warning"
             :icon="mdiAlert"
             class="mt-4"></v-alert>

    <template v-else-if="report">
      <div class="text-headline-large mt-4 mb-2">
        <v-icon>{{ mdiChartBox }}</v-icon>
        {{ report.municipalityName }} — {{ report.periodLabel }}
      </div>

      <v-row>
        <v-col v-for="tile in statTiles" :key="tile.label" cols="6" md="2">
          <v-card variant="tonal">
            <v-card-text>
              <div class="text-headline-large">{{ tile.value }}</div>
              <div class="text-body-small">{{ tile.label }}</div>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <div class="text-title-large mt-6 mb-2">Open Cases</div>

      <v-data-table :headers="headers" :items="report.rows" :items-per-page="-1">
        <template #[`item.status`]="{ value }">
          <v-chip size="small">{{ constants.labelFor(constants.CASE_STATUSES, value) }}</v-chip>
        </template>
        <template #[`item.lastActionType`]="{ value }">
          {{ constants.labelFor(constants.CASE_ACTION_TYPES, value) || '—' }}
        </template>
        <template #[`item.lastActionAt`]="{ value }">
          {{ value || '—' }}
        </template>
      </v-data-table>
    </template>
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
