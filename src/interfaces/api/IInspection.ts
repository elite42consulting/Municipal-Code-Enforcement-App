import IMetaField from "@/interfaces/api/IMetaField";

/** \app\models\component\inspection — one site visit, embedded on a case. */
export default interface IInspection {
  _id: string
  at: string
  officerId: string | null
  notes: string
  photoFileIds: string[]
  outcome: string
  _meta: {
    fields: {
      _id: IMetaField
      at: IMetaField
      officerId: IMetaField
      notes: IMetaField
      photoFileIds: IMetaField
      outcome: IMetaField
    }
  }
}
