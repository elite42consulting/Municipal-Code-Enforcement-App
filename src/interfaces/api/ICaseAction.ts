import IDelivery from "@/interfaces/api/IDelivery";
import IMetaField from "@/interfaces/api/IMetaField";

/**
 * \app\models\component\caseAction — an append-only timeline entry on a case.
 * Letter actions carry a `letterPdfFileId`, so the PDF stays downloadable at
 * GET /case/{id}/action/{actionId}/letter.
 */
export default interface ICaseAction {
  _id: string
  type: string
  at: string
  byUserId: string | null
  letterPdfFileId: string | null
  delivery: IDelivery | null
  notes: string
  _meta: {
    fields: {
      _id: IMetaField
      type: IMetaField
      at: IMetaField
      byUserId: IMetaField
      letterPdfFileId: IMetaField
      delivery: IMetaField
      notes: IMetaField
    }
  }
}
