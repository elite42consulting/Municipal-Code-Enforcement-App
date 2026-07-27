class UiStateError {
  error: boolean = false;
  errorCode: string | number = '';
  errorMessage: string = '';

  reset:()=>void = ():void=>{
    this.error = false;
    this.errorCode = '';
    this.errorMessage = '';
  }
}

export default class UiState {
  loading: boolean = false;
  loadDialog: boolean = false;
  loadingError: UiStateError = new UiStateError();

  downloading: boolean = false;
  downloadDialog: boolean = false;
  downloadingError: UiStateError = new UiStateError();

  adding: boolean = false;
  addDialog: boolean = false;
  addingError: UiStateError = new UiStateError();

  saving: boolean = false;
  saveDialog: boolean = false;
  savingError: UiStateError = new UiStateError();

  editing: boolean = false;
  editDialog: boolean = false;
  editingError: UiStateError = new UiStateError();


  removing: boolean = false;
  removeDialog: boolean = false;
  removingError: UiStateError = new UiStateError();

  reset:()=>void = ():void=>{
    this.loading = false;
    this.downloading = false;
    this.adding = false;
    this.saving = false;
    this.editing = false;
    this.removing = false;
    this.loadDialog = false;
    this.downloadDialog = false;
    this.addDialog = false;
    this.saveDialog = false;
    this.editDialog = false;
    this.removeDialog = false;
    this.loadingError.reset();
    this.downloadingError.reset();
    this.addingError.reset();
    this.savingError.reset();
    this.editingError.reset();
    this.removingError.reset();
  }
}
