/**
 * Response of `GET /report/monthly` — the computed council report for one
 * municipality and month. Built by the API's monthlyReportGenerator, not
 * serialized from a model, so it carries no `_meta`.
 *
 * `GET /report/monthly/pdf` renders the same numbers as the branded PDF that
 * the nightly job mails to councils.
 */
export default interface IMonthlyReport {
  municipalityId: string
  municipalityName: string
  periodLabel: string
  stats: {
    openCases: number
    openedThisPeriod: number
    closedThisPeriod: number
    reinspectionsDue: number
    finesIssued: number
    finesCollected: number
  }
  rows: {
    caseNumber: string
    address: string
    status: string
    lastActionType: string
    lastActionAt: string
  }[]
}
