<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, Ref, watch} from "vue";
import {
  mdiAlert,
  mdiCashMultiple,
  mdiClipboardTextClock,
  mdiContentSave,
  mdiDownload,
  mdiFileDocumentOutline,
  mdiGavel,
  mdiHomeCityOutline,
  mdiMagnify,
  mdiPencil,
  mdiPlayBoxOutline
} from "@mdi/js";
import MyApiService from "@/services/MyApiService";
import ICodeCase, {ICaseEvents} from "@/interfaces/api/ICodeCase";
import IFine from "@/interfaces/api/IFine";
import IProperty from "@/interfaces/api/IProperty";
import IUser from "@/interfaces/api/IUser";
import {addressOneLine} from "@/interfaces/api/IAddress";
import {RouteLocationNormalizedLoaded, useRoute, useRouter} from "vue-router";
import UiState from "@/models/UiState";
import {useUiStore} from "@/store/ui.store";
import {useMunicipalityStore} from "@/store/municipality.store";
import * as constants from "@/constants";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";

//configuration
const router = useRouter()
const route: RouteLocationNormalizedLoaded<'/case/[id]'> = useRoute('/case/[id]')
const uiStore = useUiStore()
const userStore = useUserStore()
const municipalityStore = useMunicipalityStore()

let id: string = route.params.id as string

//data
const ui: Ref<UiState> = ref(new UiState())
const title: Ref<string> = ref('Loading Case')
let codeCase: Ref<ICodeCase | undefined> = ref(undefined)
let property: Ref<IProperty | undefined> = ref(undefined)
let fines: Ref<IFine[]> = ref([])
let users: Ref<IUser[]> = ref([])

//Which workflow events are legal right now comes from the API
//(GET /case/{id}/events runs the FSM's own guards), so the app never
//re-implements the transition table.
const availableEvents: Ref<string[]> = ref([])

//inspection photos, fetched as object urls for inline display and revoked on unmount
const photoUrls: Ref<Record<string, string>> = ref({})

//------ new-case property resolution -------------------------------------------
//A case needs a resolved property before it can be saved. Arriving from a
//property page pre-fills it via query params; otherwise the officer types an
//address and the API's resolver geocodes it (reusing an existing property when
//the location is already on file).
const resolveAddress: Ref<string> = ref('')
const resolving: Ref<boolean> = ref(false)

//------ workflow action dialog --------------------------------------------------
const eventDialog: Ref<boolean> = ref(false)
const eventName: Ref<string> = ref('')
const dispatching: Ref<boolean> = ref(false)
const eventLetterType: Ref<string> = ref('courtesyNotice')
const eventCureDays: Ref<number | null> = ref(null)
const eventFineAmount: Ref<number | null> = ref(null)
const eventCourtDate: Ref<string> = ref('')
const eventDeliveryMethod: Ref<string> = ref('regularMail')
const eventTrackingNumber: Ref<string> = ref('')
const eventOwnerEmail: Ref<string> = ref('')
const eventNotes: Ref<string> = ref('')
const eventOutcome: Ref<string> = ref('')
const eventPhotos: Ref<File[]> = ref([])

const isNew = computed((): boolean => id === 'new')
const isLetterEvent = computed((): boolean =>
  ['issueNotice', 'issueWarning', 'issueViolation', 'close'].includes(eventName.value)
)
const hasCureDays = computed((): boolean =>
  ['issueNotice', 'issueWarning', 'issueViolation'].includes(eventName.value)
)
const eventTitle = computed((): string => constants.labelFor(constants.CASE_EVENTS, eventName.value))

const propertyAddress = computed((): string => {
  if (!property.value) {
    return ''
  }
  return property.value.formattedAddress !== ''
    ? property.value.formattedAddress
    : addressOneLine(property.value.displayAddress)
})

/** inspections[] and actions[] merged into one descending timeline. */
interface ITimelineEntry {
  key: string
  at: string
  type: string
  label: string
  notes: string
  actionId: string | null
  hasLetter: boolean
  photoFileIds: string[]
  inspectionId: string | null
  deliveryMethod: string
  trackingNumber: string
}

