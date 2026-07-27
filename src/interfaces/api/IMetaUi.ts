export default interface IMetaUi {
  adding: boolean
  addingDialog: boolean
  editing: boolean
  editingDialog: boolean
  error: boolean
  errorCode: string
  errorMessage: string
  loading: boolean
  loadingDialog: boolean
  removing: boolean
  removingDialog: boolean
  saving: boolean
  savingDialog: boolean
  success: boolean
  successMessage: string
}

export class MetaUi implements IMetaUi {
  adding = false
  addingDialog = false
  editing = false
  editingDialog = false
  error = false
  errorCode = ''
  errorMessage = ''
  loading = false
  loadingDialog = false
  removing = false
  removingDialog = false
  saving = false
  savingDialog = false
  success = false
  successMessage = ''
}
