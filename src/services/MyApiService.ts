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

}

export default new MyApiService( config )
