import IMetaField from "@/interfaces/api/IMetaField";

/** \app\models\component\geoPoint */
export default interface IGeoPoint {
  lat: number
  lng: number
  _meta: {
    fields: {
      lat: IMetaField
      lng: IMetaField
    }
  }
}
