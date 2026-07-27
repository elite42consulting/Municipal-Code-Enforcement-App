// Utilities
import {defineStore} from 'pinia'
import {Ref, ref} from "vue";
import * as constants from "@/constants";
import {jwtDecode} from "jwt-decode";
import AuthError from "@/errors/AuthError";
import {IAccessToken} from "@/interfaces/IAccessToken";
import {IApiAuthAuthorizeData} from "@/interfaces/IApiAuthAuthorize";
import AuthUser from "@/models/AuthUser";
import MyApiService from "@/services/MyApiService";
import {myDb} from "@/services/myDb";
import {useUiStore} from "@/store/ui.store";


// You can name the return value of `defineStore()` anything you want,
// but it's best to use the name of the store and surround it with `use`
// and `Store` (e.g. `useUserStore`, `useCartStore`, `useProductStore`)
// the first argument is a unique id of the store across your application
export const useUserStore = defineStore('user', () => {

    const uiStore = useUiStore()

    const accessToken: Ref<string> = ref('')
    const refreshToken: Ref<string> = ref('')
    const lastDataSyncAttempt: Ref<string | undefined> = ref(undefined)
    const user: Ref<AuthUser | null> = ref(null)
    const isSignedIn: Ref<boolean> = ref(false)
    const gettingAccessToken: Ref<boolean> = ref(false)

    //------------------------------------------------------------------------------------------------------------------
    //------ ACTIONS ---------------------------------------------------------------------------------------------------
    //------------------------------------------------------------------------------------------------------------------
    function reset() {
      accessToken.value = ''
      refreshToken.value = ''
      lastDataSyncAttempt.value = undefined
      user.value = null
      isSignedIn.value = false
      gettingAccessToken.value = false
    }


    /**
     * @throws AuthError
     */
    async function setAccessAndRefreshTokens(newAccessToken:string, newRefreshToken:string):Promise<void> {
      accessToken.value = newAccessToken;
      refreshToken.value = newRefreshToken;
      await myDb.accessRefresh.put({ id:1, accessToken:accessToken.value, refreshToken:refreshToken.value });
      _setAccessTokenData( newAccessToken );
    }


    /**
     * @throws AuthError
     */
    function _setAccessTokenData(newAccessToken:string): void {
      try {
        const decodedAccessToken = jwtDecode<IAccessToken>(newAccessToken);
        accessToken.value = newAccessToken;
        //roles = decodedAccessToken.scope;
        user.value = new AuthUser(decodedAccessToken.data);
        isSignedIn.value = true;
      } catch (e) {
        throw new AuthError('Invalid authentication token provided', 500, e, 'DDA5CE54-D6DB-4753-85FF-B947ED042ACE');
      }
    }


    /**
     * @throws AuthError
     */
    async function getAccessToken(): Promise<string> {
      if (gettingAccessToken.value) {
        //console.log('getAccessToken - waiting');
        await constants.waitUntil(() => !gettingAccessToken.value)
      }

      //console.log('getAccessToken - start');
      gettingAccessToken.value = true

      //assume our current token is still valid
      let getNewToken = false;

      //if we are offline, do not try to update token
      if(uiStore.networkConnected) {
        //console.log('getAccessToken - access token expired but we are offline so do not refresh it yet');

        try {
          const decodedCurrentAccessToken = jwtDecode<IAccessToken>(accessToken.value);
          if (Date.now() >= ((decodedCurrentAccessToken.exp ?? 0) * 1000)) {
            getNewToken = true;
            //console.log('getAccessToken - access token expired');
          }
        } catch {
          //console.log('getAccessToken - access token invalid');
          getNewToken = true;
        }

        if (getNewToken) {
          //console.log('getAccessToken - exchange refresh token');
          accessToken.value = ''
          await exchangeRefreshToken()
        }
      }

      //console.log('getAccessToken - return access token');
      gettingAccessToken.value = false

      return accessToken.value;

    }



    /**
     * @throws AuthError
     */
    async function exchangeRefreshToken(): Promise<void> {
      //console.log('exchangeRefreshToken - start');

      //if refresh token is invalid or expired, send user to sign in page
      let refreshTokenExpiredInvalid = false;
      try {
        const decodedCurrentRefreshToken = jwtDecode<IAccessToken>(refreshToken.value);
        if (Date.now() > ((decodedCurrentRefreshToken.exp ?? 0) * 1000)) {
          refreshTokenExpiredInvalid = true;
          //console.log('refresh token expired');
        }
      } catch {
        //console.log('exchangeRefreshToken - refresh token invalid');
        refreshTokenExpiredInvalid = true;
      }

      if (refreshTokenExpiredInvalid) {
        //console.log('exchangeRefreshToken - redirect user to sign in page');
        isSignedIn.value = false
        throw new AuthError('Refresh token expired')
        //await router.push('/auth/sign-in')
        //return;
      }


      //refresh token is valid, exchange it for a new access token and refresh token
      const payload = {
        'grant_type': 'refresh_token',
        'refresh_token': refreshToken.value,
        'client_id': constants.VUE_APP_CODE_ENFORCEMENT_API_CLIENT_ID,
        'scope': user.value?.roles.join(' ') ?? ''
      };

      try {
        //console.log('exchangeRefreshToken - exchange refresh token');
        const apiResponse: Response = await MyApiService.post('auth/authorize', payload, {}, false);
        const apiResponseData: IApiAuthAuthorizeData = await apiResponse.json()

        if (!apiResponseData || !apiResponseData.access_token || !apiResponseData.refresh_token) {
          throw new AuthError('Access or refresh token not in response from API')
        }

        await setAccessAndRefreshTokens( apiResponseData.access_token, apiResponseData.refresh_token )

      } catch (e: unknown) {

        //console.log('exchangeRefreshToken - error exchanging refresh token: ' + e.message);

        reset()

        throw e
        //await router.push('/auth/sign-in')
      }
      //console.log('exchangeRefreshToken - end');
    }

    /**
     * @throws AuthError
     */
    async function exchangeAuthorizationGrantCode(authorizationGrantCode: string): Promise<void> {
      //console.log('exchangeAuthorizationGrantCode - start');

      //refresh token is valid, exchange it for a new access token and refresh token
      const payload = {
        'grant_type': 'authorization_code',
        'code': authorizationGrantCode,
        'client_id': constants.VUE_APP_CODE_ENFORCEMENT_API_CLIENT_ID
      };
      const apiResponse: Response = await MyApiService.post('auth/authorize', payload, {}, false);
      const apiResponseData: IApiAuthAuthorizeData = await apiResponse.json()

      if (!apiResponseData || !apiResponseData.access_token || !apiResponseData.refresh_token) {
        throw new AuthError('Access or refresh token not in response from API')
      }

      await setAccessAndRefreshTokens( apiResponseData.access_token, apiResponseData.refresh_token )

      //console.log('exchangeAuthorizationGrantCode - end');
    }


    return {
      //state
      accessToken,
      refreshToken,
      user,
      gettingAccessToken,
      isSignedIn,

      //computed

      //actions
      _setAccessTokenData,
      getAccessToken,
      exchangeAuthorizationGrantCode,
      reset
    }
  },
  {
    persist: {
      key: 'CODE_ENFORCEMENT_user',
      pick: ['accessToken', 'refreshToken', 'lastDataSyncAttempt'],
      afterHydrate: (/*ctx: PiniaPluginContext*/) => {
        const userStore = useUserStore()
        if (userStore.accessToken) {
          userStore._setAccessTokenData(userStore.accessToken)
        }
      }
    },
  })
