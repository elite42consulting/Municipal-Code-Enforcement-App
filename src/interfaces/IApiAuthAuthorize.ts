export interface IApiAuthAuthorizeResponse {
  data: IApiAuthAuthorizeData
}

export interface IApiAuthAuthorizeData {
  access_token: string
  refresh_token: string
}
