<script setup lang="ts">
import {computed, onMounted, ref, Ref, watch} from "vue";
import {
  mdiAlert,
  mdiAccountTie,
  mdiCityVariantOutline,
  mdiContentSave,
  mdiFileDocumentEditOutline,
  mdiMailboxOutline,
  mdiPencil,
  mdiPlus,
  mdiTrashCan,
  mdiTrashCanOutline
} from "@mdi/js";
import MyApiService from "@/services/MyApiService";
import IMunicipality from "@/interfaces/api/IMunicipality";
import IUser from "@/interfaces/api/IUser";
import {LetterTemplate} from "@/interfaces/api/ILetterTemplate";
import {RouteLocationNormalizedLoaded, useRoute, useRouter} from "vue-router";
import UiState from "@/models/UiState";
import {useUiStore} from "@/store/ui.store";
import * as constants from "@/constants";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";

//configuration
const router = useRouter()
const route: RouteLocationNormalizedLoaded<'/municipality/[id]'> = useRoute('/municipality/[id]')
const uiStore = useUiStore()
const userStore = useUserStore()

let id: string = route.params.id as string

//data
const ui: Ref<UiState> = ref(new UiState())
const title: Ref<string> = ref('Loading Municipality')
let municipality: Ref<IMunicipality | undefined> = ref(undefined)
let users: Ref<IUser[]> = ref([])

//a letter-template row queued for removal; the splice happens only once the
//confirm dialog is accepted, and persists with the municipality's Save
const pendingRemoval: Ref<{ kind: string; index: number; label: string } | null> = ref(null)
const pendingRemovalDialog = computed({
  get: (): boolean => pendingRemoval.value !== null,
  set: (open: boolean): void => {
    if (!open) {
      pendingRemoval.value = null
    }
  }
})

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
    const apiResponse = await MyApiService.get('/municipality/' + id);
    municipality.value = await apiResponse.json();
    title.value = municipality.value?.name ?? 'New Municipality';
    if (id == 'new') {
      ui.value.editing = true
    }
  } catch (e: unknown) {
    ui.value.loadingError.error = true;
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Failed to load municipality'
    }
  } finally {
    ui.value.loading = false
  }

  _loadUsers()
}

/**
 * Officer/clerk assignment needs the user directory. It is a secondary load —
 * a user without User.Read still gets the rest of the page, just with the
 * assignment pickers showing raw ids.
 */
