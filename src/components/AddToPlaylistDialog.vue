<template>
  <q-dialog v-model="visible" @hide="reset">
    <q-card style="min-width: 340px; max-width: 520px; width: 100%">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">添加到播放列表</div>
        <q-space />
        <q-btn icon="close" flat round dense @click="visible = false" />
      </q-card-section>

      <q-card-section class="dialog-section">
        <q-inner-loading :showing="loading">
          <q-spinner-dots color="primary" size="40px" />
        </q-inner-loading>

        <div v-if="error" class="text-negative text-body2">{{ error }}</div>

        <q-input
          v-if="playlists.length > 5"
          v-model="filter"
          dense
          outlined
          debounce="200"
          placeholder="搜索播放列表"
        >
          <template v-slot:prepend><q-icon name="search" /></template>
        </q-input>

        <q-list
          v-if="!loading && filteredPlaylists.length > 0"
          bordered
          separator
          class="rounded-borders playlist-pick-list"
        >
          <q-item
            v-for="playlist in filteredPlaylists"
            :key="playlist.id"
            clickable
            @click="toggle(playlist)"
          >
            <q-item-section avatar>
              <q-checkbox
                :value="!!playlist.containsWork"
                :disable="!!busy[playlist.id]"
                @click.stop
                @input="toggle(playlist)"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ playlist.name }}</q-item-label>
              <q-item-label caption>{{ playlist.workCount }} 个作品</q-item-label>
            </q-item-section>
            <q-item-section side v-if="busy[playlist.id]">
              <q-spinner-dots color="primary" size="24px" />
            </q-item-section>
          </q-item>
        </q-list>

        <div v-else-if="!loading && playlists.length === 0" class="text-grey text-center q-py-md">
          还没有播放列表，先创建一个
        </div>

        <q-separator />

        <div v-if="!showCreate">
          <q-btn flat color="primary" icon="add" label="新建播放列表" no-caps @click="showCreate = true" />
        </div>
        <div v-else class="q-gutter-y-sm">
          <q-input
            v-model="newName"
            dense
            outlined
            maxlength="64"
            label="新播放列表名称"
            :error="!!createError"
            :error-message="createError"
            @keyup.enter="createAndAdd"
          />
          <q-input
            v-model="newDescription"
            dense
            outlined
            maxlength="500"
            label="描述（可选）"
          />
          <div class="row justify-end q-gutter-sm">
            <q-btn flat label="取消" color="grey" @click="showCreate = false" />
            <q-btn
              color="primary"
              label="创建并添加"
              no-caps
              :loading="creating"
              :disable="creating || !newName.trim()"
              @click="createAndAdd"
            />
          </div>
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script>
import NotifyMixin from '../mixins/Notification.js'
import { mapState } from 'vuex'

export default {
  name: 'AddToPlaylistDialog',

  mixins: [NotifyMixin],

  data () {
    return {
      playlists: [],
      loading: false,
      error: '',
      filter: '',
      busy: {},
      showCreate: false,
      newName: '',
      newDescription: '',
      creating: false,
      createError: ''
    }
  },

  computed: {
    ...mapState('Playlist', ['dialogWorkId', 'supported']),

    visible: {
      get () {
        return this.dialogWorkId > 0
      },
      set (value) {
        if (!value) this.$store.commit('Playlist/CLOSE_ADD_DIALOG')
      }
    },

    filteredPlaylists () {
      const keyword = this.filter.trim().toLowerCase()
      if (!keyword) return this.playlists
      return this.playlists.filter((p) => p.name.toLowerCase().includes(keyword))
    }
  },

  watch: {
    dialogWorkId (workId) {
      if (workId > 0) this.load(workId)
    }
  },

  methods: {
    load (workId) {
      this.loading = true
      this.error = ''
      this.filter = ''
      this.showCreate = false
      this.newName = ''
      this.newDescription = ''
      this.createError = ''
      this.$axios.get('/api/playlists', { params: { workId } })
        .then((response) => {
          this.playlists = response.data.playlists || []
        })
        .catch((error) => {
          this.error = this.errorMessage(error)
        })
        .finally(() => {
          this.loading = false
        })
    },

    errorMessage (error) {
      if (error.response) {
        return error.response.data.error || `${error.response.status} ${error.response.statusText}`
      }
      return error.message || String(error)
    },

    setBusy (playlistId, value) {
      this.$set(this.busy, playlistId, value)
    },

    toggle (playlist) {
      if (!this.dialogWorkId || this.busy[playlist.id]) return
      this.setBusy(playlist.id, true)

      const workId = this.dialogWorkId
      const request = playlist.containsWork
        ? this.$axios.delete(`/api/playlists/${playlist.id}/works/${workId}`)
        : this.$axios.post(`/api/playlists/${playlist.id}/works`, { workIds: [workId] })

      request
        .then(() => {
          playlist.containsWork = !playlist.containsWork
          playlist.workCount = Math.max(0, Number(playlist.workCount || 0) + (playlist.containsWork ? 1 : -1))
        })
        .catch((error) => {
          this.showErrNotif(this.errorMessage(error))
        })
        .finally(() => {
          this.setBusy(playlist.id, false)
        })
    },

    createAndAdd () {
      const name = this.newName.trim()
      if (!name) {
        this.createError = '播放列表名称不能为空'
        return
      }
      this.createError = ''
      this.creating = true
      this.$axios.post('/api/playlists', { name, description: this.newDescription.trim() })
        .then((response) => {
          const playlist = response.data.playlist
          playlist.containsWork = false
          playlist.workCount = 0
          this.playlists.unshift(playlist)
          this.newName = ''
          this.newDescription = ''
          this.showCreate = false
          return this.$axios.post(`/api/playlists/${playlist.id}/works`, { workIds: [this.dialogWorkId] })
            .then(() => {
              playlist.containsWork = true
              playlist.workCount = 1
            })
            .catch((error) => {
              this.showErrNotif(this.errorMessage(error))
            })
        })
        .catch((error) => {
          this.createError = this.errorMessage(error)
        })
        .finally(() => {
          this.creating = false
        })
    },

    reset () {
      this.playlists = []
      this.loading = false
      this.error = ''
      this.filter = ''
      this.busy = {}
      this.showCreate = false
      this.newName = ''
      this.newDescription = ''
      this.createError = ''
    }
  }
}
</script>

<style scoped>
.dialog-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.playlist-pick-list {
  max-height: 300px;
  overflow-y: auto;
}
</style>
