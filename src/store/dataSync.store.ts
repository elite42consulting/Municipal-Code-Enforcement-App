import {defineStore} from 'pinia'
import {computed, Ref, ref} from "vue";
import {useUserStore} from "@/store/user.store";
import {differenceInHours, formatISO, parseISO} from "date-fns";
import MyApiService from "@/services/MyApiService";
import {useUiStore} from "@/store/ui.store";
import {
  DownloadQueue,
  IDownloadQueue,
  IDownloadQueueTask,
  IUploadQueueTask,
  UploadQueueTask,
  UploadQueueTaskDb,
  UploadQueueTaskFromDb
} from "@/interfaces/IDataSync";
import {myDb} from "@/services/myDb";


export const useDataSyncStore = defineStore('dataSync', () => {

    const uiStore = useUiStore()
    const userStore = useUserStore()

    const useOffline: Ref<boolean> = ref(false)

    const downloading: Ref<boolean> = ref(false)
    const lastDownloadDataSync: Ref<string | undefined> = ref(undefined)
    const downloadQueues: Ref<IDownloadQueue[]> = ref([])

    const uploading: Ref<boolean> = ref(false)
    const lastUploadDataSync: Ref<string | undefined> = ref(undefined)
    const uploadQueue: Ref<IUploadQueueTask[]> = ref([])

    const downloadQueuesById: ComputedRef<Record<string, IDownloadQueue>> = computed((): Record<string, IDownloadQueue> => {
      const queues: Record<string, IDownloadQueue> = {}
      for (const queue of downloadQueues.value) {
        queues[queue.id] = queue
      }
      return queues
    })
    const downloadQueuesComplete: ComputedRef<boolean> = computed((): boolean => {
      let complete = true
      for (const queue of downloadQueues.value) {
        if (!queue.complete) {
          complete = false
        }
      }
      return complete
    })

    const needDownloadSync: ComputedRef<boolean> = computed((): boolean => {
      return userStore.isSignedIn && (lastDownloadDataSync.value == undefined || differenceInHours(new Date(), parseISO(lastDownloadDataSync.value)) >= 12) && window.navigator.onLine
    })

    const needUploadSync: ComputedRef<boolean> = computed((): boolean => {
      return userStore.isSignedIn && (lastUploadDataSync.value == undefined || differenceInHours(new Date(), parseISO(lastUploadDataSync.value)) > 2) && window.navigator.onLine
    })

    const canDownloadSync: ComputedRef<boolean> = computed((): boolean => {
      return userStore.isSignedIn && window.navigator.onLine
    })

    const canUploadSync: ComputedRef<boolean> = computed((): boolean => {
      return userStore.isSignedIn && window.navigator.onLine
    })

    const syncDownloadData = async () => {
      if (!uiStore.networkConnected) {
        // console.log('--cannot download sync - not connected to internet')
      }
      downloading.value = true
      // console.log('--do download sync')

      const queue1: IDownloadQueue = DownloadQueue([], [], 'Queue 1')
      //const queue1_1: IDownloadQueue = DownloadQueue([], [queue1.id], 'Queue 1-1')

      //queue 1
      /*queue1.tasks.push(DownloadQueueTask('Get inspection table (default)', async () => {
          inspectionStore.resetAllTableIndexing()
          uiFilterStore.resetInspectionTableFilter()
          inspectionStore.serverDataTable.updateFilters(uiFilterStore.inspectionTableFilters, false)
          await inspectionStore.getForTable(true)
        })
      )*/

      downloadQueues.value = [queue1]

      await processDownloadQueues()
    }

    const processDownloadQueues = async () => {
      downloading.value = true
      // console.log('process download queues')

      const watchQueueIds: string[] = []

      for (const queue of downloadQueues.value) {
        //if this queue is already finished don't run it again
        if (queue.complete || queue.running) {
          continue;
        }

        //check for queues that must run first
        if (queue.waitUntilFinished.length > 0) {
          let queueCanStart = true
          for (const id of queue.waitUntilFinished) {
            if (!downloadQueuesById.value[id].complete) {
              watchQueueIds.push(...queue.waitUntilFinished)
              // console.log('--queue ' + queue.id + ' requires another to finish first')
              // console.log(watchQueueIds)
              queueCanStart = false
            }
          }

          if (!queueCanStart) {
            continue
          }
        }

        //run queue
        const runningQueue = runDownloadQueue(queue)

        runningQueue.then(async () => {
          await afterDownloadQueueResolves(queue, watchQueueIds)
        }, async () => {
          await afterDownloadQueueResolves(queue, watchQueueIds)
        })

      }


    }

    const afterDownloadQueueResolves = async (queue: IDownloadQueue, watchQueueIds: string[]) => {
      // console.log('--queue ' + queue.id + ' finished')
      if (watchQueueIds.includes(queue.id)) {
        // console.log('--queue ' + queue.id + ' is a prerequisite for others')
        // console.log('--process queues dependent on ' + queue.id)
        await processDownloadQueues()
      }

      if (downloadQueuesComplete.value) {
        // console.log('--all download queues complete')
        downloadQueues.value = []

        //update sync time
        lastDownloadDataSync.value = formatISO(new Date())

        downloading.value = false
      }
    }

    const runDownloadQueue = async (queue: IDownloadQueue) => {
      queue.running = true

      try {
        const runningTasks: Promise<void>[] = []
        for (const task of queue.tasks) {
          runningTasks.push(runDownloadTask(task))
        }
        await Promise.all(runningTasks)
        queue.complete = true
      } catch  {
        queue.error = true
      } finally {
        queue.running = false
      }
    }

    const runDownloadTask = async (task: IDownloadQueueTask) => {
      task.running = true

      try {
        await task.method()
        task.complete = true
      } catch  {
        task.error = true
      } finally {
        task.running = false
      }
    }

    const syncUploadData = async () => {
      if (uploadQueue.value.length == 0) {
        return
      }
      uploading.value = true

      const taskIndexesToRemove: number[] = []
      for (let taskIndex = 0; taskIndex < uploadQueue.value.length; taskIndex++) {
        const task = uploadQueue.value[taskIndex]
        task.running = true
        try {
          await MyApiService.post(task.url, task.body)
          uiStore.sendSnackbar({message: 'Uploaded ' + task.url, color: 'success'})
          taskIndexesToRemove.push(taskIndex)
          task.complete = true
        } catch (e: unknown) {
          task.error = true
          if((e instanceof Error || e instanceof Error) && e.message) {
            task.message = e.message
            uiStore.sendErrorSnackbar(e)
          }
        } finally {
          task.running = false
        }
      }

      for (let i = taskIndexesToRemove.length - 1; i >= 0; i--) {
        await myDb.uploadQueueTask.delete(uploadQueue.value[i].id)
        uploadQueue.value.splice(i, 1)
      }

      //update sync time
      lastUploadDataSync.value = formatISO(new Date())

      uploading.value = false
    }

    const addToUploadQueue = async (url: string, requestBody: unknown) => {
      const item = UploadQueueTask(url, requestBody)
      uploadQueue.value.push(item)
      try {
        await myDb.uploadQueueTask.add(UploadQueueTaskDb(item));
      } catch {
        // console.log(e)
      }
    }
    const useOfflineChanged = async () => {
      if (useOffline.value && needDownloadSync.value) {
        syncDownloadData()
      }
    }


    return {
      downloading,
      lastDownloadDataSync,
      needDownloadSync,
      canDownloadSync,
      syncDownloadData,
      downloadQueues,
      downloadQueuesComplete,

      useOffline,
      useOfflineChanged,

      uploading,
      uploadQueue,
      lastUploadDataSync,
      needUploadSync,
      canUploadSync,
      syncUploadData,
      addToUploadQueue
    }
  },
  {
    persist: {
      key: 'CODE_ENFORCEMENT_dataSync',
      pick:
        ['lastDownloadDataSync', 'lastUploadDataSync', 'useOffline'],
      afterHydrate: async (/*ctx: PiniaPluginContext*/) => {
        const dataSyncStore = useDataSyncStore()
        const items = await myDb.uploadQueueTask.toArray()

        //reset ui of upload queue
        for (const i in items) {
          dataSyncStore.uploadQueue.push(UploadQueueTaskFromDb(items[i]))
        }
      }
    }
  }
)
