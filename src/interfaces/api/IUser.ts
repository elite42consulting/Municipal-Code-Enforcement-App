import IMetaDb from "@/interfaces/api/IMetaDb";
import IMetaField from "@/interfaces/api/IMetaField";
import IMetaUi from "@/interfaces/api/IMetaUi";

/**
 * \app\models\user — the framework auth user plus the code-enforcement fields.
 *
 * `name` is derived server-side from `lastName, firstName` on save, so the app
 * edits the name parts and shows `name` read-only. `municipalityIds` records
 * the towns a user belongs to for display; the authoritative officer/clerk
 * assignment lives on municipality.officerUserIds / clerkUserIds.
 */
export default interface IUser {
  _id: string
  name: string
  username: string
  oauthId: string
  oauthProvider: string
  email: string
  password: string
  roles: string[]
  active: boolean
  firstName: string
  lastName: string
  jobTitle: string
  workPhone: string
  municipalityIds: string[]
  _meta: {
    fields: {
      _id: IMetaField
      name: IMetaField
      username: IMetaField
      oauthId: IMetaField
      oauthProvider: IMetaField
      email: IMetaField
      password: IMetaField
      roles: IMetaField
      active: IMetaField
      firstName: IMetaField
      lastName: IMetaField
      jobTitle: IMetaField
      workPhone: IMetaField
      municipalityIds: IMetaField
    }
    db?: IMetaDb | null
  },
  ui: IMetaUi,
  db: IMetaDb | undefined | null
}
