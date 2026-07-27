<script setup lang="ts">
import {onMounted, ref, Ref, watch} from "vue";
import {mdiAccountVoice, mdiAlert, mdiCancel, mdiClipboardTextOutline, mdiPlayBoxOutline} from "@mdi/js";
import MyApiService from "@/services/MyApiService";
import IComplaint from "@/interfaces/api/IComplaint";
import ICodeCase from "@/interfaces/api/ICodeCase";
import {RouteLocationNormalizedLoaded, useRoute, useRouter} from "vue-router";
import UiState from "@/models/UiState";
import {useUiStore} from "@/store/ui.store";
import {useMunicipalityStore} from "@/store/municipality.store";
import * as constants from "@/constants";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";

//configuration
const router = useRouter()
const route: RouteLocationNormalizedLoaded<'/complaint/[id]'> = useRoute('/complaint/[id]')
const uiStore = useUiStore()
const userStore = useUserStore()
const municipalityStore = useMunicipalityStore()

let id: string = route.params.id as string

//data
//A complaint is a record of what someone reported — it is never edited, so this
//page has no Edit/Save and no Delete. The only actions are the two halves of
//triage: open a case from it, or dismiss it.
const ui: Ref<UiState> = ref(new UiState())
const title: Ref<string> = ref('Loading Complaint')
let complaint: Ref<IComplaint | undefined> = ref(undefined)

const triageDialog: Ref<boolean> = ref(false)
const dismissDialog: Ref<boolean> = ref(false)
const triaging: Ref<boolean> = ref(false)
const violationType: Ref<string> = ref('other')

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
  municipalityStore.load()
  _entry()
})

const _entry = async () => {
  ui.value.reset()
  ui.value.loading = true

  try {
    const apiResponse = await MyApiService.get('/complaint/' + id);
    complaint.value = await apiResponse.json();
    title.value = complaint.value?.propertyAddressRaw ?? 'Complaint';
  } catch (e: unknown) {
    ui.value.loadingError.error = true;
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Failed to load complaint'
    }
  } finally {
    ui.value.loading = false
  }
}

/** True once the complaint has been acted on and triage is no longer offered. */
const isResolved = (): boolean =>
  complaint.value?.status === 'linked' || complaint.value?.status === 'dismissed'

/**
 * Triage resolves the property (geocoding it) and opens a case linked to this
 * complaint, so it is irreversible — hence the confirmation dialog. The
 * response is `{complaint, case}` rather than a single model, so this does not
 * go through the standard save path.
 */
const triage = async () => {
  triaging.value = true
  try {
    const apiResponse = await MyApiService.post('/complaint/' + id + '/triage', {
      dismiss: false,
      violationType: violationType.value
    });
    const result: { complaint: IComplaint, case: ICodeCase } = await apiResponse.json()

    uiStore.sendSnackbar({
      message: 'Case ' + (result.case?.caseNumber ?? '') + ' opened',
      color: 'success'
    })

    triageDialog.value = false
    router.push('/case/' + result.case._id)

  } catch (e: unknown) {
    if (e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({message: 'Failed to triage complaint', color: 'error'})
    }
  } finally {
    triaging.value = false
  }
}

const dismiss = async () => {
  triaging.value = true
  try {
    const apiResponse = await MyApiService.post('/complaint/' + id + '/triage', {dismiss: true});
    complaint.value = await apiResponse.json()

    uiStore.sendSnackbar({
      message: 'Complaint dismissed',
      color: 'warning'
    })

    dismissDialog.value = false

  } catch (e: unknown) {
    if (e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({message: 'Failed to dismiss complaint', color: 'error'})
    }
  } finally {
    triaging.value = false
  }
}

const statusColor = (value: string | undefined): string => {
  if (value === 'new') {
    return 'warning'
  }
  if (value === 'dismissed') {
    return 'grey'
  }
  return 'success'
}
</script>

