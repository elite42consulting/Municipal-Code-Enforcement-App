<script lang="ts" setup>
import {Ref, ref} from 'vue'
import {
  mdiCheckCircle,
  mdiChevronDown,
  mdiCube,
  mdiDotsVertical,
  mdiDownload,
  mdiLogin,
  mdiLogout,
  mdiPauseCircle,
  mdiSync,
  mdiSyncAlert,
  mdiUpload,
  mdiWifi,
  mdiWifiStrengthOffOutline
} from '@mdi/js'
import navigationItems, {type INavigation} from "@/router/navigation";
import type {RouteLocationRaw} from "vue-router";
import {useUserStore} from "@/store/user.store";
import * as constants from "@/constants";
import {useUiStore} from "@/store/ui.store";
import {useDataSyncStore} from "@/store/dataSync.store";
import {format} from "date-fns";

//configuration
const userStore = useUserStore();
const uiStore = useUiStore();
const dataSyncStore = useDataSyncStore();

//data-driven navigation targets are built from config, so the route name is a runtime string rather than a
//literal from the generated route map; cast to RouteLocationRaw to satisfy vue-router's typed <router-link>.
const navTo = (item: INavigation): RouteLocationRaw => ({
  name: item.name,
  params: item.params,
  query: item.query,
}) as RouteLocationRaw

//data
const drawer = ref(false)
const dataSyncDrawer = ref(false)
const appVersion = constants.APP_VERSION
const apiVersion = constants.API_VERSION
const openGroups: Ref<string[]> = ref([])

const storageMessage: Ref<string> = ref('')
const storageQuota: Ref<number> = ref(0)
const storageUsed: Ref<number> = ref(0)
const storagePersisted: Ref<boolean> = ref(false)

const isStoragePersisted = async (): Promise<boolean> => {
  return await navigator.storage && navigator.storage.persisted && navigator.storage.persisted();
}


const syncDownloadData = async () => {
  if (!uiStore.networkConnected) {
    uiStore.sendSnackbar({color: 'error', message: 'Cannot download sync while offline'})
    return
  }
  dataSyncStore.syncDownloadData()
}

const storageEstimateWrapper = (): Promise<StorageEstimate> => {
  if ('storage' in navigator && 'estimate' in navigator.storage) {
    // We've got the real thing! Return its response.
    return navigator.storage.estimate();
  }

  // @ts-expect-error navigator.webkitTemporaryStorage not typescript
  if ('webkitTemporaryStorage' in navigator && 'queryUsageAndQuota' in navigator.webkitTemporaryStorage) {
    // Return a promise-based wrapper that will follow the expected interface.
    return new Promise(function (resolve, reject) {
      // @ts-expect-error navigator.webkitTemporaryStorage not typescript
      navigator.webkitTemporaryStorage.queryUsageAndQuota(
        // @ts-expect-error navigator.webkitTemporaryStorage not typescript
        function (usage, quota) {
          resolve({usage: usage, quota: quota})
        },
        reject
      );
    });
  }

  // If we can't estimate the values, return a Promise that resolves with NaN.
  return Promise.resolve({usage: 0, quota: 0});
}

onMounted(async () => {
  storagePersisted.value = await isStoragePersisted()

  const storageEstimate = await storageEstimateWrapper()
  storageQuota.value = Math.round((storageEstimate.quota ?? 0) / (1024 * 1024))
  storageUsed.value = Math.round((storageEstimate.usage ?? 0) / (1024 * 1024))
  storageMessage.value = storageUsed.value + ' out of ' + storageQuota.value + 'Mib used  (' + Math.round((storageUsed.value / storageQuota.value) * 100) + '%)'
})
</script>

