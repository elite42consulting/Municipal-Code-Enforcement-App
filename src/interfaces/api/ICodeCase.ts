import ICaseAction from "@/interfaces/api/ICaseAction";
import IInspection from "@/interfaces/api/IInspection";
import IMetaDb from "@/interfaces/api/IMetaDb";
import IMetaField from "@/interfaces/api/IMetaField";
import IMetaUi from "@/interfaces/api/IMetaUi";

/**
 * \app\models\codeCase (collection `case`) — the central stateful aggregate.
 *
 * `status` is governed by the API's caseWorkflow FSM and is never written
 * directly by the app: transitions go through
 * POST /case/{id}/event/{event}. The full history lives in the append-only
 * `inspections[]` / `actions[]`, so one GET returns the whole timeline.
 */
export default interface ICodeCase {
  _id: string
  caseNumber: string
  municipalityId: string
  propertyId: string
  status: string
  assignedOfficerId: string | null
  violationType: string
  summary: string
  openedAt: string
  closedAt: string | null
  curePeriodDueAt: string | null
  lastActionAt: string | null
  lastActionType: string | null
  lastReminderAt: string | null
  sourceComplaintId: string | null
  inspections: IInspection[]
  actions: ICaseAction[]
  fineIds: string[]
  _meta: {
    fields: {
      _id: IMetaField
      caseNumber: IMetaField
      municipalityId: IMetaField
      propertyId: IMetaField
      status: IMetaField
      assignedOfficerId: IMetaField
      violationType: IMetaField
      summary: IMetaField
      openedAt: IMetaField
      closedAt: IMetaField
      curePeriodDueAt: IMetaField
      lastActionAt: IMetaField
      lastActionType: IMetaField
      lastReminderAt: IMetaField
      sourceComplaintId: IMetaField
      inspections: IMetaField
      actions: IMetaField
      fineIds: IMetaField
    }
    db?: IMetaDb | null
  },
  ui: IMetaUi,
  db: IMetaDb | undefined | null
}

/** Response shape of GET /case/dashboard. */
export interface ICaseDashboard {
  reinspectionDue: ICodeCase[]
  active: ICodeCase[]
}

/**
 * Response shape of GET /case/{id}/events — the workflow events the current
 * actor may dispatch on this case right now, already filtered through the
 * FSM's transition table and its officer guard on the server.
 */
export interface ICaseEvents {
  events: string[]
}
