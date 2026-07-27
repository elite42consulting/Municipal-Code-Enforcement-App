import ApiService, {ApiAdvancedResponse, ApiConfig, ApiError} from "@gcgov/apiservice"
import {useUserStore} from "@/store/user.store";
import * as constants from "@/constants";
import ServerDataTable from "@/models/ServerDataTable";

/**
 * Example usage:
 * import MyApiService from "@/services/MyApiService"
 * try {
 *     apiResponse = await MyApiService.get( 'widget/' + widgetId )
 * }
 * catch( e ) {
 *     console.log(e)
 * }
 */
const config = new ApiConfig(
  constants.VUE_APP_CODE_ENFORCEMENT_API_URL,      //base url for the api
  constants.VUE_APP_CODE_ENFORCEMENT_API_URL_PARAMS,     //url parameters to be added to every request
  true,                          //api requires authentication
  async ():Promise<string> => {
    const userStore = useUserStore()//method to get and auto refresh the api access token
    const apiAccessToken = await userStore.getAccessToken()
    if( apiAccessToken==='' ) {
      console.log( 'empty access token' );
      throw new ApiError( 'Not authenticated', 401 );
    }

    return apiAccessToken
  }
)

class MyApiService extends ApiService {

  //add custom methods here, if required
  getForTable = async ( baseUrl:string, serverDataTable:ServerDataTable ):Promise<ApiAdvancedResponse> => {
    const apiAdvResponse:ApiAdvancedResponse = await this.getAdv(serverDataTable.getUrl(baseUrl));
    await apiAdvResponse.response;
    return apiAdvResponse
  }

  /**
   * Fetch a binary endpoint and hand back an object URL for inline display —
   * inspection photos and municipality logos, which belong in an <img> rather
   * than in the user's downloads folder. Use getDownload() when the user
   * actually wants the file (letters, court reports, monthly report PDFs);
   * it handles the blob and the Content-Disposition filename itself.
   *
   * Callers own the returned URL and should revokeObjectURL() when done.
   */
  getObjectUrl = async ( url:string, authentication:boolean = true ):Promise<string> => {
    const response:Response = await this.get( url, {}, authentication )
    return window.URL.createObjectURL( await response.blob() )
  }

  /**
   * Multipart POST, for the endpoints that take uploaded files alongside form
   * fields (case inspection photos, municipality logo).
   *
   * Goes through post() rather than postForm() on purpose: buildConfig assigns
   * a FormData body as-is and leaves Content-Type unset, which is what lets
   * fetch generate the multipart boundary. postForm() sets the header by hand
   * and the boundary is lost, so the API sees an empty $_FILES.
   */
  postMultipart = async ( url:string, formData:FormData, authentication:boolean = true ):Promise<Response> => {
    return await this.post( url, formData, {}, authentication )
  }

}

export default new MyApiService( config )
