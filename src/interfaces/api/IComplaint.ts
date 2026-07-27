import IMetaDb from "@/interfaces/api/IMetaDb";
import IMetaField from "@/interfaces/api/IMetaField";
import IMetaUi from "@/interfaces/api/IMetaUi";

/**
 * \app\models\complaint — a public tip or official intake. Read-only in the
 * app apart from triage (POST /complaint/{id}/triage), which resolves the
 * property and opens a case, or dismisses the tip.
 */
export default interface IComplaint {
  _id: string
  municipalityId: string
  status: string
  propertyAddressRaw: string
  normalizedAddress: string
  propertyId: string | null
  description: string
  reporterName: string
  reporterEmail: string
  reporterPhone: string
  submittedAt: string
  sourceIp: string
  linkedCaseId: string | null
  _meta: {
    fields: {
      _id: IMetaField
      municipalityId: IMetaField
      status: IMetaField
      propertyAddressRaw: IMetaField
      normalizedAddress: IMetaField
      propertyId: IMetaField
      description: IMetaField
      reporterName: IMetaField
      reporterEmail: IMetaField
      reporterPhone: IMetaField
      submittedAt: IMetaField
      sourceIp: IMetaField
      linkedCaseId: IMetaField
    }
    db?: IMetaDb | null
  },
  ui: IMetaUi,
  db: IMetaDb | undefined | null
}
