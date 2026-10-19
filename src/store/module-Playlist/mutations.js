export default {
  SET_SUPPORTED (state, value) {
    state.supported = value
  },

  OPEN_ADD_DIALOG (state, workId) {
    state.dialogWorkId = Number(workId) || 0
  },

  CLOSE_ADD_DIALOG (state) {
    state.dialogWorkId = 0
  }
}
