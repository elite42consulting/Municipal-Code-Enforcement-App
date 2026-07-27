export default interface IMetaField {
  label:string
  error:boolean
  errorMessages: string|string[]
  success: boolean
  successMessages: string|string[]
  hints: string|string[]
  state: string
  required: boolean
  visible: boolean
  valueIsVisibilityGroup: boolean
  visibilityGroups: string[]
  validating: boolean
}

/**
 * A neutral field-meta entry for embedded rows the app appends client side
 * (e.g. a new letter template on a municipality). Rows loaded from the API
 * already carry their own `_meta`; this only fills the gap until the parent
 * record is saved and re-read, so inputs can bind `_meta.fields.<field>`
 * uniformly instead of branching on whether the row is new.
 */
export class MetaField implements IMetaField {
  label = ''
  error = false
  errorMessages: string|string[] = []
  success = false
  successMessages: string|string[] = []
  hints: string|string[] = []
  state = ''
  required = false
  visible = true
  valueIsVisibilityGroup = false
  visibilityGroups: string[] = []
  validating = false

  constructor(label: string = '') {
    this.label = label
  }
}
