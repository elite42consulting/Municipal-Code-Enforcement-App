<script setup lang="ts">
import {onMounted, ref, Ref, watch} from "vue";
import {mdiAlert, mdiCashCheck, mdiCashMultiple, mdiCancel, mdiGavel} from "@mdi/js";
import MyApiService from "@/services/MyApiService";
import IFine, {fineAmountPaid, fineBalance} from "@/interfaces/api/IFine";
import {RouteLocationNormalizedLoaded, useRoute} from "vue-router";
import UiState from "@/models/UiState";
import {useUiStore} from "@/store/ui.store";
import {useMunicipalityStore} from "@/store/municipality.store";
import * as constants from "@/constants";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";
import type {VDataTable} from 'vuetify/components'

//configuration
const route: RouteLocationNormalizedLoaded<'/fine/[id]'> = useRoute('/fine/[id]')
const uiStore = useUiStore()
const userStore = useUserStore()
const municipalityStore = useMunicipalityStore()

let id: string = route.params.id as string

//data
//Fine fields are not editable — the API exposes no fine save route. A fine is
//created by the case workflow, then collected (payments) or voided.
const ui: Ref<UiState> = ref(new UiState())
const title: Ref<string> = ref('Loading Fine')
let fine: Ref<IFine | undefined> = ref(undefined)

const paymentDialog: Ref<boolean> = ref(false)
const voidDialog: Ref<boolean> = ref(false)
const recording: Ref<boolean> = ref(false)
const paymentAmount: Ref<number | null> = ref(null)
const paymentMethod: Ref<string> = ref('check')
const paymentCheckNumber: Ref<string> = ref('')
const paymentNote: Ref<string> = ref('')

type ReadonlyHeaders = VDataTable['$props']['headers']
const paymentHeaders: ReadonlyHeaders = [
  {
    title: 'Received',
    align: 'start',
    sortable: true,
    value: 'receivedAt'
  },
  {
    title: 'Amount',
    align: 'end',
    sortable: true,
    value: 'amount'
  },
  {
    title: 'Method',
    align: 'start',
    sortable: true,
    value: 'method'
  },
  {
    title: 'Check #',
    align: 'start',
    sortable: false,
    value: 'checkNumber'
  },
  {
    title: 'Note',
    align: 'start',
    sortable: false,
    value: 'note'
  }
]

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
    const apiResponse = await MyApiService.get('/fine/' + id);
    fine.value = await apiResponse.json();
    title.value = fine.value?.caseNumber
      ? 'Fine — Case ' + fine.value.caseNumber
      : 'Fine';
  } catch (e: unknown) {
    ui.value.loadingError.error = true;
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Failed to load fine'
    }
  } finally {
    ui.value.loading = false
  }
}

const openPaymentDialog = () => {
  //default to the outstanding balance — the common case is paying in full
  paymentAmount.value = fineBalance(fine.value)
  paymentMethod.value = 'check'
  paymentCheckNumber.value = ''
  paymentNote.value = ''
  paymentDialog.value = true
}

/**
 * The API appends the payment and flips the fine to paid once the balance
 * reaches zero, so the response replaces local state wholesale.
 */
const recordPayment = async () => {
  recording.value = true
  try {
    const apiResponse = await MyApiService.post('/fine/' + id + '/payment', {
      amount: paymentAmount.value ?? 0,
      method: paymentMethod.value,
      checkNumber: paymentCheckNumber.value,
      note: paymentNote.value
    });
    fine.value = await apiResponse.json()

    uiStore.sendSnackbar({
      message: 'Payment recorded',
      color: 'success'
    })

    paymentDialog.value = false

  } catch (e: unknown) {
    if (e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({message: 'Failed to record payment', color: 'error'})
    }
  } finally {
    recording.value = false
  }
}

const voidFine = async () => {
  ui.value.removing = true
  try {
    const apiResponse = await MyApiService.post('/fine/' + id + '/void', {});
    fine.value = await apiResponse.json()

    uiStore.sendSnackbar({
      message: 'Fine voided',
      color: 'warning'
    })

    voidDialog.value = false

  } catch (e: unknown) {
    if (e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({message: 'Failed to void fine', color: 'error'})
    }
  } finally {
    ui.value.removing = false
  }
}

const statusColor = (value: string | undefined): string => {
  if (value === 'paid') {
    return 'success'
  }
  if (value === 'void') {
    return 'grey'
  }
  return 'warning'
}
</script>

