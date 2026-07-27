<script setup lang="ts">
import {onMounted, ref, Ref, watch} from "vue";
import {mdiAccount, mdiAlert, mdiCityVariantOutline, mdiContentSave, mdiPencil, mdiShieldKey, mdiTrashCan} from "@mdi/js";
import MyApiService from "@/services/MyApiService";
import IMunicipality from "@/interfaces/api/IMunicipality";
import IUser from "@/interfaces/api/IUser";
import {RouteLocationNormalizedLoaded, useRoute, useRouter} from "vue-router";
import UiState from "@/models/UiState";
import {useUiStore} from "@/store/ui.store";
import * as constants from "@/constants";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";

//configuration
const router = useRouter()
const route: RouteLocationNormalizedLoaded<'/user/[id]'> = useRoute('/user/[id]')
const uiStore = useUiStore()
const userStore = useUserStore()

let id: string = route.params.id as string

//data
const ui: Ref<UiState> = ref(new UiState())
const title: Ref<string> = ref('Loading User')
let user: Ref<IUser | undefined> = ref(undefined)
let municipalities: Ref<IMunicipality[]> = ref([])

//lifecycle
watch(
  () => route.params,
  async () => {
    id = route.params.id as string
    _entry()
  },
  {deep: true}
)

onMounted((): void => {
  _entry()
})

const _entry = async () => {
  ui.value.reset()
  ui.value.loading = true

  try {
    const apiResponse = await MyApiService.get('/user/' + id);
    user.value = await apiResponse.json();
    title.value = user.value?.name ?? '';
    if (id == 'new') {
      ui.value.editing = true
    }
  } catch (e: unknown) {
    ui.value.loadingError.error = true;
    if(e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Failed to load user'
    }
  } finally {
    ui.value.loading = false
  }

  _loadMunicipalities()
}

const _loadMunicipalities = async () => {
  try {
    const apiResponse = await MyApiService.get('/municipality?limit=10000');
    municipalities.value = await apiResponse.json();
  } catch {
    //the town picker is a convenience; without it the stored ids still round-trip
    municipalities.value = []
  }
}

const edit = async () => {
  ui.value.editing = true
}
const save = async () => {
  ui.value.saving = true
  ui.value.editing = false
  try {
    //PROGRAM - do save
    let apiResponse = await MyApiService.post('/user/' + user.value?._id, user.value);
    const apiResponseData: IUser = await apiResponse.json()
    user.value = apiResponseData;
    title.value = apiResponseData.name

    let messageType = 'Saved';
    if ((apiResponseData?._meta?.db?.upserted ?? 0) > 0) {
      messageType = 'Created';
      router.replace('/user/' + apiResponseData._id)
    }
    let message = messageType + ' successfully';

    uiStore.sendSnackbar({
      message: message,
      color: 'success',
    })

  } catch (e: unknown) {
    ui.value.editing = true
    if(e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({
        message: 'Failed to save',
        color: 'error'
      })
    }
  } finally {
    ui.value.saving = false
  }
}
const remove = async () => {
  ui.value.removing = true

  try {
    //PROGRAM - do remove (an unsaved 'new' record has nothing to delete server side)
    if (id != 'new') {
      await MyApiService.delete('/user/' + user.value?._id);
    }

    //UI - message
    uiStore.sendSnackbar({
      message: 'Removed successfully',
      color: 'warning'
    })

    router.push('/user')

  } catch (e: unknown) {
    ui.value.removing = false
    if(e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({
        message: 'Failed to remove',
        color: 'error'
      })
    }
  }

}
</script>