const timeline = computed((): ITimelineEntry[] => {
  const entries: ITimelineEntry[] = []

  for (const inspection of codeCase.value?.inspections ?? []) {
    entries.push({
      key: 'inspection-' + inspection._id,
      at: inspection.at,
      type: 'inspection',
      label: 'Inspection' + (inspection.outcome ? ' — ' + inspection.outcome : ''),
      notes: inspection.notes,
      actionId: null,
      hasLetter: false,
      photoFileIds: inspection.photoFileIds,
      inspectionId: inspection._id,
      deliveryMethod: '',
      trackingNumber: ''
    })
  }

  for (const action of codeCase.value?.actions ?? []) {
    entries.push({
      key: 'action-' + action._id,
      at: action.at,
      type: action.type,
      label: constants.labelFor(constants.CASE_ACTION_TYPES, action.type),
      notes: action.notes,
      actionId: action._id,
      hasLetter: action.letterPdfFileId !== null,
      photoFileIds: [],
      inspectionId: null,
      deliveryMethod: action.delivery?.method ?? '',
      trackingNumber: action.delivery?.certifiedTrackingNumber ?? ''
    })
  }

  return entries.sort((a, b) => (a.at < b.at ? 1 : -1))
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
  municipalityStore.load()
  _entry()
})

onUnmounted((): void => {
  _revokePhotoUrls()
})

const _entry = async () => {
  ui.value.reset()
  ui.value.loading = true
  _revokePhotoUrls()
  availableEvents.value = []
  fines.value = []
  property.value = undefined

  try {
    const apiResponse = await MyApiService.get('/case/' + id);
    codeCase.value = await apiResponse.json();

    if (isNew.value && codeCase.value) {
      ui.value.editing = true
      title.value = 'New Case'
      //pre-fill from the property page's "Open Case" button
      const queryPropertyId = route.query.propertyId as string | undefined
      const queryMunicipalityId = route.query.municipalityId as string | undefined
      if (queryPropertyId) {
        codeCase.value.propertyId = queryPropertyId
      }
      if (queryMunicipalityId) {
        codeCase.value.municipalityId = queryMunicipalityId
      } else if (municipalityStore.selectedId) {
        codeCase.value.municipalityId = municipalityStore.selectedId
      }
    } else {
      title.value = codeCase.value?.caseNumber ?? 'Case'
    }
  } catch (e: unknown) {
    ui.value.loadingError.error = true;
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Failed to load case'
    }
  } finally {
    ui.value.loading = false
  }

  _loadUsers()
  if (!isNew.value) {
    _loadAvailableEvents()
    _loadFines()
  }
  _loadProperty()
}

/** Secondary loads — a failure degrades the page rather than breaking it. */
const _loadProperty = async () => {
  const propertyId = codeCase.value?.propertyId
  if (!propertyId || (isNew.value && !route.query.propertyId)) {
    return
  }
  try {
    const apiResponse = await MyApiService.get('/property/' + propertyId);
    property.value = await apiResponse.json();
  } catch {
    property.value = undefined
  }
}

const _loadUsers = async () => {
  try {
    const apiResponse = await MyApiService.get('/user?limit=10000');
    users.value = await apiResponse.json();
  } catch {
    users.value = []
  }
}

const _loadAvailableEvents = async () => {
  try {
    const apiResponse = await MyApiService.get('/case/' + id + '/events');
    const result: ICaseEvents = await apiResponse.json()
    availableEvents.value = result.events ?? []
  } catch {
    availableEvents.value = []
  }
}

const _loadFines = async () => {
  const fineIds = codeCase.value?.fineIds ?? []
  const loaded: IFine[] = []
  for (const fineId of fineIds) {
    try {
      const apiResponse = await MyApiService.get('/fine/' + fineId);
      loaded.push(await apiResponse.json())
    } catch {
      //a clerk-scoped read failure on one fine should not blank the case page
    }
  }
  fines.value = loaded
}

const _loadPhotoUrls = async () => {
  for (const inspection of codeCase.value?.inspections ?? []) {
    for (const fileId of inspection.photoFileIds) {
      if (photoUrls.value[fileId]) {
        continue
      }
      try {
        photoUrls.value[fileId] = await MyApiService.getObjectUrl(
          '/case/' + id + '/inspection/' + inspection._id + '/photo/' + fileId
        )
      } catch {
        //a missing photo just renders no thumbnail
      }
    }
  }
}

const _revokePhotoUrls = () => {
  for (const url of Object.values(photoUrls.value)) {
    window.URL.revokeObjectURL(url)
  }
  photoUrls.value = {}
}

watch(timeline, () => {
  _loadPhotoUrls()
})

//------ record editing ----------------------------------------------------------

const edit = async () => {
  ui.value.editing = true
}

