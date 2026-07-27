<script setup lang="ts">
import {onMounted, Ref, ref, watch} from "vue"
import {mdiAlert, mdiFilterRemoveOutline} from "@mdi/js";
import IFine, {fineAmountPaid, fineBalance} from "@/interfaces/api/IFine";
import UiState from "@/models/UiState";
import * as constants from "@/constants";
import {useMunicipalityStore} from "@/store/municipality.store";
import PageToolbar from "@/components/page-toolbar.vue";
import type {VDataTable} from 'vuetify/components'
import MyApiService from "@/services/MyApiService";

//Fines are created by the case workflow's issueViolation transition, never from
//these screens, so there is no Add button. The clerk's job here is collection.
const ui: Ref<UiState> = ref(new UiState())
const municipalityStore = useMunicipalityStore()

const title: string = 'Fines'
let fines: Ref<IFine[]> = ref([])

//filters — open fines first, which is the clerk's daily working query
const status: Ref<string | null> = ref('open')

type ReadonlyHeaders = VDataTable['$props']['headers']
const headers: ReadonlyHeaders = [
  {
    title: 'Issued',
    align: 'start',
    sortable: true,
    value: 'issuedAt'
  },
  {
    title: 'Case',
    align: 'start',
    sortable: true,
    value: 'caseNumber'
  },
  {
    title: 'Property',
    align: 'start',
    sortable: true,
    value: 'propertyAddress'
  },
  {
    title: 'Amount',
    align: 'end',
    sortable: true,
    value: 'amount'
  },
  {
    title: 'Paid',
    align: 'end',
    sortable: false,
    value: 'payments'
  },
  {
    title: 'Balance',
    align: 'end',
    sortable: false,
    value: 'balance'
  },
  {
    title: 'Due',
    align: 'start',
    sortable: true,
    value: 'dueAt'
  },
  {
    title: 'Status',
    align: 'start',
    sortable: true,
    value: 'status'
  },
  {
    title: '',
    value: `_id`,
    align: 'end',
    sortable: false
  }
]

const statusColor = (value: string): string => {
  if (value === 'paid') {
    return 'success'
  }
  if (value === 'void') {
    return 'grey'
  }
  return 'warning'
}

const resetFilters = () => {
  status.value = 'open'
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
    let apiResponse = await MyApiService.get('/fine?limit=10000' + query);
    fines.value = await apiResponse.json();
  }
  catch (e: unknown) {
    ui.value.loadingError.error = true
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Error getting fines'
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
           v-if="status!='open' || municipalityStore.selectedId"
           @click="resetFilters">
      <v-icon :icon="mdiFilterRemoveOutline"></v-icon>
      <v-tooltip activator="parent" location="bottom">Reset filters to open fines in every town</v-tooltip>
    </v-btn>
  </page-toolbar>


  <v-container>
    <v-row>
      <v-col cols="12" md="4">
        <v-select v-model="status"
                  :items="constants.FINE_STATUSES"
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

    <v-data-table v-else :headers="headers" :items="fines" :items-per-page="-1" class="mt-4">
      <template #[`item.issuedAt`]="{ value }">
        {{ constants.formatDate(value) }}
      </template>
      <template #[`item.caseNumber`]="{ value, item }">
        <v-btn size="small" variant="text" color="primary" :to="'/case/' + item.caseId">
          {{ value || 'Case' }}
        </v-btn>
      </template>
      <template #[`item.amount`]="{ value }">
        {{ constants.formatCurrency(value) }}
      </template>
      <template #[`item.payments`]="{ item }">
        {{ constants.formatCurrency(fineAmountPaid(item)) }}
      </template>
      <template #[`item.balance`]="{ item }">
        {{ constants.formatCurrency(fineBalance(item)) }}
      </template>
      <template #[`item.dueAt`]="{ value, item }">
        <template v-if="item.status=='open' && constants.daysOverdue(value)">
          <v-chip size="small" color="error">
            {{ constants.daysOverdue(value) }}d past due
          </v-chip>
        </template>
        <template v-else>
          {{ constants.formatDate(value) }}
        </template>
      </template>
      <template #[`item.status`]="{ value }">
        <v-chip size="small" :color="statusColor(value)">
          {{ constants.labelFor(constants.FINE_STATUSES, value) }}
        </v-chip>
      </template>
      <template #[`item._id`]="{ value }">
        <v-btn size="small" variant="tonal" color="primary" :to="'/fine/' + value">Detail</v-btn>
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
"requiredRoles": ["CodeEnforcement.Clerk"]
}
}
</route>
