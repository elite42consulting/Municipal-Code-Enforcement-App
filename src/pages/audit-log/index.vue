<script setup lang="ts">
import {onMounted, Ref, ref} from "vue"
import {mdiAlert} from "@mdi/js";
import IAuditLog from "@/interfaces/api/IAuditLog";
import IUser from "@/interfaces/api/IUser";
import UiState from "@/models/UiState";
import * as constants from "@/constants";
import PageToolbar from "@/components/page-toolbar.vue";
import type {VDataTable} from 'vuetify/components'
import MyApiService from "@/services/MyApiService";

//One immutable row per workflow transition, admin-only on the server. Read-only
//and terminal: there is nothing to add, edit or delete, so no toolbar actions
//and no Detail column — `payloadJson` is shown expanded in the row instead.
const ui: Ref<UiState> = ref(new UiState())

const title: string = 'Audit Log'
let auditLogs: Ref<IAuditLog[]> = ref([])
let users: Ref<IUser[]> = ref([])

type ReadonlyHeaders = VDataTable['$props']['headers']
const headers: ReadonlyHeaders = [
  {
    title: 'When',
    align: 'start',
    sortable: true,
    value: 'at'
  },
  {
    title: 'Actor',
    align: 'start',
    sortable: true,
    value: 'actorUserId'
  },
  {
    title: 'Entity',
    align: 'start',
    sortable: true,
    value: 'entityType'
  },
  {
    title: 'Event',
    align: 'start',
    sortable: true,
    value: 'event'
  },
  {
    title: 'Transition',
    align: 'start',
    sortable: false,
    value: 'to'
  }
]

const userName = (userId: string | null): string => {
  if (!userId) {
    return 'System'
  }
  return users.value.find(user => user._id === userId)?.name ?? userId
}

const _loadUsers = async () => {
  try {
    const apiResponse = await MyApiService.get('/user?limit=10000');
    users.value = await apiResponse.json();
  } catch {
    //names are a convenience; the log still reads with raw actor ids
    users.value = []
  }
}

const _entry = async () => {
  ui.value.loading = true;

  try {
    let apiResponse = await MyApiService.get('/audit-log?limit=500');
    auditLogs.value = await apiResponse.json();
  }
  catch (e: unknown) {
    ui.value.loadingError.error = true
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Error getting the audit log'
    }
  }
  finally {
    ui.value.loading = false;
  }

  _loadUsers()
}

onMounted((): void => {
  _entry()
})
</script>

<template>
  <page-toolbar :title="title"></page-toolbar>


  <v-container>
    <v-skeleton-loader v-if="ui.loading" type="table"></v-skeleton-loader>

    <v-alert v-else-if="!ui.loading && ui.loadingError.error" :text="ui.loadingError.errorMessage" type="warning" :icon="mdiAlert"></v-alert>

    <template v-else>
      <v-alert type="info" density="compact" class="mb-4">
        The 500 most recent transitions. Older history stays in the database; paging through it
        is a follow-up — see docs/ui-implementation-plan.md.
      </v-alert>

      <v-data-table :headers="headers" :items="auditLogs" :items-per-page="-1">
        <template #[`item.at`]="{ value }">
          {{ constants.formatDateTime(value) }}
        </template>
        <template #[`item.actorUserId`]="{ value }">
          {{ userName(value) }}
        </template>
        <template #[`item.entityType`]="{ value, item }">
          <template v-if="item.entityType=='codeCase' || item.entityType=='case'">
            <v-btn size="small" variant="text" color="primary" :to="'/case/' + item.entityId">{{ value }}</v-btn>
          </template>
          <template v-else>{{ value }}</template>
        </template>
        <template #[`item.to`]="{ item }">
          {{ constants.labelFor(constants.CASE_STATUSES, item.from) || '—' }}
          →
          {{ constants.labelFor(constants.CASE_STATUSES, item.to) || '—' }}
        </template>
      </v-data-table>
    </template>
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
