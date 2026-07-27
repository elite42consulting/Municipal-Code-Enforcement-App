<script setup lang="ts">
import {onMounted, Ref, ref, watch} from "vue";
import {mdiAlert, mdiCheckCircleOutline, mdiSend} from "@mdi/js";
import IPublicMunicipality from "@/interfaces/api/IPublicMunicipality";
import UiState from "@/models/UiState";
import {useRoute} from "vue-router";
import MyApiService from "@/services/MyApiService";

/**
 * The unauthenticated tip form, reached from a town's own website — typically
 * as `/public/tip?municipality=OAKLAND`, which locks the form to that town and
 * brands it. Without the query parameter the resident picks from the towns that
 * accept tips.
 *
 * Every call here goes through the api service with `authentication` false: the
 * public routes take no token, and this page renders under the `public` layout
 * with no app chrome and no sign-in guard.
 */
const route = useRoute()

const ui: Ref<UiState> = ref(new UiState())
const municipalities: Ref<IPublicMunicipality[]> = ref([])
const municipality: Ref<IPublicMunicipality | undefined> = ref(undefined)
const municipalityCode: Ref<string | null> = ref(null)
//a town named in the url is fixed — the resident is filing with that town
const municipalityLocked: Ref<boolean> = ref(false)

const address: Ref<string> = ref('')
const description: Ref<string> = ref('')
const reporterName: Ref<string> = ref('')
const reporterEmail: Ref<string> = ref('')
const reporterPhone: Ref<string> = ref('')

const submitting: Ref<boolean> = ref(false)
const submitted: Ref<boolean> = ref(false)
const submitError: Ref<string> = ref('')

watch(municipalityCode, () => {
  municipality.value = municipalities.value.find(item => item.code === municipalityCode.value)
})

const _entry = async () => {
  ui.value.loading = true
  try {
    const apiResponse = await MyApiService.get('/public/municipality', {}, false);
    municipalities.value = await apiResponse.json();

    const requested = (route.query.municipality as string | undefined)?.toUpperCase()
    if (requested && municipalities.value.some(item => item.code === requested)) {
      municipalityCode.value = requested
      municipalityLocked.value = true
    }
  } catch (e: unknown) {
    ui.value.loadingError.error = true
    ui.value.loadingError.errorMessage = e instanceof Error
      ? e.message
      : 'Unable to load the list of municipalities'
  } finally {
    ui.value.loading = false
  }
}

const canSubmit = (): boolean =>
  municipalityCode.value !== null && address.value.trim() !== '' && description.value.trim() !== ''

const submit = async () => {
  submitError.value = ''

  if (!canSubmit()) {
    submitError.value = 'Municipality, property address, and description are required.'
    return
  }

  submitting.value = true
  try {
    await MyApiService.post('/public/tip', {
      municipality: municipalityCode.value,
      address: address.value,
      description: description.value,
      reporterName: reporterName.value,
      reporterEmail: reporterEmail.value,
      reporterPhone: reporterPhone.value
    }, {}, false);

    submitted.value = true

  } catch (e: unknown) {
    //this page has no app chrome, so there is no snackbar host here — errors
    //are shown inline instead
    submitError.value = e instanceof Error
      ? e.message
      : 'Your report could not be submitted. Please try again.'
  } finally {
    submitting.value = false
  }
}

const fileAnother = () => {
  address.value = ''
  description.value = ''
  submitted.value = false
  submitError.value = ''
}

onMounted((): void => {
  _entry()
})
</script>

<template>
  <v-container class="py-8" style="max-width: 800px">

    <public-municipality-header :municipality="municipality"
                                subtitle="Report a Code Concern"></public-municipality-header>

    <v-skeleton-loader v-if="ui.loading" type="article"></v-skeleton-loader>

    <v-alert v-else-if="ui.loadingError.error"
             :text="ui.loadingError.errorMessage"
             type="warning"
             :icon="mdiAlert"></v-alert>

    <v-card v-else-if="submitted" variant="tonal" color="success">
      <v-card-item :prepend-icon="mdiCheckCircleOutline" title="Report received"></v-card-item>
      <v-card-text>
        Thank you. A code enforcement officer will review your report. Reports are reviewed
        during business hours — for an emergency, call 911 instead.
      </v-card-text>
      <v-card-actions>
        <v-btn @click="fileAnother">Report another property</v-btn>
      </v-card-actions>
    </v-card>

    <template v-else>
      <p class="text-body-large mb-6">
        Use this form to report a property that may be in violation of a local code — overgrown
        grass, junk or debris, an inoperable vehicle, or an unsafe structure. Your contact
        details are optional, and are only used if an officer needs to follow up with you.
      </p>

      <v-select v-if="!municipalityLocked"
                v-model="municipalityCode"
                :items="municipalities"
                item-title="name"
                item-value="code"
                label="Municipality"
                class="mb-2"></v-select>

      <v-text-field v-model="address"
                    label="Property Address"
                    hint="The address of the property you are reporting"
                    persistent-hint
                    class="mb-4"></v-text-field>

      <v-textarea v-model="description"
                  rows="5"
                  label="What are you reporting?"
                  hint="Describe what you have observed"
                  persistent-hint
                  class="mb-4"></v-textarea>

      <div class="text-title-large mb-2">Your details (optional)</div>

      <v-row>
        <v-col cols="12" md="4">
          <v-text-field v-model="reporterName" label="Name"></v-text-field>
        </v-col>
        <v-col cols="12" md="4">
          <v-text-field v-model="reporterEmail" label="Email"></v-text-field>
        </v-col>
        <v-col cols="12" md="4">
          <v-text-field v-model="reporterPhone" label="Phone"></v-text-field>
        </v-col>
      </v-row>

      <v-alert v-if="submitError" :text="submitError" type="error" :icon="mdiAlert" class="mb-4"></v-alert>

      <v-btn color="primary"
             size="large"
             :prepend-icon="mdiSend"
             :loading="submitting"
             :disabled="!canSubmit()"
             @click="submit">
        Submit Report
      </v-btn>
    </template>

  </v-container>
</template>

<route lang="json">
{
"meta": {
"requiresAuth": false,
"requiredRoles": [],
"layout": "public"
}
}
</route>
