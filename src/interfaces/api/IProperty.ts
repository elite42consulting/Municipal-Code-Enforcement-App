import IAddress from "@/interfaces/api/IAddress";
import IGeoPoint from "@/interfaces/api/IGeoPoint";
import IMetaDb from "@/interfaces/api/IMetaDb";
import IMetaField from "@/interfaces/api/IMetaField";
import IMetaUi from "@/interfaces/api/IMetaUi";

/**
 * \app\models\property — the unifying key for every case at one location.
 *
 * `googlePlaceId`, `formattedAddress`, `normalizedAddress`, `geo` and
 * `geocodeStatus` are all produced by the API's propertyResolver/geocoder; the
 * app shows them read-only and never writes them.
 */
export default interface IProperty {
  _id: string
  municipalityId: string
  googlePlaceId: string
  formattedAddress: string
  normalizedAddress: string
  displayAddress: IAddress
  taxAccountId: string
  geo: IGeoPoint | null
  geocodeStatus: string
  parcelNotes: string
  _meta: {
    fields: {
      _id: IMetaField
      municipalityId: IMetaField
      googlePlaceId: IMetaField
      formattedAddress: IMetaField
      normalizedAddress: IMetaField
      displayAddress: IMetaField
      taxAccountId: IMetaField
      geo: IMetaField
      geocodeStatus: IMetaField
      parcelNotes: IMetaField
    }
    db?: IMetaDb | null
  },
  ui: IMetaUi,
  db: IMetaDb | undefined | null
}