const save = async () => {
  if (!codeCase.value?.propertyId || !codeCase.value?.municipalityId) {
    uiStore.sendSnackbar({message: 'Resolve a property before saving the case', color: 'error'})
    return
  }

  ui.value.saving = true
  ui.value.editing = false
  try {
    //PROGRAM - do save
    let apiResponse = await MyApiService.post('/case/' + codeCase.value?._id, codeCase.value);
    const apiResponseData: ICodeCase = await apiResponse.json()
    codeCase.value = apiResponseData;
    title.value = apiResponseData.caseNumber

    let messageType = 'Saved';
    if ((apiResponseData?._meta?.db?.upserted ?? 0) > 0) {
      messageType = 'Created';
      router.replace('/case/' + apiResponseData._id)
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
      uiStore.sendSnackbar({message: 'Failed to save', color: 'error'})
    }
  } finally {
    ui.value.saving = false
  }
}

/**
 * Resolve the typed address to a property before a new case can be saved. The
 * API geocodes and either reuses the existing property for that location or
 * creates one — the app never creates a property itself.
 */
const resolveProperty = async () => {
  if (resolveAddress.value.trim() === '' || !codeCase.value?.municipalityId) {
    uiStore.sendSnackbar({message: 'Choose a municipality and enter an address', color: 'error'})
    return
  }

  resolving.value = true
  try {
    const apiResponse = await MyApiService.post('/property/resolve', {
      address: resolveAddress.value,
      municipalityId: codeCase.value.municipalityId
    });
    const resolved: IProperty = await apiResponse.json()
    property.value = resolved
    codeCase.value.propertyId = resolved._id

    uiStore.sendSnackbar({message: 'Property resolved', color: 'success'})

  } catch (e: unknown) {
    if (e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({message: 'Failed to resolve address', color: 'error'})
    }
  } finally {
    resolving.value = false
  }
}

//------ workflow ----------------------------------------------------------------

const openEventDialog = (event: string) => {
  eventName.value = event
  eventLetterType.value = 'courtesyNotice'
  eventCureDays.value = null
  eventFineAmount.value = null
  eventCourtDate.value = ''
  eventDeliveryMethod.value = 'regularMail'
  eventTrackingNumber.value = ''
  eventOwnerEmail.value = ''
  eventNotes.value = ''
  eventOutcome.value = ''
  eventPhotos.value = []
  eventDialog.value = true
}

const dispatchEvent = async () => {
  dispatching.value = true
  try {
    const apiResponse = eventName.value === 'inspect'
      ? await _postInspection()
      : await MyApiService.post('/case/' + id + '/event/' + eventName.value, _eventPayload());

    codeCase.value = await apiResponse.json()

    uiStore.sendSnackbar({
      message: eventTitle.value + ' recorded',
      color: 'success'
    })

    eventDialog.value = false
    _loadAvailableEvents()
    _loadFines()

  } catch (e: unknown) {
    if (e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({message: 'Failed to record ' + eventTitle.value, color: 'error'})
    }
  } finally {
    dispatching.value = false
  }
}

/** Only the keys this event actually uses — the API coerces what it recognises. */
const _eventPayload = (): Record<string, string | number> => {
  const payload: Record<string, string | number> = {}
  if (eventNotes.value !== '') {
    payload.notes = eventNotes.value
  }
  if (eventName.value === 'issueNotice') {
    payload.letterType = eventLetterType.value
  }
  if (hasCureDays.value && eventCureDays.value) {
    payload.cureDays = eventCureDays.value
  }
  if (eventName.value === 'issueViolation') {
    if (eventFineAmount.value !== null) {
      payload.fineAmount = eventFineAmount.value
    }
    if (eventCourtDate.value !== '') {
      payload.courtDate = eventCourtDate.value
    }
  }
  if (isLetterEvent.value) {
    payload.deliveryMethod = eventDeliveryMethod.value
    if (eventTrackingNumber.value !== '') {
      payload.certifiedTrackingNumber = eventTrackingNumber.value
    }
    if (eventOwnerEmail.value !== '') {
      payload.ownerEmail = eventOwnerEmail.value
    }
  }
  return payload
}

/** Inspections carry photo uploads, so they post multipart to their own route. */
const _postInspection = async (): Promise<Response> => {
  const formData = new FormData()
  formData.append('notes', eventNotes.value)
  formData.append('outcome', eventOutcome.value)
  for (const photo of eventPhotos.value) {
    formData.append('photos[]', photo)
  }
  return await MyApiService.postMultipart('/case/' + id + '/inspection', formData)
}

