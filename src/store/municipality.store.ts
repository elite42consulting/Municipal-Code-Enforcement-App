// Utilities
import {defineStore} from 'pinia'
import {computed, ComputedRef, Ref, ref} from "vue";
import IMunicipality from "@/interfaces/api/IMunicipality";
import MyApiService from "@/services/MyApiService";

/**
 * The municipality directory and the town the user is currently working in.
 *
 * Nearly every list in the app takes a `municipalityId` filter and every
 * officer works a fixed handful of towns, so the choice is made once and
 * persisted rather than re-picked on each screen. The API constrains the filter
 * to the caller's own municipalities regardless of what is sent, so this is a
 * convenience, never an authorization boundary.
 */
export const useMunicipalityStore = defineStore('municipality', () => {

    //------------------------------------------------------------------------------------------------------------------
    //------ STATE -----------------------------------------------------------------------------------------------------
    //------------------------------------------------------------------------------------------------------------------
    const municipalities: Ref<IMunicipality[]> = ref([])
    const selectedId: Ref<string | null> = ref(null)
    const loading: Ref<boolean> = ref(false)
    const loaded: Ref<boolean> = ref(false)

    //------------------------------------------------------------------------------------------------------------------
    //------ REACTIONS -------------------------------------------------------------------------------------------------
    //------------------------------------------------------------------------------------------------------------------
    const selected: ComputedRef<IMunicipality | undefined> = computed(() =>
      municipalities.value.find(municipality => municipality._id === selectedId.value)
    )

    /** `&municipalityId=…` for a list request, or '' when no town is selected. */
    const filterQuery: ComputedRef<string> = computed(() =>
      selectedId.value ? '&municipalityId=' + selectedId.value : ''
    )

    /** Display name for an id held on a case, fine, property or complaint. */
    const nameFor: ComputedRef<(id: string | null | undefined) => string> = computed(() =>
      (id: string | null | undefined): string => {
        if (!id) {
          return ''
        }
        return municipalities.value.find(municipality => municipality._id === id)?.name ?? id
      }
    )

    //------------------------------------------------------------------------------------------------------------------
    //------ ACTIONS ---------------------------------------------------------------------------------------------------
    //------------------------------------------------------------------------------------------------------------------

    /**
     * Load the directory once per session. Failure is not fatal to a page —
     * lists still work unfiltered and fall back to showing raw ids — so this
     * swallows the error and lets the caller carry on.
     */
    async function load(force: boolean = false): Promise<void> {
      if (loading.value || (loaded.value && !force)) {
        return
      }
      loading.value = true
      try {
        const apiResponse = await MyApiService.get('/municipality?limit=10000')
        municipalities.value = await apiResponse.json()
        loaded.value = true

        //drop a persisted selection that no longer resolves (town deleted, or
        //the user's assignments changed since they last signed in)
        if (selectedId.value && !selected.value) {
          selectedId.value = null
        }
      } catch {
        municipalities.value = []
      } finally {
        loading.value = false
      }
    }

    function reset(): void {
      municipalities.value = []
      selectedId.value = null
      loaded.value = false
      loading.value = false
    }

    return {
      //state
      municipalities,
      selectedId,
      loading,
      loaded,
      //reactions
      selected,
      filterQuery,
      nameFor,
      //actions
      load,
      reset
    }
  },
  {
    persist: {
      key: 'CODE_ENFORCEMENT_municipality',
      pick: ['selectedId']
    }
  }
)
