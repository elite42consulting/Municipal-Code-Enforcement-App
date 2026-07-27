<script lang="ts" setup>
import {mdiClose} from "@mdi/js";
import {useUiStore} from "@/store/ui.store";
import {useDataSyncStore} from "@/store/dataSync.store";

const uiStore = useUiStore()
const dataSyncStore = useDataSyncStore()

//network connectivity
window.addEventListener("online",  function(){
  uiStore.networkConnected = true
  dataSyncStore.syncUploadData()
})
window.addEventListener("offline", function(){
  uiStore.networkConnected = false
})

onMounted(async () => {
  uiStore.networkConnected = window.navigator.onLine

  if(dataSyncStore.useOffline){
    if (dataSyncStore.needDownloadSync) {
      dataSyncStore.syncDownloadData()
    }
    if (dataSyncStore.needUploadSync) {
      dataSyncStore.syncUploadData()
    }
  }
  setInterval(() => {
    if(dataSyncStore.useOffline){
      console.log('SYNC: check if we should run core network download calls')
      console.log('--last download sync ' + dataSyncStore.lastDownloadDataSync)
      if (dataSyncStore.needDownloadSync) {
        dataSyncStore.syncDownloadData()
      }
      if (dataSyncStore.needUploadSync) {
        dataSyncStore.syncUploadData()
      }
    }
  }, (1000 * 60 * 60))//check every hour -- only updates every 12 hours
})
</script>

<template>
  <v-app id="app">
    <router-view />

    <v-snackbar v-if="uiStore.currentSnackbar" :model-value="true" :timeout="uiStore.currentSnackbar.timeout" :color="uiStore.currentSnackbar.color">
      {{ uiStore.currentSnackbar?.message }}

      <template v-slot:actions>
        <v-btn
          color="white"
          @click="uiStore.cancelSnackbar( uiStore.currentSnackbar.id ?? '' )"
          flat
          v-if="uiStore.totalSnackbars > 1"
        >
          Next ({{uiStore.totalSnackbars - 1}} More)
        </v-btn>
        <v-btn
          color="white"
          @click="uiStore.cancelSnackbar( uiStore.currentSnackbar.id ?? '' )"
          v-else
          :icon="mdiClose"
          flat
          small
        ></v-btn>
      </template>
    </v-snackbar>
  </v-app>
</template>
