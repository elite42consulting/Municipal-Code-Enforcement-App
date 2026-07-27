export interface IResponseCache {
  id: string
  status: number
  statusText: string
  headers: string
  body: Blob | string | null
  cachedAt: Date
}