<template>
  <page-toolbar :title="title" back-to="/fine">
    <template v-if="!ui.loading && !ui.loadingError.error">
      <v-btn v-if="fine && fine.status=='open' && userStore.user?.hasRole(constants.ROLE_CLERK)"
             color="primary"
             :prepend-icon="mdiCashCheck"
             @click="openPaymentDialog">
        Record Payment
      </v-btn>
      <v-btn v-if="fine && fine.status!='void' && userStore.user?.hasRole(constants.ROLE_ADMIN)"
             icon
             color="red"
             :loading="ui.removing"
             @click="voidDialog = true">
        <v-icon :icon="mdiCancel"></v-icon>
        <v-tooltip activator="parent" location="bottom">Void fine</v-tooltip>
      </v-btn>
    </template>
  </page-toolbar>


  <v-container>

    <v-dialog v-model="paymentDialog" max-width="450">
      <template v-slot:default>
        <v-card title="Record Payment" class="mx-auto">
          <v-card-text>
            <v-text-field v-model.number="paymentAmount"
                          type="number"
                          prefix="$"
                          label="Amount"
                          class="mb-3"></v-text-field>
            <v-select v-model="paymentMethod"
                      :items="constants.PAYMENT_METHODS"
                      label="Method"></v-select>
            <v-text-field v-if="paymentMethod=='check'"
                          v-model="paymentCheckNumber"
                          label="Check Number"
                          class="mb-3"></v-text-field>
            <v-textarea v-model="paymentNote" rows="2" label="Note"></v-textarea>
          </v-card-text>

          <v-card-actions>
            <v-btn @click="paymentDialog=false">Cancel</v-btn>
            <v-btn @click="recordPayment" color="primary" :loading="recording">Record</v-btn>
          </v-card-actions>
        </v-card>
      </template>
    </v-dialog>

    <v-dialog v-model="voidDialog">
      <template v-slot:default>
        <v-card title="Void Fine?" max-width="350" class="mx-auto">
          <v-card-text>
            Void this fine so it is no longer collectable? Recorded payments stay on the fine
            and the case keeps its history. This cannot be undone from the app.
          </v-card-text>

          <v-card-actions>
            <v-btn @click="voidDialog=false">Cancel</v-btn>
            <v-btn @click="voidFine" :prepend-icon="mdiCancel" color="red" :loading="ui.removing">Void</v-btn>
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
          <v-icon>{{ mdiGavel }}</v-icon>
          Fine
        </v-list-subheader>

        <v-list-item v-if="ui.loading">
          <v-skeleton-loader type="article"></v-skeleton-loader>
        </v-list-item>

        <template v-else-if="fine">
          <v-list-item :title="fine._meta.fields.status.label">
            <template #subtitle>
              <v-chip size="small" :color="statusColor(fine.status)">
                {{ constants.labelFor(constants.FINE_STATUSES, fine.status) }}
              </v-chip>
            </template>
          </v-list-item>

          <v-list-item title="Case">
            <template #subtitle>
              <v-btn size="small" variant="tonal" color="primary" :to="'/case/' + fine.caseId">
                {{ fine.caseNumber || 'Open case' }}
              </v-btn>
            </template>
          </v-list-item>

          <v-list-item :title="fine._meta.fields.propertyAddress.label"
                       :subtitle="fine.propertyAddress || '—'"></v-list-item>
          <v-list-item title="Municipality"
                       :subtitle="municipalityStore.nameFor(fine.municipalityId)"></v-list-item>

          <v-list-item :title="fine._meta.fields.amount.label"
                       :subtitle="constants.formatCurrency(fine.amount)"></v-list-item>
          <v-list-item title="Paid" :subtitle="constants.formatCurrency(fineAmountPaid(fine))"></v-list-item>
          <v-list-item title="Balance" :subtitle="constants.formatCurrency(fineBalance(fine))"></v-list-item>

          <v-list-item :title="fine._meta.fields.issuedAt.label"
                       :subtitle="constants.formatDate(fine.issuedAt)"></v-list-item>
          <v-list-item :title="fine._meta.fields.dueAt.label">
            <template #subtitle>
              <v-chip v-if="fine.status=='open' && constants.daysOverdue(fine.dueAt)" size="small" color="error">
                {{ constants.formatDate(fine.dueAt) }} — {{ constants.daysOverdue(fine.dueAt) }} days past due
              </v-chip>
              <template v-else>{{ constants.formatDate(fine.dueAt) }}</template>
            </template>
          </v-list-item>
          <v-list-item :title="fine._meta.fields.courtDate.label"
                       :subtitle="constants.formatDate(fine.courtDate)"></v-list-item>
        </template>


        <v-divider class="my-2"></v-divider>


        <v-list-subheader>
          <v-icon>{{ mdiCashMultiple }}</v-icon>
          Payments
        </v-list-subheader>

        <v-list-item v-if="ui.loading">
          <v-skeleton-loader type="table"></v-skeleton-loader>
        </v-list-item>

        <v-list-item v-else-if="fine && fine.payments.length==0" class="text-body-small">
          No payments recorded.
        </v-list-item>

        <v-list-item v-else-if="fine">
          <v-data-table :headers="paymentHeaders" :items="fine.payments" :items-per-page="-1" density="compact">
            <template #[`item.receivedAt`]="{ value }">
              {{ constants.formatDateTime(value) }}
            </template>
            <template #[`item.amount`]="{ value }">
              {{ constants.formatCurrency(value) }}
            </template>
            <template #[`item.method`]="{ value }">
              {{ constants.labelFor(constants.PAYMENT_METHODS, value) }}
            </template>
            <template #[`bottom`]></template>
          </v-data-table>
        </v-list-item>

      </v-list>

    </div>
  </v-container>
</template>


<route lang="json">
{
"meta": {
"requiresAuth": true,
"requiredRoles": ["CodeEnforcement.Clerk"]
}
}
</route>
