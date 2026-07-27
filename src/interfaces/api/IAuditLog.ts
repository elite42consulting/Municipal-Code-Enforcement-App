import IMetaDb from "@/interfaces/api/IMetaDb";
import IMetaField from "@/interfaces/api/IMetaField";
import IMetaUi from "@/interfaces/api/IMetaUi";

/**
 * \app\models\auditLog — one immutable row per workflow transition. Readable
 * by system admins only (enforced by the API's auditLog controller).
 */
export default interface IAuditLog {
  _id: string
  actorUserId: string | null
  entityType: string
  entityId: string
  event: string
  from: string | null
  to: string | null
  payloadJson: string | null
  at: string
  _meta: {
    fields: {
      _id: IMetaField
      actorUserId: IMetaField
      entityType: IMetaField
      entityId: IMetaField
      event: IMetaField
      from: IMetaField
      to: IMetaField
      payloadJson: IMetaField
      at: IMetaField
    }
    db?: IMetaDb | null
  },
  ui: IMetaUi,
  db: IMetaDb | undefined | null
}
