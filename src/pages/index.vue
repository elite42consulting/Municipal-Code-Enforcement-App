<script lang="ts" setup>
import {computed, onMounted, Ref, ref} from "vue";
import {mdiAlert, mdiCalendarClock, mdiClipboardCheckOutline} from "@mdi/js";
import ICodeCase, {ICaseDashboard} from "@/interfaces/api/ICodeCase";
import IProperty from "@/interfaces/api/IProperty";
import {addressOneLine} from "@/interfaces/api/IAddress";
import UiState from "@/models/UiState";
import * as constants from "@/constants";
import navigationItems, {type INavigation} from "@/router/navigation";
import {useMunicipalityStore} from "@/store/municipality.store";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";
import type {VDataTable} from 'vuetify/components'
import MyApiService from "@/services/MyApiService";

/**
 * The officer's work queue. GET /case/dashboard returns every open case in the
 * officer's own municipalities, split into the ones whose cure period has
 * lapsed and everything else — the mechanism that makes cases actually get
 * followed up. A user with no officer scope (a clerk, a viewer, or someone not
 * yet assigned to a town) gets an empty payload, so they see the section
 * launcher instead.
 */
const ui: Ref<UiState> = ref(new UiState())
const userStore = useUserStore()
const municipalityStore = useMunicipalityStore()

const title: string = 'Code Enforcement'
let dashboard: Ref<ICaseDashboard | undefined> = ref(undefined)
let properties: Ref<IProperty[]> = ref([])

const hasWork = computed((): boolean =>
  (dashboard.value?.reinspectionDue.length ?? 0) + (dashboard.value?.active.length ?? 0) > 0
)

const sections = computed((): INavigation[] =>
  navigationItems.filter(item => item.path !== '/' && (userStore.user?.canViewNavigationItem(item) ?? false))
)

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
    title: 'Property',
    align: 'start',
    sortable: true,
    value: 'propertyId'
  },
  {
    title: 'Status',
    align: 'start',
    sortable: true,
    value: 'status'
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
  if (value === 'violationIssued') {
    return 'error'
  }
  if (value === 'warningIssued') {
    return 'warning'
  }
  return 'primary'
}

const _loadProperties = async (cases: ICodeCase[]) => {
  if (cases.length === 0) {
    return
  }
  try {
    const apiResponse = await MyApiService.get('/property?limit=10000');
    properties.value = await apiResponse.json();
  } catch {
    //addresses are a display convenience; the queue still renders without them
    properties.value = []
  }
}

const _entry = async () => {
  ui.value.loading = true;

  try {
    let apiResponse = await MyApiService.get('/case/dashboard');
    dashboard.value = await apiResponse.json();
  }
  catch (e: unknown) {
    ui.value.loadingError.error = true
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Error getting the case dashboard'
    }
  }
  finally {
    ui.value.loading = false;
  }

  _loadProperties([...(dashboard.value?.reinspectionDue ?? []), ...(dashboard.value?.active ?? [])])
}

onMounted((): void => {
  municipalityStore.load()
  _entry()
})
</script>

<template>
  <page-toolbar :title="title"></page-toolbar>

  <v-container>
    <v-skeleton-loader v-if="ui.loading" type="table"></v-skeleton-loader>

    <v-alert v-else-if="ui.loadingError.error"
             :text="ui.loadingError.errorMessage"
             type="warning"
             :icon="mdiAlert"></v-alert>

    <template v-else-if="hasWork">
      <template v-if="(dashboard?.reinspectionDue.length ?? 0) > 0">
        <div class="text-title-large mb-2">
          <v-icon color="warning">{{ mdiCalendarClock }}</v-icon>
          Reinspection Due ({{ dashboard?.reinspectionDue.length }})
        </div>

        <v-data-table :headers="headers"
                      :items="dashboard?.reinspectionDue ?? []"
                      :items-per-page="-1"
                      class="mb-6">
          <template #[`item.propertyId`]="{ value }">
            {{ propertyAddresses[value] ?? value }}
          </template>
          <template #[`item.status`]="{ value }">
            <v-chip size="small" :color="statusColor(value)">
              {{ constants.labelFor(constants.CASE_STATUSES, value) }}
            </v-chip>
          </template>
          <template #[`item.curePeriodDueAt`]="{ value }">
            <v-chip size="small" color="warning">
              {{ constants.daysOverdue(value) }}d overdue
            </v-chip>
          </template>
          <template #[`item._id`]="{ value }">
            <v-btn size="small" variant="tonal" color="primary" :to="'/case/' + value">Detail</v-btn>
          </template>
          <template #[`header._id`]>

          </template>
        </v-data-table>
      </template>

      <div class="text-title-large mb-2">
        <v-icon>{{ mdiClipboardCheckOutline }}</v-icon>
        Open Cases ({{ dashboard?.active.length ?? 0 }})
      </div>

      <v-alert v-if="(dashboard?.active.length ?? 0) == 0" type="info" density="compact">
        Every open case is overdue for reinspection.
      </v-alert>

      <v-data-table v-else :headers="headers" :items="dashboard?.active ?? []" :items-per-page="-1">
        <template #[`item.propertyId`]="{ value }">
          {{ propertyAddresses[value] ?? value }}
        </template>
        <template #[`item.status`]="{ value }">
          <v-chip size="small" :color="statusColor(value)">
            {{ constants.labelFor(constants.CASE_STATUSES, value) }}
          </v-chip>
        </template>
        <template #[`item.curePeriodDueAt`]="{ value }">
          {{ constants.formatDate(value) }}
        </template>
        <template #[`item._id`]="{ value }">
          <v-btn size="small" variant="tonal" color="primary" :to="'/case/' + value">Detail</v-btn>
        </template>
        <template #[`header._id`]>

        </template>
      </v-data-table>
    </template>

    <template v-else>
      <v-row>
        <v-col v-for="section in sections" :key="section.path" cols="12" sm="6" md="4">
          <v-card :to="section.path" variant="tonal">
            <v-card-item :prepend-icon="section.mdiIcon" :title="section.text"></v-card-item>
          </v-card>
        </v-col>
      </v-row>

      <v-alert v-if="sections.length==0" type="info" class="mt-4">
        Your account has no code enforcement roles yet. Ask an administrator to assign you to a
        municipality as an officer or clerk.
      </v-alert>
    </template>
  </v-container>
</template>

<route lang="json">
{
"meta": {
"requiresAuth": true,
"requiredRoles": []
}
}
</route>
