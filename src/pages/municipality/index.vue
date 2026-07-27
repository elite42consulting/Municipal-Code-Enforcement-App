<script setup lang="ts">
import {onMounted, Ref, ref} from "vue"
import {mdiAlert, mdiPlus} from "@mdi/js";
import IMunicipality from "@/interfaces/api/IMunicipality";
import UiState from "@/models/UiState";
import * as constants from "@/constants";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";
import type {VDataTable} from 'vuetify/components'
import MyApiService from "@/services/MyApiService";

const ui: Ref<UiState> = ref(new UiState())
const userStore = useUserStore()

const title: string = 'Municipalities'
let municipalities: Ref<IMunicipality[]> = ref([])

type ReadonlyHeaders = VDataTable['$props']['headers']
const headers: ReadonlyHeaders = [
  {
    title: 'Active',
    align: 'start',
    sortable: true,
    value: 'active'
  },
  {
    title: 'Name',
    align: 'start',
    sortable: true,
    value: 'name'
  },
  {
    title: 'Code',
    align: 'start',
    sortable: true,
    value: 'code'
  },
  {
    title: 'Cure Period (days)',
    align: 'end',
    sortable: true,
    value: 'defaultCurePeriodDays'
  },
  {
    title: 'Default Fine',
    align: 'end',
    sortable: true,
    value: 'fineDefaultAmount'
  },
  {
    title: 'Letter Templates',
    align: 'end',
    sortable: false,
    value: 'letterTemplates'
  },
  {
    title: '',
    value: `_id`,
    align: 'end',
    sortable: false
  }
]

const currency = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'})

const _entry = async () => {
  ui.value.loading = true;

  try {
    let apiResponse = await MyApiService.get('/municipality?limit=10000');
    municipalities.value = await apiResponse.json();
  }
  catch (e: unknown) {
    ui.value.loadingError.error = true
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Error getting municipalities'
    }
  }
  finally {
    ui.value.loading = false;
  }
}

onMounted((): void => {
  _entry()
})
</script>

<template>
  <page-toolbar :title="title">
    <v-btn color="primary" small to="/municipality/new" v-if="!ui.loading && !ui.loadingError.error && userStore.user?.hasRole(constants.ROLE_ADMIN)">
      <v-icon>{{ mdiPlus }}</v-icon>
      Add Municipality
    </v-btn>
  </page-toolbar>


  <v-container>
    <v-skeleton-loader v-if="ui.loading" type="table"></v-skeleton-loader>

    <v-alert v-else-if="!ui.loading && ui.loadingError.error" :text="ui.loadingError.errorMessage" type="warning" :icon="mdiAlert"></v-alert>

    <v-data-table v-else :headers="headers" :items="municipalities" :items-per-page="-1">
      <template #[`item.active`]="{ item }">
        <v-checkbox v-model="item.active" disabled></v-checkbox>
      </template>
      <template #[`item.fineDefaultAmount`]="{ value }">
        {{ currency.format(value ?? 0) }}
      </template>
      <template #[`item.letterTemplates`]="{ value }">
        {{ (value ?? []).length }} of {{ constants.LETTER_TYPES.length }}
      </template>
      <template #[`item._id`]="{ value }">
        <v-btn size="small" variant="tonal" color="primary" :to="'/municipality/' + value">Detail</v-btn>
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
"requiredRoles": ["CodeEnforcement.Admin"]
}
}
</route>
