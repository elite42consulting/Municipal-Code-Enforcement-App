import IMetaField from "@/interfaces/api/IMetaField";

/** \app\models\component\delivery — how a letter was served. */
export default interface IDelivery {
  method: string
  sentAt: string | null
  certifiedTrackingNumber: string
  deliveredAt: string | null
  postedPhotoFileId: string | null
  _meta: {
    fields: {
      method: IMetaField
      sentAt: IMetaField
      certifiedTrackingNumber: IMetaField
      deliveredAt: IMetaField
      postedPhotoFileId: IMetaField
    }
  }
}
