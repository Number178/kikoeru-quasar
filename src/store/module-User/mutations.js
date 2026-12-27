const mutations = {
  INIT (state, user) {
    state.name = user.name
    state.group = user.group
    if (typeof user.allowFileWrite === 'boolean') {
      state.allowFileWrite = user.allowFileWrite
    }
  },
  
  SET_AUTH (state, flag) {
    state.auth = flag
  },

  SET_ALLOW_FILE_WRITE (state, flag) {
    state.allowFileWrite = Boolean(flag)
  }
}

export default mutations