<template>
  <v-app-bar theme="dark">
    <template v-slot:prepend>
      <v-app-bar-nav-icon class="d-md-none" @click="drawer=!drawer"></v-app-bar-nav-icon>
    </template>

    <v-app-bar-title>
      Code Enforcement
    </v-app-bar-title>

    <template v-for="navigationItem in navigationItems">
      <v-btn :key="navigationItem.path+'-navbtn'"
             v-if="navigationItem.children.length==0 && userStore.user?.canViewNavigationItem(navigationItem)"
             :to="navTo(navigationItem)"
             exact
             flat
             class="hidden-sm-and-down">
        <template #prepend>
          <v-icon size="small">{{ navigationItem.mdiIcon }}</v-icon>
        </template>
        {{ navigationItem.text }}
      </v-btn>
      <v-menu v-if="navigationItem.children.length>0 && userStore.user?.canViewNavigationItem(navigationItem)"
              :key="navigationItem.path+'navmenu'"
              class="hidden-sm-and-down"
              offset-y>

        <template #[`activator`]="{ props }">
          <v-btn v-bind="props" class="hidden-sm-and-down" exact flat :append-icon="mdiChevronDown">
            {{ navigationItem.text }}
          </v-btn>
        </template>

        <v-list dense>
          <template v-for="childPath in navigationItem.children">
            <div v-if="childPath.children.length>0" :key="childPath.path+'-navchildsubheader'">
              <v-divider></v-divider>
              <v-list-subheader>
                {{ childPath.text }}
              </v-list-subheader>
              <v-list-item v-for="grandchildPath in childPath.children"
                           :key="grandchildPath.path+'-navgrandchildbtn'"
                           :to="navTo(grandchildPath)"
                           exact
                           :prepend-icon="grandchildPath.mdiIcon">
                <v-list-item-title>{{ grandchildPath.text }}</v-list-item-title>
              </v-list-item>
              <v-divider></v-divider>
            </div>
            <v-list-item v-if="childPath.children.length==0 && userStore.user?.canViewNavigationItem(navigationItem)"
                         :key="childPath.path+'-navchildbtn'"
                         :to="navTo(childPath)"
                         exact
                         :prepend-icon="childPath.mdiIcon">
              <v-list-item-title>{{ childPath.text }}</v-list-item-title>
              <v-list-item-action></v-list-item-action>
            </v-list-item>
          </template>

        </v-list>
      </v-menu>
    </template>


    <v-spacer></v-spacer>


    <v-chip color="success"
            size="small"
            text="Connected"
            :prepend-icon="mdiWifi"
            v-if="dataSyncStore.useOffline && uiStore.networkConnected"></v-chip>
    <v-chip color="error"
            size="small"
            text="Offline"
            :prepend-icon="mdiWifiStrengthOffOutline "
            v-else-if="dataSyncStore.useOffline"></v-chip>

    <v-btn class="ml-2 mr-2" @click="dataSyncDrawer=true" size="small" :icon="mdiSync" v-if="userStore.isSignedIn">
      <v-badge color="warning"
               :content="dataSyncStore.uploadQueue.length"
               v-if="dataSyncStore.uploadQueue.length>0">
        <v-icon :icon="mdiSyncAlert"></v-icon>
      </v-badge>
      <v-icon :icon="mdiSync" v-else></v-icon>
      <v-tooltip activator="parent" location="bottom">Data Sync</v-tooltip>
    </v-btn>

    <div v-if="userStore.isSignedIn" class="mr-2 text-body-small hidden-sm-and-down">
      {{ userStore.user?.name ?? '' }}
    </div>

    <v-menu offset-y>
      <template #[`activator`]="{ props }">
        <v-btn v-bind="props" :icon="mdiDotsVertical"></v-btn>
      </template>

      <v-list>
        <v-list-subheader v-if="userStore.isSignedIn">
          {{ userStore.user?.name ?? '' }}
        </v-list-subheader>


        <v-list-item to="/auth/sign-out" v-if="userStore.isSignedIn" :prepend-icon="mdiLogout">
          <v-list-item-title>Sign Out</v-list-item-title>
        </v-list-item>

        <v-list-item to="/auth/sign-in" v-else :prepend-icon="mdiLogin">
          <v-list-item-title>Sign In</v-list-item-title>
        </v-list-item>

        <v-divider></v-divider>

        <v-list-item href="https://apps.garrettcounty.org/portal" :prepend-icon="mdiCube">
          <v-list-item-title>App Portal</v-list-item-title>
        </v-list-item>

        <v-divider></v-divider>

        <v-list-item class="no-hover-active">
          App: {{ appVersion }}<br>
          API: {{ apiVersion }}
        </v-list-item>
      </v-list>
    </v-menu>

    <v-progress-linear indeterminate absolute color="primary" v-if="uiStore.isNavigating"></v-progress-linear>

  </v-app-bar>

  <v-navigation-drawer v-model="drawer" temporary width="350" class="d-print-none">
    <v-list nav v-model:opened="openGroups">
      <template v-for="navigationItem in navigationItems">
        <v-list-item v-if="navigationItem.children.length==0 && userStore.user?.canViewNavigationItem(navigationItem)"
                     :key="navigationItem.path+'-navdrw-btn'"
                     :exact="true"
                     :to="navTo(navigationItem)"
                     link
                     :prepend-icon="navigationItem.mdiIcon"
                     :title="navigationItem.text"></v-list-item>

        <v-list-group v-else-if="navigationItem.children.length>0 && userStore.user?.canViewNavigationItem(navigationItem)"
                      :key="navigationItem.path+'-navdrw-grp'"
                      :value="navigationItem.name"
                      :prepend-icon="navigationItem.mdiIcon">
          <template v-slot:activator="{props}">
            <v-list-item :title="navigationItem.text" v-bind="props" :value="navigationItem.name"></v-list-item>
          </template>

          <template v-for="childPath in navigationItem.children" :key="childPath.path+'-navdrw-child-btn'">
            <v-list-item
              :exact="true"
              :to="navTo(childPath)"
              link
              :prepend-icon="childPath.mdiIcon"
              :title="childPath.text"></v-list-item>
          </template>
        </v-list-group>
      </template>

    </v-list>
  </v-navigation-drawer>

  <v-navigation-drawer v-model="dataSyncDrawer" location="right" temporary width="350" class="d-print-none">
    <v-list>
      <v-list-item>
        <v-checkbox v-model="dataSyncStore.useOffline"
                    @change="dataSyncStore.useOfflineChanged"
                    label="Use Offline"></v-checkbox>
        <div class="text-body-small">{{ storageMessage }} - <span v-if="!storagePersisted">Not</span> Persisted</div>
      </v-list-item>
      <v-list-item v-if="dataSyncStore.useOffline">
        <v-row no-gutters>
          <v-col class="align-self-center">
            <div class="font-weight-bold">Download Queue</div>
            <div class="text-body-small">Last dowloaded
              {{ dataSyncStore.lastDownloadDataSync ? format(dataSyncStore.lastDownloadDataSync, 'MMM d, yyyy h:mmaaa') : '-unknown-' }}
            </div>
          </v-col>
          <v-col cols="auto">
            <v-btn variant="text"
                   :loading="dataSyncStore.downloading"
                   :disabled="!dataSyncStore.canDownloadSync"
                   @click="syncDownloadData">
              <v-icon :icon="mdiDownload"></v-icon>
              Download
            </v-btn>
          </v-col>
        </v-row>
      </v-list-item>
      <v-list-item v-if="dataSyncStore.useOffline && dataSyncStore.downloadQueues.length==0" class="text-body-small">
        No items in download queue
      </v-list-item>
      <template v-if="dataSyncStore.useOffline">
        <template v-for="queue in dataSyncStore.downloadQueues" :key="queue.id">
          <v-list-item-subtitle class="pl-4">
            <v-row>
              <v-col cols="auto">
                <v-progress-circular indeterminate
                                     color="primary"
                                     size="16"
                                     v-if="queue.running"></v-progress-circular>
                <v-icon :icon="mdiCheckCircle" size="18" color="success" v-else-if="queue.complete"></v-icon>
                <v-icon :icon="mdiPauseCircle" size="18" color="grey-lighten-1" v-else></v-icon>
              </v-col>
              <v-col cols="auto" class="text-body-small font-weight-bold">
                <div>{{ queue.name ? queue.name : queue.id }}</div>
              </v-col>
            </v-row>
          </v-list-item-subtitle>
          <v-list-item class="pl-8" v-for="task in queue.tasks" :key="task.id">
            <v-row>
              <v-col cols="auto">
                <v-progress-circular indeterminate
                                     color="primary"
                                     size="16"
                                     v-if="task.running"></v-progress-circular>
                <v-icon :icon="mdiCheckCircle" size="18" color="success" v-else-if="task.complete"></v-icon>
                <v-icon :icon="mdiPauseCircle" size="18" color="grey-lighten-1" v-else></v-icon>
              </v-col>
              <v-col cols="auto" class="text-body-small">
                <div>{{ task.title }}</div>
              </v-col>
            </v-row>
          </v-list-item>
        </template>
      </template>

      <v-divider class="my-6" v-if="dataSyncStore.useOffline"></v-divider>

      <v-list-item v-if="dataSyncStore.useOffline">
        <v-row no-gutters>
          <v-col class="align-self-center">
            <div class="font-weight-bold">Upload Queue</div>
            <div class="text-body-small">Last uploaded
              {{ dataSyncStore.lastUploadDataSync ? format(dataSyncStore.lastUploadDataSync, 'MMM d, yyyy h:mmaaa') : '-unknown-'
              }}
            </div>
          </v-col>
          <v-col cols="auto">
            <v-btn variant="text"
                   :loading="dataSyncStore.uploading"
                   :disabled="!dataSyncStore.canUploadSync"
                   @click="dataSyncStore.syncUploadData()">
              <v-icon :icon="mdiUpload"></v-icon>
              Upload
            </v-btn>
          </v-col>
        </v-row>
      </v-list-item>
      <v-list-item v-if="dataSyncStore.useOffline && dataSyncStore.uploadQueue.length==0" class="text-body-small">
        No items in upload queue.
      </v-list-item>
      <template v-if="dataSyncStore.useOffline">
        <v-list-item v-for="queueItem in dataSyncStore.uploadQueue" :key="queueItem.id">
          <v-row>
            <v-col cols="auto" class="w-[18px]">
              <v-progress-circular indeterminate
                                   color="primary"
                                   size="16"
                                   v-if="queueItem.running"></v-progress-circular>
              <v-icon :icon="mdiCheckCircle" size="18" color="success" v-else-if="queueItem.complete"></v-icon>
              <v-icon :icon="mdiPauseCircle" size="18" color="grey-lighten-1" v-else></v-icon>
            </v-col>
            <v-col class="text-body-small">
              <div>{{ queueItem.url }}</div>
              <div>{{ queueItem.dateTime }}</div>
            </v-col>
          </v-row>
        </v-list-item>
      </template>
    </v-list>
  </v-navigation-drawer>

</template>
