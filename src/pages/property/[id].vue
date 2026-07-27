<script setup lang="ts">
import {computed, onMounted, ref, Ref, watch} from "vue";
import {mdiAlert, mdiContentSave, mdiHomeCityOutline, mdiMapMarkerOutline, mdiPencil, mdiPlayBoxOutline} from "@mdi/js";
import MyApiService from "@/services/MyApiService";
import IMunicipality from "@/interfaces/api/IMunicipality";
import IProperty from "@/interfaces/api/IProperty";
import {addressOneLine} from "@/interfaces/api/IAddress";
import {RouteLocationNormalizedLoaded, useRoute} from "vue-router";
import UiState from "@/models/UiState";
import {useUiStore} from "@/store/ui.store";
import * as constants from "@/constants";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";

//configuration
const route: RouteLocationNormalizedLoaded<'/property/[id]'> = useRoute('/property/[id]')
const uiStore = useUiStore()
const userStore = useUserStore()

let id: string = route.params.id as string

//data
//A property is never created or deleted from the app — the API's
//propertyResolver owns property identity (it geocodes, then reuses or creates)
//and there is no DELETE /property route — so this page is view/edit only, with
//no Delete control and no confirm dialog.
const ui: Ref<UiState> = ref(new UiState())
const title: Ref<string> = ref('Loading Property')
let property: Ref<IProperty | undefined> = ref(undefined)
let municipality: Ref<IMunicipality | undefined> = ref(undefined)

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
    const apiResponse = await MyApiService.get('/property/' + id);
    property.value = await apiResponse.json();
    title.value = _displayName()
  } catch (e: unknown) {
    ui.value.loadingError.error = true;
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Failed to load property'
    }
  } finally {
    ui.value.loading = false
  }

  _loadMunicipality()
}

/** The resolved address, falling back to what was originally entered. */
const _displayName = (): string => {
  if (!property.value) {
    return ''
  }
  return property.value.formattedAddress !== ''
    ? property.value.formattedAddress
    : addressOneLine(property.value.displayAddress)
}