<template>
  <page-toolbar :title="title" back-to="/complaint">
    <template v-if="!ui.loading && !ui.loadingError.error && !isResolved() && userStore.user?.hasRole(constants.ROLE_OFFICER)">
      <v-btn color="primary" @click="triageDialog = true">
        <v-icon>{{ mdiPlayBoxOutline }}</v-icon>
        Open Case
      </v-btn>
      <v-btn icon color="red" :loading="triaging" @click="dismissDialog = true">
        <v-icon :icon="mdiCancel"></v-icon>
        <v-tooltip activator="parent" location="bottom">Dismiss complaint</v-tooltip>
      </v-btn>
    </template>
  </page-toolbar>


  <v-container>

    <v-dialog v-model="triageDialog" max-width="450">
      <template v-slot:default>
        <v-card title="Open a Case?" class="mx-auto">
          <v-card-text>
            <p class="mb-4 text-body-medium">
              The reported address will be geocoded and matched to a property — reusing an
              existing one if this location is already on file — and a new case will be opened
              and assigned to you. This cannot be undone.
            </p>
            <v-select v-model="violationType"
                      :items="constants.VIOLATION_TYPES"
                      label="Violation Type"></v-select>
          </v-card-text>

          <v-card-actions>
            <v-btn @click="triageDialog=false">Cancel</v-btn>
            <v-btn @click="triage" color="primary" :loading="triaging">Open Case</v-btn>
          </v-card-actions>
        </v-card>
      </template>
    </v-dialog>

    <v-dialog v-model="dismissDialog">
      <template v-slot:default>
        <v-card title="Dismiss Complaint?" max-width="350" class="mx-auto">
          <v-card-text>
            Dismiss this complaint without opening a case? The complaint stays on file, marked
            dismissed, and drops off the new-complaints list.
          </v-card-text>

          <v-card-actions>
            <v-btn @click="dismissDialog=false">Cancel</v-btn>
            <v-btn @click="dismiss" :prepend-icon="mdiCancel" color="red" :loading="triaging">Dismiss</v-btn>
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
          <v-icon>{{ mdiClipboardTextOutline }}</v-icon>
          Complaint
        </v-list-subheader>

        <v-list-item v-if="ui.loading">
          <v-skeleton-loader type="article"></v-skeleton-loader>
        </v-list-item>

        <template v-else-if="complaint">
          <v-list-item :title="complaint._meta.fields.status.label">
            <template #subtitle>
              <v-chip size="small" :color="statusColor(complaint.status)">
                {{ constants.labelFor(constants.COMPLAINT_STATUSES, complaint.status) }}
              </v-chip>
            </template>
          </v-list-item>
          <v-list-item title="Municipality"
                       :subtitle="municipalityStore.nameFor(complaint.municipalityId) || complaint.municipalityId"></v-list-item>
          <v-list-item :title="complaint._meta.fields.propertyAddressRaw.label"
                       :subtitle="complaint.propertyAddressRaw"></v-list-item>
          <v-list-item :title="complaint._meta.fields.submittedAt.label"
                       :subtitle="constants.formatDateTime(complaint.submittedAt)"></v-list-item>
          <v-list-item :title="complaint._meta.fields.description.label">
            <template #subtitle>
              <div class="text-body-medium text-pre-wrap">{{ complaint.description }}</div>
            </template>
          </v-list-item>
        </template>


        <v-divider class="my-2"></v-divider>


        <v-list-subheader>
          <v-icon>{{ mdiAccountVoice }}</v-icon>
          Reporter
        </v-list-subheader>

        <v-list-item v-if="ui.loading">
          <v-skeleton-loader type="article"></v-skeleton-loader>
        </v-list-item>

        <template v-else-if="complaint">
          <v-list-item :title="complaint._meta.fields.reporterName.label"
                       :subtitle="complaint.reporterName || 'Anonymous'"></v-list-item>
          <v-list-item :title="complaint._meta.fields.reporterEmail.label"
                       :subtitle="complaint.reporterEmail || '—'"></v-list-item>
          <v-list-item :title="complaint._meta.fields.reporterPhone.label"
                       :subtitle="complaint.reporterPhone || '—'"></v-list-item>
          <v-list-item :title="complaint._meta.fields.sourceIp.label"
                       :subtitle="complaint.sourceIp || '—'"></v-list-item>
        </template>


        <template v-if="complaint && (complaint.linkedCaseId || complaint.propertyId)">
          <v-divider class="my-2"></v-divider>

          <v-list-subheader>
            <v-icon>{{ mdiPlayBoxOutline }}</v-icon>
            Triage Result
          </v-list-subheader>

          <v-list-item v-if="complaint.linkedCaseId">
            <v-btn size="small" variant="tonal" color="primary" :to="'/case/' + complaint.linkedCaseId">
              Open linked case
            </v-btn>
          </v-list-item>
          <v-list-item v-if="complaint.propertyId">
            <v-btn size="small" variant="tonal" color="primary" :to="'/property/' + complaint.propertyId">
              Open resolved property
            </v-btn>
          </v-list-item>
        </template>

      </v-list>

    </div>
  </v-container>
</template>

<style scoped>
.text-pre-wrap {
  white-space: pre-wrap;
}
</style>


<route lang="json">
{
"meta": {
"requiresAuth": true,
"requiredRoles": ["CodeEnforcement.Officer"]
}
}
</route>
