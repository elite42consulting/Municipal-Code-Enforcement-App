import IAddress from "@/interfaces/api/IAddress";
import IBranding from "@/interfaces/api/IBranding";
import ILetterTemplate from "@/interfaces/api/ILetterTemplate";
import IMetaDb from "@/interfaces/api/IMetaDb";
import IMetaField from "@/interfaces/api/IMetaField";
import IMetaUi from "@/interfaces/api/IMetaUi";

/** \app\models\municipality — the top-level tenant (town). */
export default interface IMunicipality {
  _id: string
  name: string
  code: string
  active: boolean
  mailingAddress: IAddress
  branding: IBranding
  letterTemplates: ILetterTemplate[]
  officerUserIds: string[]
  clerkUserIds: string[]
  defaultCurePeriodDays: number
  fineDefaultAmount: number
  _meta: {
    fields: {
      _id: IMetaField
      name: IMetaField
      code: IMetaField
      active: IMetaField
      mailingAddress: IMetaField
      branding: IMetaField
      letterTemplates: IMetaField
      officerUserIds: IMetaField
      clerkUserIds: IMetaField
      defaultCurePeriodDays: IMetaField
      fineDefaultAmount: IMetaField
    }
    db?: IMetaDb | null
  },
  ui: IMetaUi,
  db: IMetaDb | undefined | null
}
