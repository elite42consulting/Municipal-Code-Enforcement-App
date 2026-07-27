import {defineStore} from 'pinia'
import {computed, ComputedRef, Ref, ref} from "vue";
import {v4 as uuidv4} from 'uuid';
import ISnackbar from "@/interfaces/ISnackbar";
import CustomError from "@/errors/CustomError";

export const useUiStore = defineStore('ui', () => {

  //------------------------------------------------------------------------------------------------------------------
  //------ STATE -----------------------------------------------------------------------------------------------------
  //------------------------------------------------------------------------------------------------------------------
  let currentSnackbarTimeoutId: number|undefined = undefined
  let currentSnackbarDisplayIntervalId: number|undefined = undefined
  const currentSnackbarRemainingMillisecond: Ref<number> = ref(0)
  const currentSnackbarId: Ref<string> = ref('')
  const snackbars: Ref<ISnackbar[]> = ref([])
  const defaultSnackbarTimeout = 3000
  const defaultSnackbarErrorTimeout = 5000
  const isProcessingSnackbars: Ref<boolean> = ref(false);
  const isNavigating: Ref<boolean> = ref(false);
  const networkConnected: Ref<boolean> = ref(window.navigator.onLine)

  //------------------------------------------------------------------------------------------------------------------
  //------ REACTIONS -------------------------------------------------------------------------------------------------
  //------------------------------------------------------------------------------------------------------------------
  function processSnackbars() {
    if (currentSnackbar.value!=undefined || snackbars.value.length==0) {
      return;
    }

    //console.log('process ' + snackbars.value.length)
    currentSnackbarId.value = snackbars.value[0].id ?? ''

    isProcessingSnackbars.value = true

    const timeout: number = snackbars.value[0]?.timeout ?? defaultSnackbarTimeout
    currentSnackbarTimeoutId = window.setTimeout(() => {
      //console.log('timeout')
      resetProcessing()
      snackbars.value.splice(0, 1)
      processSnackbars()
    }, timeout)

    clearInterval(currentSnackbarDisplayIntervalId)
    currentSnackbarRemainingMillisecond.value = timeout
    currentSnackbarDisplayIntervalId = window.setInterval(() => {
      currentSnackbarRemainingMillisecond.value = currentSnackbarRemainingMillisecond.value - 50
    }, 50)
  }

  function resetProcessing() {
    isProcessingSnackbars.value = false
    currentSnackbarId.value = ''

    clearTimeout(currentSnackbarTimeoutId)
    clearInterval(currentSnackbarDisplayIntervalId)
    currentSnackbarTimeoutId = undefined
    currentSnackbarDisplayIntervalId = undefined
  }

  //------------------------------------------------------------------------------------------------------------------
  //------ ACTIONS ---------------------------------------------------------------------------------------------------
  //------------------------------------------------------------------------------------------------------------------
  function getSnackbar(id: string): ISnackbar | null {
    for (const snackbar of snackbars.value) {
      if (snackbar.id == id) {
        return snackbar
      }
    }
    return null
  }

  /**
   * @param Snackbar
   * @returns Snackbar
   */
  function sendSnackbar({
                          id = '',
                          message = '',
                          color = 'blue lighten-4',
                          timeout = defaultSnackbarTimeout
                        }: ISnackbar) {
    const snackbar: ISnackbar = {
      id: id == '' ? uuidv4() : id,
      color: color,
      message: message,
      timeout: timeout,
    }
    snackbars.value.push(snackbar)
    if (snackbars.value.length == 1) {
      processSnackbars()
    }
    return snackbar
  }


  function sendErrorSnackbar(e: CustomError | Error): ISnackbar {
    const snackbar: ISnackbar = {
      id: uuidv4(),
      color: 'error',
      message: e.message,
      timeout: defaultSnackbarErrorTimeout,
    }
    if (snackbars.value.length == 1) {
      processSnackbars()
    }
    return sendSnackbar(snackbar)
  }

  function cancelSnackbar(snackbarId: string) {
    //console.log('cancelSnackbar')
    //remove section from list
    snackbars.value = snackbars.value.filter((snackbar) => snackbar.id !== snackbarId)

    if (snackbarId == currentSnackbarId.value) {
      //console.log('cancel current')
      resetProcessing()
      processSnackbars()
    }
  }

  function cancelAllSnackbars() {
    resetProcessing()
    snackbars.value = []
  }


  const currentSnackbar:ComputedRef<ISnackbar|undefined> = computed((): ISnackbar | undefined => {
    for (const snackbar of snackbars.value) {
      if (snackbar.id == currentSnackbarId.value) {
        return snackbar
      }
    }
    return undefined
  })

  const currentProgressBar:ComputedRef<number> = computed((): number => {
    return Math.round((((currentSnackbar.value?.timeout ?? 1)-currentSnackbarRemainingMillisecond.value)/(currentSnackbar.value?.timeout ?? 1))*100)
  })

  const totalSnackbars:ComputedRef<number> = computed((): number => {
    return snackbars.value.length
  })

  return {
    networkConnected,

    getSnackbar,
    sendSnackbar,
    sendErrorSnackbar,
    cancelSnackbar,
    cancelAllSnackbars,
    isNavigating,

    //computed
    currentSnackbar,
    currentProgressBar,
    totalSnackbars
  }
})