//------ downloads ---------------------------------------------------------------

const downloadLetter = async (actionId: string) => {
  try {
    await MyApiService.getDownload('/case/' + id + '/action/' + actionId + '/letter')
  } catch (e: unknown) {
    //PDF rendering is a fire-and-forget workflow effect, so a letter can exist
    //as a timeline entry seconds before its file does
    uiStore.sendSnackbar({
      message: 'The letter is not available yet — it may still be generating. Try again shortly.',
      color: 'warning'
    })
    console.log(e)
  }
}

const downloadCourtReport = async () => {
  ui.value.downloading = true
  try {
    await MyApiService.getDownload('/case/' + id + '/court-report')
  } catch (e: unknown) {
    if (e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({message: 'Failed to generate the court report', color: 'error'})
    }
  } finally {
    ui.value.downloading = false
  }
}

//------ display -----------------------------------------------------------------

const statusColor = (value: string | undefined): string => {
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

const userName = (userId: string | null | undefined): string => {
  if (!userId) {
    return 'Unassigned'
  }
  return users.value.find(user => user._id === userId)?.name ?? userId
}
</script>

<template>
  <page-toolbar :title="title" back-to="/case">
    <template v-if="!ui.loading && !ui.loadingError.error && userStore.user?.hasRole(constants.ROLE_OFFICER)">
      <v-menu v-if="!isNew && availableEvents.length>0">
        <template #[`activator`]="{ props }">
          <v-btn v-bind="props" color="primary" :prepend-icon="mdiPlayBoxOutline">Actions</v-btn>
        </template>
        <v-list>
          <v-list-item v-for="event in availableEvents"
                       :key="event"
                       @click="openEventDialog(event)">
            <v-list-item-title>{{ constants.labelFor(constants.CASE_EVENTS, event) }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>

      <v-btn v-if="!isNew" icon :loading="ui.downloading" @click="downloadCourtReport">
        <v-icon :icon="mdiGavel"></v-icon>
        <v-tooltip activator="parent" location="bottom">Download court report</v-tooltip>
      </v-btn>

      <v-btn @click="edit" v-if="!ui.editing && !ui.saving">
        <v-icon>{{ mdiPencil }}</v-icon>
        Edit
      </v-btn>
      <v-btn @click="save" v-if="codeCase && (ui.editing || ui.saving)" :loading="ui.saving">
        <v-icon>{{ mdiContentSave }}</v-icon>
        Save
      </v-btn>
    </template>
  </page-toolbar>


  <v-container>

    <v-dialog v-model="eventDialog" max-width="560">
      <template v-slot:default>
        <v-card :title="eventTitle" class="mx-auto">
          <v-card-text>

            <v-select v-if="eventName=='issueNotice'"
                      v-model="eventLetterType"
                      :items="constants.LETTER_TYPES.filter(t => t.value=='courtesyNotice' || t.value=='ordinanceNotice')"
                      label="Letter Type"></v-select>

            <v-text-field v-if="hasCureDays"
                          v-model.number="eventCureDays"
                          type="number"
                          label="Cure Period (days)"
                          hint="Leave blank to use the municipality's default"
                          persistent-hint
                          class="mb-3"></v-text-field>

            <v-text-field v-if="eventName=='issueViolation'"
                          v-model.number="eventFineAmount"
                          type="number"
                          prefix="$"
                          label="Fine Amount"
                          hint="Leave blank to use the municipality's default fine"
                          persistent-hint
                          class="mb-3"></v-text-field>

            <v-text-field v-if="eventName=='issueViolation'"
                          v-model="eventCourtDate"
                          type="date"
                          label="Court Date"
                          class="mb-3"></v-text-field>

            <v-select v-if="isLetterEvent"
                      v-model="eventDeliveryMethod"
                      :items="constants.DELIVERY_METHODS"
                      label="Delivery Method"></v-select>

            <v-text-field v-if="isLetterEvent && eventDeliveryMethod=='certifiedMail'"
                          v-model="eventTrackingNumber"
                          label="Certified Tracking Number"
                          class="mb-3"></v-text-field>

            <v-text-field v-if="isLetterEvent"
                          v-model="eventOwnerEmail"
                          label="Owner Email"
                          hint="Optional — sends the owner a courtesy copy notice"
                          persistent-hint
                          class="mb-3"></v-text-field>

            <v-text-field v-if="eventName=='inspect'"
                          v-model="eventOutcome"
                          label="Outcome"
                          class="mb-3"></v-text-field>

            <v-file-input v-if="eventName=='inspect'"
                          v-model="eventPhotos"
                          label="Photos"
                          multiple
                          chips
                          accept="image/*"
                          class="mb-3"></v-file-input>

            <v-textarea v-model="eventNotes" rows="3" label="Notes"></v-textarea>

            <v-alert v-if="isLetterEvent" type="info" density="compact" class="mt-2">
              The letter PDF is generated after the transition is recorded, so it may take a
              moment to become downloadable.
            </v-alert>

          </v-card-text>

          <v-card-actions>
            <v-btn @click="eventDialog=false">Cancel</v-btn>
            <v-btn @click="dispatchEvent" color="primary" :loading="dispatching">{{ eventTitle }}</v-btn>
          </v-card-actions>
        </v-card>
      </template>
    </v-dialog>

    <v-alert v-if="!ui.loading && ui.loadingError.error"
             :text="ui.loadingError.errorMessage"
             type="warning"
             :icon="mdiAlert"></v-alert>

    <div v-if="!ui.loadingError.error">

      <!-- new case: resolve a property first -->
      <v-card v-if="isNew && codeCase" class="mb-4" variant="tonal">
        <v-card-item :prepend-icon="mdiMagnify" title="Property"></v-card-item>
        <v-card-text>
          <v-row>
            <v-col cols="12" md="4">
              <v-select v-model="codeCase.municipalityId"
                        :items="municipalityStore.municipalities"
                        item-title="name"
                        item-value="_id"
                        label="Municipality"></v-select>
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-model="resolveAddress"
                            label="Property Address"
                            hint="Geocoded by the API; an existing property at this location is reused"
                            persistent-hint
                            @keyup.enter="resolveProperty"></v-text-field>
            </v-col>
            <v-col cols="12" md="2" class="align-self-center">
              <v-btn color="primary" :loading="resolving" @click="resolveProperty">Find</v-btn>
            </v-col>
          </v-row>
          <v-alert v-if="property" type="success" density="compact" class="mt-2">
            {{ propertyAddress }}
          </v-alert>
        </v-card-text>
      </v-card>

      <v-list dense subheader>
        <v-list-subheader>
          <v-icon>{{ mdiHomeCityOutline }}</v-icon>
          Case
        </v-list-subheader>

        <v-list-item v-if="ui.loading">
          <v-skeleton-loader type="article"></v-skeleton-loader>
        </v-list-item>

        <template v-else-if="codeCase">
          <v-list-item v-if="!isNew" :title="codeCase._meta.fields.status.label">
            <template #subtitle>
              <v-chip size="small" :color="statusColor(codeCase.status)">
                {{ constants.labelFor(constants.CASE_STATUSES, codeCase.status) }}
              </v-chip>
              <v-chip v-if="codeCase.status!='closed' && constants.daysOverdue(codeCase.curePeriodDueAt)"
                      size="small"
                      color="warning"
                      class="ml-2">
                Reinspection {{ constants.daysOverdue(codeCase.curePeriodDueAt) }} days overdue
              </v-chip>
            </template>
          </v-list-item>

          <v-list-item v-if="!isNew" title="Property">
            <template #subtitle>
              <v-btn size="small" variant="tonal" color="primary" :to="'/property/' + codeCase.propertyId">
                {{ propertyAddress || 'Open property' }}
              </v-btn>
            </template>
          </v-list-item>

          <v-list-item v-if="!isNew"
                       title="Municipality"
                       :subtitle="municipalityStore.nameFor(codeCase.municipalityId)"></v-list-item>

          <v-list-item>
            <v-select v-model="codeCase.violationType"
                      :items="constants.VIOLATION_TYPES"
                      :disabled="!ui.editing"
                      :label="codeCase._meta.fields.violationType.label"
                      :error="codeCase._meta.fields.violationType.error"
                      :error-messages="codeCase._meta.fields.violationType.errorMessages"></v-select>
          </v-list-item>

          <v-list-item>
            <v-textarea v-model="codeCase.summary"
                        rows="3"
                        :disabled="!ui.editing"
                        :label="codeCase._meta.fields.summary.label"
                        :error="codeCase._meta.fields.summary.error"
                        :error-messages="codeCase._meta.fields.summary.errorMessages"></v-textarea>
          </v-list-item>

          <v-list-item>
            <v-autocomplete v-model="codeCase.assignedOfficerId"
                            :items="users"
                            item-title="name"
                            item-value="_id"
                            clearable
                            :disabled="!ui.editing"
                            :label="codeCase._meta.fields.assignedOfficerId.label"
                            :error="codeCase._meta.fields.assignedOfficerId.error"
                            :error-messages="codeCase._meta.fields.assignedOfficerId.errorMessages"></v-autocomplete>
          </v-list-item>

          <template v-if="!isNew">
            <v-list-item :title="codeCase._meta.fields.openedAt.label"
                         :subtitle="constants.formatDate(codeCase.openedAt)"></v-list-item>
            <v-list-item :title="codeCase._meta.fields.curePeriodDueAt.label"
                         :subtitle="constants.formatDate(codeCase.curePeriodDueAt)"></v-list-item>
            <v-list-item v-if="codeCase.closedAt"
                         :title="codeCase._meta.fields.closedAt.label"
                         :subtitle="constants.formatDate(codeCase.closedAt)"></v-list-item>
            <v-list-item title="Assigned Officer" :subtitle="userName(codeCase.assignedOfficerId)"></v-list-item>
          </template>
        </template>


        <template v-if="!isNew">
          <v-divider class="my-2"></v-divider>

          <v-list-subheader>
            <v-icon>{{ mdiCashMultiple }}</v-icon>
            Fines
          </v-list-subheader>

          <v-list-item v-if="fines.length==0" class="text-body-small">
            No fines on this case. A fine is created when a violation is issued.
          </v-list-item>

          <v-list-item v-for="fine in fines" :key="fine._id">
            <v-row no-gutters>
              <v-col class="align-self-center">
                {{ constants.formatCurrency(fine.amount) }} —
                {{ constants.labelFor(constants.FINE_STATUSES, fine.status) }}
                <span class="text-body-small">
                  (issued {{ constants.formatDate(fine.issuedAt) }})
                </span>
              </v-col>
              <v-col cols="auto">
                <v-btn size="small" variant="tonal" color="primary" :to="'/fine/' + fine._id">Detail</v-btn>
              </v-col>
            </v-row>
          </v-list-item>
        </template>

      </v-list>


      <template v-if="!isNew">
        <v-divider class="my-4"></v-divider>

        <div class="text-title-large mb-2">
          <v-icon>{{ mdiClipboardTextClock }}</v-icon>
          Timeline
        </div>

        <v-skeleton-loader v-if="ui.loading" type="article"></v-skeleton-loader>

        <v-alert v-else-if="timeline.length==0" type="info" density="compact">
          Nothing recorded on this case yet.
        </v-alert>

        <v-timeline v-else side="end" density="compact">
          <v-timeline-item v-for="entry in timeline"
                           :key="entry.key"
                           size="small"
                           :dot-color="entry.type=='inspection' ? 'primary' : 'grey'">
            <div class="text-body-small">{{ constants.formatDateTime(entry.at) }}</div>
            <div class="font-weight-bold">{{ entry.label }}</div>

            <div v-if="entry.notes" class="text-body-medium text-pre-wrap">{{ entry.notes }}</div>

            <div v-if="entry.deliveryMethod" class="text-body-small">
              Delivered by {{ constants.labelFor(constants.DELIVERY_METHODS, entry.deliveryMethod) }}
              <span v-if="entry.trackingNumber">— {{ entry.trackingNumber }}</span>
            </div>

            <div v-if="entry.photoFileIds.length>0" class="mt-2">
              <v-img v-for="fileId in entry.photoFileIds"
                     :key="fileId"
                     :src="photoUrls[fileId]"
                     width="120"
                     height="120"
                     cover
                     class="d-inline-block mr-2 mb-2 rounded"></v-img>
            </div>

            <v-btn v-if="entry.hasLetter && entry.actionId"
                   size="small"
                   variant="text"
                   color="primary"
                   class="mt-1"
                   :prepend-icon="mdiDownload"
                   @click="downloadLetter(entry.actionId)">
              Download letter
            </v-btn>
            <div v-else-if="constants.LETTER_TYPES.some(t => t.value==entry.type)" class="text-body-small mt-1">
              <v-icon size="small">{{ mdiFileDocumentOutline }}</v-icon>
              Letter PDF still generating
            </div>
          </v-timeline-item>
        </v-timeline>
      </template>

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