/** Secondary load so the town shows by name rather than by id. */
const _loadMunicipality = async () => {
  if (!property.value) {
    return
  }
  try {
    const apiResponse = await MyApiService.get('/municipality/' + property.value.municipalityId);
    municipality.value = await apiResponse.json();
  } catch {
    municipality.value = undefined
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
    let apiResponse = await MyApiService.post('/property/' + property.value?._id, property.value);
    const apiResponseData: IProperty = await apiResponse.json()
    property.value = apiResponseData;
    title.value = _displayName()

    uiStore.sendSnackbar({
      message: 'Saved successfully',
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

/**
 * Pre-fill the new-case form with this property, per §4 of the CRUD standard —
 * pass parent context through query params rather than building an inline
 * creation UI on this page.
 */
const openCaseTo = computed((): string =>
  '/case/new?propertyId=' + (property.value?._id ?? '') + '&municipalityId=' + (property.value?.municipalityId ?? '')
)

const geocodeColor = (status: string): string => {
  if (status === 'ok') {
    return 'success'
  }
  if (status === 'failed') {
    return 'error'
  }
  return 'warning'
}
</script>

<template>
  <page-toolbar :title="title" back-to="/property">
    <template v-if="!ui.loading && !ui.loadingError.error && userStore.user?.hasRole(constants.ROLE_OFFICER)">
      <v-btn color="primary" :to="openCaseTo" v-if="property && !ui.editing && !ui.saving">
        <v-icon>{{ mdiPlayBoxOutline }}</v-icon>
        Open Case
      </v-btn>
      <v-btn @click="edit" v-if="!ui.editing && !ui.saving">
        <v-icon>{{ mdiPencil }}</v-icon>
        Edit
      </v-btn>
      <v-btn @click="save" v-if="property && (ui.editing || ui.saving)" :loading="ui.saving">
        <v-icon>{{ mdiContentSave }}</v-icon>
        Save
      </v-btn>
    </template>
  </page-toolbar>


  <v-container>

    <v-alert v-if="!ui.loading && ui.loadingError.error"
             :text="ui.loadingError.errorMessage"
             type="warning"
             :icon="mdiAlert"></v-alert>

    <div v-if="!ui.loadingError.error">

      <v-list dense subheader>
        <v-list-subheader>
          <v-icon>{{ mdiHomeCityOutline }}</v-icon>
          Address As Entered
        </v-list-subheader>

        <v-list-item>
          <v-text-field v-if="ui.loading" disabled loading></v-text-field>
          <v-text-field v-else-if="property"
                        v-model="property.displayAddress.line1"
                        :disabled="!ui.editing"
                        :label="property.displayAddress._meta.fields.line1.label"
                        :error="property.displayAddress._meta.fields.line1.error"
                        :error-messages="property.displayAddress._meta.fields.line1.errorMessages"></v-text-field>
        </v-list-item>

        <v-list-item>
          <v-text-field v-if="ui.loading" disabled loading></v-text-field>
          <v-text-field v-else-if="property"
                        v-model="property.displayAddress.line2"
                        :disabled="!ui.editing"
                        :label="property.displayAddress._meta.fields.line2.label"
                        :error="property.displayAddress._meta.fields.line2.error"
                        :error-messages="property.displayAddress._meta.fields.line2.errorMessages"></v-text-field>
        </v-list-item>

        <v-list-item>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="property"
                            v-model="property.displayAddress.city"
                            :disabled="!ui.editing"
                            :label="property.displayAddress._meta.fields.city.label"
                            :error="property.displayAddress._meta.fields.city.error"
                            :error-messages="property.displayAddress._meta.fields.city.errorMessages"></v-text-field>
            </v-col>
            <v-col cols="6" md="3">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="property"
                            v-model="property.displayAddress.state"
                            :disabled="!ui.editing"
                            :label="property.displayAddress._meta.fields.state.label"
                            :error="property.displayAddress._meta.fields.state.error"
                            :error-messages="property.displayAddress._meta.fields.state.errorMessages"></v-text-field>
            </v-col>
            <v-col cols="6" md="3">
              <v-text-field v-if="ui.loading" disabled loading></v-text-field>
              <v-text-field v-else-if="property"
                            v-model="property.displayAddress.zip"
                            :disabled="!ui.editing"
                            :label="property.displayAddress._meta.fields.zip.label"
                            :error="property.displayAddress._meta.fields.zip.error"
                            :error-messages="property.displayAddress._meta.fields.zip.errorMessages"></v-text-field>
            </v-col>
          </v-row>
        </v-list-item>

        <v-list-item>
          <v-text-field v-if="ui.loading" disabled loading></v-text-field>
          <v-text-field v-else-if="property"
                        v-model="property.taxAccountId"
                        :disabled="!ui.editing"
                        :label="property._meta.fields.taxAccountId.label"
                        :error="property._meta.fields.taxAccountId.error"
                        :error-messages="property._meta.fields.taxAccountId.errorMessages"></v-text-field>
        </v-list-item>

        <v-list-item>
          <v-textarea v-if="ui.loading" disabled loading></v-textarea>
          <v-textarea v-else-if="property"
                      v-model="property.parcelNotes"
                      rows="3"
                      :disabled="!ui.editing"
                      :label="property._meta.fields.parcelNotes.label"
                      :error="property._meta.fields.parcelNotes.error"
                      :error-messages="property._meta.fields.parcelNotes.errorMessages"></v-textarea>
        </v-list-item>


        <v-divider class="my-2"></v-divider>


        <v-list-subheader>
          <v-icon>{{ mdiMapMarkerOutline }}</v-icon>
          Resolved By The API
        </v-list-subheader>

        <v-list-item v-if="ui.loading">
          <v-skeleton-loader type="article"></v-skeleton-loader>
        </v-list-item>

        <template v-else-if="property">
          <v-list-item title="Municipality" :subtitle="municipality?.name ?? property.municipalityId"></v-list-item>
          <v-list-item :title="property._meta.fields.formattedAddress.label"
                       :subtitle="property.formattedAddress || '—'"></v-list-item>
          <v-list-item :title="property._meta.fields.normalizedAddress.label"
                       :subtitle="property.normalizedAddress || '—'"></v-list-item>
          <v-list-item :title="property._meta.fields.googlePlaceId.label"
                       :subtitle="property.googlePlaceId || '—'"></v-list-item>
          <v-list-item title="Coordinates"
                       :subtitle="property.geo ? property.geo.lat + ', ' + property.geo.lng : '—'"></v-list-item>
          <v-list-item :title="property._meta.fields.geocodeStatus.label">
            <template #subtitle>
              <v-chip size="small" :color="geocodeColor(property.geocodeStatus)">
                {{ constants.labelFor(constants.GEOCODE_STATUSES, property.geocodeStatus) }}
              </v-chip>
            </template>
          </v-list-item>
        </template>

      </v-list>

    </div>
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
