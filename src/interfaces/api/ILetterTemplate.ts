import IMetaField, {MetaField} from "@/interfaces/api/IMetaField";

/**
 * \app\models\component\letterTemplate — a municipality's editable body for one
 * letter type. `bodyHtml` is sanitized and token-substituted by the API's pdf
 * service before rendering; never render it as HTML in the app.
 */
export default interface ILetterTemplate {
  type: string
  subject: string
  bodyHtml: string
  _meta: {
    fields: {
      type: IMetaField
      subject: IMetaField
      bodyHtml: IMetaField
    }
  }
}

/** A blank template row for the municipality editor to append. */
export class LetterTemplate implements ILetterTemplate {
  type = 'courtesyNotice'
  subject = ''
  bodyHtml = ''
  _meta = {
    fields: {
      type: new MetaField('Letter Type'),
      subject: new MetaField('Subject'),
      bodyHtml: new MetaField('Body Html'),
    }
  }
}
