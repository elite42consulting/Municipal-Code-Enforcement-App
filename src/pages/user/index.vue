<script setup lang="ts">
import {onMounted, Ref, ref} from "vue"
import {mdiAlert, mdiPlus} from "@mdi/js";
import IUser from "@/interfaces/api/IUser";
import UiState from "@/models/UiState";
import * as constants from "@/constants";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";
import type {VDataTable} from 'vuetify/components'
import MyApiService from "@/services/MyApiService";

const ui: Ref<UiState> = ref(new UiState())
const userStore = useUserStore()

const title:string = 'Users'
let users:Ref<IUser[]> = ref([])

type ReadonlyHeaders = VDataTable['$props']['headers']
const headers: ReadonlyHeaders = [
  {
    title:     'Active',
    align:    'start',
    sortable: true,
    value:    'active'
  },
  {
    title:     'Name',
    align:    'start',
    sortable: true,
    value:    'name'
  },
  {
    title:     'Job Title',
    align:    'start',
    sortable: true,
    value:    'jobTitle'
  },
  {
    title:     'Username',
    align:    'start',
    sortable: true,
    value:    'username'
  },
  {
    title:     'Email',
    align:    'start',
    sortable: true,
    value:    'email'
  },
  {
    title:     'Roles',
    align:    'start',
    sortable: true,
    value:    'roles'
  },
  {
    title:     '',
    value:    `_id`,
    align:    'end',
    sortable: false
  }
]

const _entry = async() => {
  ui.value.loading = true;

  try {
    let apiResponse = await MyApiService.get( '/user?limit=10000' );
    users.value = await apiResponse.json();
  }
  catch( e:unknown ) {
    ui.value.loadingError.error = true
    if(e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Error getting users'
    }
  }
  finally {
    ui.value.loading = false;
  }
}

onMounted(():void=>{
  _entry()
})
</script>

<template>
  <page-toolbar :title="title">
    <v-btn color="primary" small to="/user/new" v-if="!ui.loading && !ui.loadingError.error && userStore.user?.hasRole(constants.ROLE_USER_WRITE)">
      <v-icon>{{ mdiPlus }}</v-icon>
      Add User
    </v-btn>
  </page-toolbar>


  <v-container>
    <v-skeleton-loader v-if="ui.loading" type="table"></v-skeleton-loader>

    <v-alert v-else-if="!ui.loading && ui.loadingError.error" :text="ui.loadingError.errorMessage" type="warning" :icon="mdiAlert"></v-alert>

    <v-data-table v-else :headers="headers" :items="users" :items-per-page="-1">
      <template #[`item.active`]="{ item }">
        <v-checkbox v-model="item.active" disabled></v-checkbox>
      </template>
      <template #[`item.roles`]="{ value, item }">
        <v-chip v-for="role in value" :key="item._id+role" class="mr-1 mt-1" small>
          {{ role }}
        </v-chip>
      </template>
      <template #[`item._id`]="{ value }">
        <v-btn size="small" variant="tonal" color="primary" :to="'/user/' + value">Detail</v-btn>
      </template>
      <template #[`header._id`]>

      </template>
    </v-data-table>
  </v-container>
</template>

<style scoped>

</style>

<route lang="json">
{
"meta": {
"requiresAuth": true,
"requiredRoles": ["User.Read", "User.Write"]
}
}
</route>
