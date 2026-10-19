import Vue from 'vue'
import Vuex from 'vuex'

import AudioPlayer from './module-AudioPlayer'
import User from './module-User'
import Playlist from './module-Playlist'

Vue.use(Vuex)

/*
 * If not building with SSR mode, you can
 * directly export the Store instantiation;
 *
 * The function below can be async too; either use
 * async/await or return a Promise which resolves
 * with the Store instance.
 */

export default function (/* { ssrContext } */) {
  const Store = new Vuex.Store({
    modules: {
      AudioPlayer,
      User,
      Playlist
    },

    // enable strict mode (adds overhead!)
    // for dev mode only
    // eslint-disable-next-line
    strict: process.env.DEV
  })

  // eslint-disable-next-line
  if (process.env.DEV && module.hot) {
    // eslint-disable-next-line
    module.hot.accept(['./module-AudioPlayer'], () => {
      // eslint-disable-next-line
      const newAudioPlayer = require('./module-AudioPlayer').default
      Store.hotUpdate({ modules: { AudioPlayer: newAudioPlayer } })
    })

    // eslint-disable-next-line
    module.hot.accept(['./module-User'], () => {
      // eslint-disable-next-line
      const newUser = require('./module-User').default
      Store.hotUpdate({ modules: { User: newUser } })
    })

    // eslint-disable-next-line
    module.hot.accept(['./module-Playlist'], () => {
      // eslint-disable-next-line
      const newPlaylist = require('./module-Playlist').default
      Store.hotUpdate({ modules: { Playlist: newPlaylist } })
    })
  }

  return Store
}
