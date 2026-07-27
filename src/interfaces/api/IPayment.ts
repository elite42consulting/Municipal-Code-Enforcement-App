import IMetaField from "@/interfaces/api/IMetaField";

/** \app\models\component\payment — a clerk-recorded payment against a fine. */
export default interface IPayment {
  _id: string
  amount: number
  method: string
  checkNumber: string
  receivedAt: string
  recordedByUserId: string | null
  note: string
  _meta: {
    fields: {
      _id: IMetaField
      amount: IMetaField
      method: IMetaField
      checkNumber: IMetaField
      receivedAt: IMetaField
      recordedByUserId: IMetaField
      note: IMetaField
    }
  }
}