<template>
  <page-toolbar :title="title" back-to="/user">
    <template v-if="!ui.loading && !ui.loadingError.error && userStore.user?.hasRole(constants.ROLE_USER_WRITE)">
      <v-btn @click="edit" v-if="!ui.editing && !ui.saving">
        <v-icon>{{ mdiPencil }}</v-icon>
        Edit
      </v-btn>
      <v-btn @click="save" v-if="user && (ui.editing || ui.saving)" :loading="ui.saving">
        <v-icon>{{ mdiContentSave }}</v-icon>
        Save
      </v-btn>
      <v-btn icon color="red" :loading="ui.removing" @click="ui.removeDialog = true">
        <v-icon :icon="mdiTrashCan"></v-icon>
        <v-tooltip activator="parent" location="bottom">Delete user</v-tooltip>
      </v-btn>
    </template>
  </page-toolbar>


  <v-container>

    <v-dialog v-model="ui.removeDialog">
      <template v-slot:default>
        <v-card title="Delete User?" max-width="350" class="mx-auto">
          <v-card-text>
            Delete this user from the system? Inspections and letters they recorded keep their
            user id and will no longer resolve to a name.
          </v-card-text>

          <v-card-actions>
            <v-btn @click="ui.removeDialog=false">Cancel</v-btn>
            <v-btn @click="remove" :prepend-icon="mdiTrashCan" color="red" :loading="ui.removing">Delete</v-btn>
          </v-card-actions>
        </v-card>
      </template>
    </v-dialog>

    <v-alert v-if="!ui.loading && ui.loadingError.error"
             :text="ui.loadingError.errorMessage"
             type="warning"
             :icon="mdiAlert"></v-alert>

    <div v-if="!ui.loadingError.error">

      <v-list dense subheader>
        <v-list-subheader>
          <v-icon>{{ mdiAccount }}</v-icon>
          Account
        </v-list-subheader>

        <v-list-item>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="user"
                            v-model="user.firstName"
                            :disabled="!ui.editing"
                            :label="user._meta.fields.firstName.label"
                            :error="user._meta.fields.firstName.error"
                            :error-messages="user._meta.fields.firstName.errorMessages"
                            :success="user._meta.fields.firstName.success"
                            :success-messages="user._meta.fields.firstName.successMessages"></v-text-field>
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="user"
                            v-model="user.lastName"
                            :disabled="!ui.editing"
                            :label="user._meta.fields.lastName.label"
                            :error="user._meta.fields.lastName.error"
                            :error-messages="user._meta.fields.lastName.errorMessages"
                            :success="user._meta.fields.lastName.success"
                            :success-messages="user._meta.fields.lastName.successMessages"></v-text-field>
            </v-col>
          </v-row>
        </v-list-item>

        <v-list-item>
          <v-text-field v-if="ui.loading" disabled loading></v-text-field>
          <v-text-field v-else-if="user"
                        v-model="user.name"
                        disabled
                        :label="user._meta.fields.name.label"
                        hint="Derived from Last Name, First Name when the user is saved"
                        persistent-hint></v-text-field>
        </v-list-item>

        <v-list-item>
          <v-text-field v-if="ui.loading" disabled loading></v-text-field>
          <v-text-field v-else-if="user"
                        v-model="user.username"
                        :disabled="!ui.editing"
                        :label="user._meta.fields.username.label"
                        :error-messages="user._meta.fields.username.errorMessages"
                        :hint="Array.isArray(user._meta.fields.username.hints) ? user._meta.fields.username.hints[0] : (user._meta.fields.username.hints ?? '')"
                        :success="user._meta.fields.username.success"
                        :success-messages="user._meta.fields.username.successMessages"></v-text-field>
        </v-list-item>

        <v-list-item>
          <v-text-field v-if="ui.loading" disabled loading></v-text-field>
          <v-text-field v-else-if="user"
                        v-model="user.email"
                        :disabled="!ui.editing"
                        :label="user._meta.fields.email.label"
                        :error-messages="user._meta.fields.email.errorMessages"
                        :hint="Array.isArray(user._meta.fields.email.hints) ? user._meta.fields.email.hints[0] : (user._meta.fields.email.hints ?? '')"
                        :success="user._meta.fields.email.success"
                        :success-messages="user._meta.fields.email.successMessages"></v-text-field>
        </v-list-item>

        <v-list-item>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="user"
                            v-model="user.jobTitle"
                            :disabled="!ui.editing"
                            :label="user._meta.fields.jobTitle.label"
                            :error="user._meta.fields.jobTitle.error"
                            :error-messages="user._meta.fields.jobTitle.errorMessages"></v-text-field>
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="user"
                            v-model="user.workPhone"
                            :disabled="!ui.editing"
                            :label="user._meta.fields.workPhone.label"
                            :error="user._meta.fields.workPhone.error"
                            :error-messages="user._meta.fields.workPhone.errorMessages"></v-text-field>
            </v-col>
          </v-row>
        </v-list-item>

        <v-list-item class="mt-0 pt-0">
          <v-switch v-if="ui.loading" loading disabled class="ml-3"></v-switch>
          <v-switch v-else-if="user"
                    color="primary"
                    v-model="user.active"
                    :disabled="!ui.editing"
                    :label="user._meta.fields.active.label"
                    :error-messages="user._meta.fields.active.errorMessages"
                    :hint="Array.isArray(user._meta.fields.active.hints) ? user._meta.fields.active.hints[0] : (user._meta.fields.active.hints ?? '')"
                    :success="user._meta.fields.active.success"
                    :success-messages="user._meta.fields.active.successMessages"
                    class="ml-3"></v-switch>
        </v-list-item>


        <v-divider class="my-2"></v-divider>


        <v-list-subheader>
          <v-icon>{{ mdiCityVariantOutline }}</v-icon>
          Municipalities
        </v-list-subheader>

        <v-list-item>
          <v-autocomplete v-if="ui.loading" disabled loading></v-autocomplete>
          <v-autocomplete v-else-if="user"
                          v-model="user.municipalityIds"
                          :items="municipalities"
                          item-title="name"
                          item-value="_id"
                          multiple
                          chips
                          :disabled="!ui.editing"
                          :label="user._meta.fields.municipalityIds.label"
                          hint="Towns this user belongs to. Officer and clerk authority is granted on the municipality record itself, under Staff."
                          persistent-hint
                          :error="user._meta.fields.municipalityIds.error"
                          :error-messages="user._meta.fields.municipalityIds.errorMessages"></v-autocomplete>
        </v-list-item>


        <v-divider class="my-2"></v-divider>


        <v-list dense subheader>
          <v-list-subheader>
            <v-icon>{{ mdiShieldKey }}</v-icon>
            Permissions
          </v-list-subheader>

          <v-list-item v-for="role in constants.ALL_ROLES" :key="role" class="my-0 py-0">
            <v-switch v-if="ui.loading" loading disabled :label="role" class="ml-3"></v-switch>
            <v-switch v-else-if="user"
                      color="primary"
                      v-model="user.roles"
                      :label="role"
                      :value="role"
                      class="ml-3"
                      :disabled="!ui.editing"></v-switch>
          </v-list-item>

        </v-list>


        <v-divider class="my-2"></v-divider>


        <v-list-subheader>
          <v-icon>{{ mdiShieldKey }}</v-icon>
          Authentication Provider
        </v-list-subheader>

        <v-list-item>
          <v-skeleton-loader v-if="ui.loading" type="button"></v-skeleton-loader>
          <div v-else-if="user && user.oauthProvider">{{ user.oauthProvider }}: {{ user.oauthId }}</div>
          <div v-else>Unknown</div>
        </v-list-item>

      </v-list>

    </div>
  </v-container>
</template>


<route lang="json">
{
"meta": {
"requiresAuth": true,
"requiredRoles": ["User.Read", "User.Write"]
}
}
</route>
