import IMetaField from "@/interfaces/api/IMetaField";

/** \app\models\component\branding — letterhead used on generated PDF letters. */
export default interface IBranding {
  logoFileId: string | null
  signatureName: string
  signatureTitle: string
  primaryColorHex: string
  phone: string
  email: string
  websiteUrl: string
  _meta: {
    fields: {
      logoFileId: IMetaField
      signatureName: IMetaField
      signatureTitle: IMetaField
      primaryColorHex: IMetaField
      phone: IMetaField
      email: IMetaField
      websiteUrl: IMetaField
    }
  }
}
