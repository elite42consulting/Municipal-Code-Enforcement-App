/**
 * The allowlist projection returned by `GET /public/case/lookup` — case number,
 * town, status, dates, action *types* (no notes), and inspection dates with
 * photo links. Deliberately none of: summary, officer, reporter details,
 * delivery, or fine amounts.
 *
 * `photoUrls` are API-relative paths (`/public/case/{caseNumber}/photo/{id}`)
 * that the app fetches through the unauthenticated api service.
 */
export default interface IPublicCase {
  caseNumber: string
  municipalityName: string
  status: string
  openedAt: string
  closedAt: string | null
  actions: {
    type: string
    at: string
  }[]
  inspections: {
    at: string
    photoUrls: string[]
  }[]
}