const _loadUsers = async () => {
  try {
    const apiResponse = await MyApiService.get('/user?limit=10000');
    users.value = await apiResponse.json();
  } catch (e: unknown) {
    if (e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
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
    let apiResponse = await MyApiService.post('/municipality/' + municipality.value?._id, municipality.value);
    const apiResponseData: IMunicipality = await apiResponse.json()
    municipality.value = apiResponseData;
    title.value = apiResponseData.name

    let messageType = 'Saved';
    if ((apiResponseData?._meta?.db?.upserted ?? 0) > 0) {
      messageType = 'Created';
      router.replace('/municipality/' + apiResponseData._id)
    }
    let message = messageType + ' successfully';

    uiStore.sendSnackbar({
      message: message,
      color: 'success',
    })

  } catch (e: unknown) {
    ui.value.editing = true
    if (e instanceof Error) {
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
      await MyApiService.delete('/municipality/' + municipality.value?._id);
    }

    //UI - message
    uiStore.sendSnackbar({
      message: 'Removed successfully',
      color: 'warning'
    })

    router.push('/municipality')

  } catch (e: unknown) {
    ui.value.removing = false
    if (e instanceof Error) {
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

const addLetterTemplate = () => {
  municipality.value?.letterTemplates.push(new LetterTemplate())
}

const confirmRemoveLetterTemplate = (index: number) => {
  const template = municipality.value?.letterTemplates[index]
  pendingRemoval.value = {
    kind: 'letterTemplate',
    index: index,
    label: constants.labelFor(constants.LETTER_TYPES, template?.type) || 'letter template'
  }
}

const applyPendingRemoval = () => {
  if (pendingRemoval.value?.kind === 'letterTemplate') {
    municipality.value?.letterTemplates.splice(pendingRemoval.value.index, 1)
  }
  pendingRemoval.value = null
}
</script>

<template>
  <page-toolbar :title="title" back-to="/municipality">
    <template v-if="!ui.loading && !ui.loadingError.error && userStore.user?.hasRole(constants.ROLE_ADMIN)">
      <v-btn @click="edit" v-if="!ui.editing && !ui.saving">
        <v-icon>{{ mdiPencil }}</v-icon>
        Edit
      </v-btn>
      <v-btn @click="save" v-if="municipality && (ui.editing || ui.saving)" :loading="ui.saving">
        <v-icon>{{ mdiContentSave }}</v-icon>
        Save
      </v-btn>
      <v-btn icon color="red" :loading="ui.removing" @click="ui.removeDialog = true">
        <v-icon :icon="mdiTrashCan"></v-icon>
        <v-tooltip activator="parent" location="bottom">Delete municipality</v-tooltip>
      </v-btn>
    </template>
  </page-toolbar>


  <v-container>

    <v-dialog v-model="ui.removeDialog">
      <template v-slot:default>
        <v-card title="Delete Municipality?" max-width="350" class="mx-auto">
          <v-card-text>
            Delete this municipality from the system? Its properties, cases and fines are not
            deleted, but they will no longer belong to a town anyone can act on.
          </v-card-text>

          <v-card-actions>
            <v-btn @click="ui.removeDialog=false">Cancel</v-btn>
            <v-btn @click="remove" :prepend-icon="mdiTrashCan" color="red" :loading="ui.removing">Delete</v-btn>
          </v-card-actions>
        </v-card>
      </template>
    </v-dialog>

    <v-dialog v-model="pendingRemovalDialog">
      <template v-slot:default>
        <v-card title="Remove Letter Template?" max-width="350" class="mx-auto">
          <v-card-text>
            Remove the {{ pendingRemoval?.label }} template? The municipality falls back to the
            packaged default letter body. The removal is applied when you save the municipality.
          </v-card-text>

          <v-card-actions>
            <v-btn @click="pendingRemovalDialog=false">Cancel</v-btn>
            <v-btn @click="applyPendingRemoval" :prepend-icon="mdiTrashCan" color="red">Remove</v-btn>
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
          <v-icon>{{ mdiCityVariantOutline }}</v-icon>
          Municipality
        </v-list-subheader>

        <v-list-item>
          <v-text-field v-if="ui.loading" disabled loading></v-text-field>
          <v-text-field v-else-if="municipality"
                        v-model="municipality.name"
                        :disabled="!ui.editing"
                        :label="municipality._meta.fields.name.label"
                        :error="municipality._meta.fields.name.error"
                        :error-messages="municipality._meta.fields.name.errorMessages"
                        :hint="Array.isArray(municipality._meta.fields.name.hints) ? municipality._meta.fields.name.hints[0] : (municipality._meta.fields.name.hints ?? '')"
                        :success="municipality._meta.fields.name.success"
                        :success-messages="municipality._meta.fields.name.successMessages"></v-text-field>
        </v-list-item>

        <v-list-item>
          <v-text-field v-if="ui.loading" disabled loading></v-text-field>
          <v-text-field v-else-if="municipality"
                        v-model="municipality.code"
                        :disabled="!ui.editing"
                        :label="municipality._meta.fields.code.label"
                        :error="municipality._meta.fields.code.error"
                        :error-messages="municipality._meta.fields.code.errorMessages"
                        hint="Short code used as the prefix of generated case numbers"
                        :success="municipality._meta.fields.code.success"
                        :success-messages="municipality._meta.fields.code.successMessages"></v-text-field>
        </v-list-item>

        <v-list-item>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="municipality"
                            v-model.number="municipality.defaultCurePeriodDays"
                            type="number"
                            :disabled="!ui.editing"
                            :label="municipality._meta.fields.defaultCurePeriodDays.label"
                            :error="municipality._meta.fields.defaultCurePeriodDays.error"
                            :error-messages="municipality._meta.fields.defaultCurePeriodDays.errorMessages"
                            hint="Days an owner has to cure before reinspection is due"
                            :success="municipality._meta.fields.defaultCurePeriodDays.success"
                            :success-messages="municipality._meta.fields.defaultCurePeriodDays.successMessages"></v-text-field>
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="municipality"
                            v-model.number="municipality.fineDefaultAmount"
                            type="number"
                            prefix="$"
                            :disabled="!ui.editing"
                            :label="municipality._meta.fields.fineDefaultAmount.label"
                            :error="municipality._meta.fields.fineDefaultAmount.error"
                            :error-messages="municipality._meta.fields.fineDefaultAmount.errorMessages"
                            hint="Fine created when a violation is issued, unless overridden"
                            :success="municipality._meta.fields.fineDefaultAmount.success"
                            :success-messages="municipality._meta.fields.fineDefaultAmount.successMessages"></v-text-field>
            </v-col>
          </v-row>
        </v-list-item>

        <v-list-item class="mt-0 pt-0">
          <v-switch v-if="ui.loading" loading disabled class="ml-3"></v-switch>
          <v-switch v-else-if="municipality"
                    color="primary"
                    v-model="municipality.active"
                    :disabled="!ui.editing"
                    :label="municipality._meta.fields.active.label"
                    :error-messages="municipality._meta.fields.active.errorMessages"
                    :success="municipality._meta.fields.active.success"
                    :success-messages="municipality._meta.fields.active.successMessages"
                    class="ml-3"></v-switch>
        </v-list-item>


        <v-divider class="my-2"></v-divider>


        <v-list-subheader>
          <v-icon>{{ mdiMailboxOutline }}</v-icon>
          Mailing Address
        </v-list-subheader>

        <v-list-item>
          <v-text-field v-if="ui.loading" disabled loading></v-text-field>
          <v-text-field v-else-if="municipality"
                        v-model="municipality.mailingAddress.line1"
                        :disabled="!ui.editing"
                        :label="municipality.mailingAddress._meta.fields.line1.label"
                        :error="municipality.mailingAddress._meta.fields.line1.error"
                        :error-messages="municipality.mailingAddress._meta.fields.line1.errorMessages"></v-text-field>
        </v-list-item>

        <v-list-item>
          <v-text-field v-if="ui.loading" disabled loading></v-text-field>
          <v-text-field v-else-if="municipality"
                        v-model="municipality.mailingAddress.line2"
                        :disabled="!ui.editing"
                        :label="municipality.mailingAddress._meta.fields.line2.label"
                        :error="municipality.mailingAddress._meta.fields.line2.error"
                        :error-messages="municipality.mailingAddress._meta.fields.line2.errorMessages"></v-text-field>
        </v-list-item>

        <v-list-item>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="municipality"
                            v-model="municipality.mailingAddress.city"
                            :disabled="!ui.editing"
                            :label="municipality.mailingAddress._meta.fields.city.label"
                            :error="municipality.mailingAddress._meta.fields.city.error"
                            :error-messages="municipality.mailingAddress._meta.fields.city.errorMessages"></v-text-field>
            </v-col>
            <v-col cols="6" md="3">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="municipality"
                            v-model="municipality.mailingAddress.state"
                            :disabled="!ui.editing"
                            :label="municipality.mailingAddress._meta.fields.state.label"
                            :error="municipality.mailingAddress._meta.fields.state.error"
                            :error-messages="municipality.mailingAddress._meta.fields.state.errorMessages"></v-text-field>
            </v-col>
            <v-col cols="6" md="3">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="municipality"
                            v-model="municipality.mailingAddress.zip"
                            :disabled="!ui.editing"
                            :label="municipality.mailingAddress._meta.fields.zip.label"
                            :error="municipality.mailingAddress._meta.fields.zip.error"
                            :error-messages="municipality.mailingAddress._meta.fields.zip.errorMessages"></v-text-field>
            </v-col>
          </v-row>
        </v-list-item>


        <v-divider class="my-2"></v-divider>


        <v-list-subheader>
          <v-icon>{{ mdiFileDocumentEditOutline }}</v-icon>
          Letterhead
        </v-list-subheader>

        <v-list-item>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="municipality"
                            v-model="municipality.branding.signatureName"
                            :disabled="!ui.editing"
                            :label="municipality.branding._meta.fields.signatureName.label"
                            :error="municipality.branding._meta.fields.signatureName.error"
                            :error-messages="municipality.branding._meta.fields.signatureName.errorMessages"></v-text-field>
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="municipality"
                            v-model="municipality.branding.signatureTitle"
                            :disabled="!ui.editing"
                            :label="municipality.branding._meta.fields.signatureTitle.label"
                            :error="municipality.branding._meta.fields.signatureTitle.error"
                            :error-messages="municipality.branding._meta.fields.signatureTitle.errorMessages"></v-text-field>
            </v-col>
          </v-row>
        </v-list-item>

        <v-list-item>
          <v-row>
            <v-col cols="12" md="4">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="municipality"
                            v-model="municipality.branding.phone"
                            :disabled="!ui.editing"
                            :label="municipality.branding._meta.fields.phone.label"
                            :error="municipality.branding._meta.fields.phone.error"
                            :error-messages="municipality.branding._meta.fields.phone.errorMessages"></v-text-field>
            </v-col>
            <v-col cols="12" md="4">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="municipality"
                            v-model="municipality.branding.email"
                            :disabled="!ui.editing"
                            :label="municipality.branding._meta.fields.email.label"
                            :error="municipality.branding._meta.fields.email.error"
                            :error-messages="municipality.branding._meta.fields.email.errorMessages"></v-text-field>
            </v-col>
            <v-col cols="12" md="4">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="municipality"
                            v-model="municipality.branding.websiteUrl"
                            :disabled="!ui.editing"
                            :label="municipality.branding._meta.fields.websiteUrl.label"
                            :error="municipality.branding._meta.fields.websiteUrl.error"
                            :error-messages="municipality.branding._meta.fields.websiteUrl.errorMessages"></v-text-field>
            </v-col>
          </v-row>
        </v-list-item>

        <v-list-item>
          <v-row no-gutters>
            <v-col cols="auto" class="align-self-center mr-3">
              <v-avatar v-if="municipality"
                        :color="municipality.branding.primaryColorHex"
                        size="32"
                        rounded="sm"></v-avatar>
            </v-col>
            <v-col>
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="municipality"
                            v-model="municipality.branding.primaryColorHex"
                            :disabled="!ui.editing"
                            :label="municipality.branding._meta.fields.primaryColorHex.label"
                            :error="municipality.branding._meta.fields.primaryColorHex.error"
                            :error-messages="municipality.branding._meta.fields.primaryColorHex.errorMessages"
                            hint="Accent color on generated letters, e.g. #1565c0"></v-text-field>
            </v-col>
          </v-row>
        </v-list-item>


        <v-divider class="my-2"></v-divider>


        <v-list-subheader>
          <v-icon>{{ mdiFileDocumentEditOutline }}</v-icon>
          Letter Templates
          <v-btn v-if="ui.editing"
                 variant="text"
                 size="small"
                 color="primary"
                 class="ml-2"
                 :prepend-icon="mdiPlus"
                 @click="addLetterTemplate">
            Add Template
          </v-btn>
        </v-list-subheader>

        <v-list-item v-if="ui.loading">
          <v-skeleton-loader type="article"></v-skeleton-loader>
        </v-list-item>

        <v-list-item v-else-if="municipality && municipality.letterTemplates.length==0" class="text-body-small">
          No custom templates. Every letter type uses the packaged default body.
        </v-list-item>

        <v-list-item v-for="(letterTemplate, letterTemplateIndex) in (municipality?.letterTemplates ?? [])"
                     :key="'letter-template-' + letterTemplateIndex">
          <v-row>
            <v-col cols="12" md="4">
              <v-select v-model="letterTemplate.type"
                        :items="constants.LETTER_TYPES"
                        :disabled="!ui.editing"
                        :label="letterTemplate._meta.fields.type.label"
                        :error="letterTemplate._meta.fields.type.error"
                        :error-messages="letterTemplate._meta.fields.type.errorMessages"></v-select>
            </v-col>
            <v-col cols="12" md="7">
              <v-text-field v-model="letterTemplate.subject"
                            :disabled="!ui.editing"
                            :label="letterTemplate._meta.fields.subject.label"
                            :error="letterTemplate._meta.fields.subject.error"
                            :error-messages="letterTemplate._meta.fields.subject.errorMessages"></v-text-field>
            </v-col>
            <v-col cols="12" md="1" class="align-self-center text-right">
              <v-btn v-if="ui.editing"
                     icon
                     variant="text"
                     color="red"
                     @click="confirmRemoveLetterTemplate(letterTemplateIndex)">
                <v-icon :icon="mdiTrashCanOutline"></v-icon>
                <v-tooltip activator="parent" location="bottom">
                  Remove {{ constants.labelFor(constants.LETTER_TYPES, letterTemplate.type) }} template
                </v-tooltip>
              </v-btn>
            </v-col>
            <v-col cols="12">
              <v-textarea v-model="letterTemplate.bodyHtml"
                          rows="6"
                          :disabled="!ui.editing"
                          label="Body HTML"
                          hint="Merged into the branded layout by the API; tokens are substituted server side"
                          :error="letterTemplate._meta.fields.bodyHtml.error"
                          :error-messages="letterTemplate._meta.fields.bodyHtml.errorMessages"></v-textarea>
            </v-col>
          </v-row>
        </v-list-item>


        <v-divider class="my-2"></v-divider>


        <v-list-subheader>
          <v-icon>{{ mdiAccountTie }}</v-icon>
          Staff
        </v-list-subheader>

        <v-list-item>
          <v-autocomplete v-if="ui.loading" disabled loading></v-autocomplete>
          <v-autocomplete v-else-if="municipality"
                          v-model="municipality.officerUserIds"
                          :items="users"
                          item-title="name"
                          item-value="_id"
                          multiple
                          chips
                          :disabled="!ui.editing"
                          label="Officers"
                          hint="Users who may work cases in this municipality"
                          :error="municipality._meta.fields.officerUserIds.error"
                          :error-messages="municipality._meta.fields.officerUserIds.errorMessages"></v-autocomplete>
        </v-list-item>

        <v-list-item>
          <v-autocomplete v-if="ui.loading" disabled loading></v-autocomplete>
          <v-autocomplete v-else-if="municipality"
                          v-model="municipality.clerkUserIds"
                          :items="users"
                          item-title="name"
                          item-value="_id"
                          multiple
                          chips
                          :disabled="!ui.editing"
                          label="Clerks"
                          hint="Users who may read this municipality's cases and record fine payments"
                          :error="municipality._meta.fields.clerkUserIds.error"
                          :error-messages="municipality._meta.fields.clerkUserIds.errorMessages"></v-autocomplete>
        </v-list-item>

      </v-list>

    </div>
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
