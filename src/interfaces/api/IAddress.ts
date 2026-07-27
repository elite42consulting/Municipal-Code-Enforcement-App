import IMetaField from "@/interfaces/api/IMetaField";

/** \app\models\component\address */
export default interface IAddress {
  line1: string
  line2: string
  city: string
  state: string
  zip: string
  _meta: {
    fields: {
      line1: IMetaField
      line2: IMetaField
      city: IMetaField
      state: IMetaField
      zip: IMetaField
    }
  }
}

/** Single-line rendering for list views and table cells. */
export const addressOneLine = (address: IAddress | null | undefined): string => {
  if (!address) {
    return ''
  }
  const parts: string[] = []
  const street = [address.line1, address.line2].filter(Boolean).join(' ').trim()
  if (street !== '') {
    parts.push(street)
  }
  const cityState = [address.city, address.state].filter(Boolean).join(', ')
  const cityStateZip = [cityState, address.zip].filter(Boolean).join(' ').trim()
  if (cityStateZip !== '') {
    parts.push(cityStateZip)
  }
  return parts.join(', ')
}
