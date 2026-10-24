<template>
  <q-dialog v-model="visible" :persistent="saving" @hide="reset">
    <q-card style="min-width: 340px; max-width: 520px; width: 100%">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">添加到播放列表</div>
        <q-space />
        <q-btn icon="close" flat round dense :disable="saving" @click="visible = false" />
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
          :disable="saving"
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
            :disable="saving"
            @click="toggleSelection(playlist)"
          >
            <q-item-section avatar>
              <q-checkbox
                :value="!!playlist.containsWork"
                :disable="saving"
                @click.stop
                @input="value => setSelected(playlist, value)"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ playlist.name }}</q-item-label>
              <q-item-label caption>{{ playlist.workCount }} 个作品</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>

        <div v-else-if="!loading && playlists.length === 0" class="text-grey text-center q-py-md">
          还没有播放列表，先创建一个
        </div>

        <q-separator />

        <div v-if="!showCreate">
          <q-btn flat color="primary" icon="add" label="新建播放列表" no-caps :disable="saving" @click="showCreate = true" />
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
            :disable="saving"
            @keyup.enter="createPlaylist"
          />
          <q-input
            v-model="newDescription"
            dense
            outlined
            maxlength="500"
            label="描述（可选）"
            :disable="saving"
          />
          <div class="row justify-end q-gutter-sm">
            <q-btn flat label="取消" color="grey" :disable="saving" @click="showCreate = false" />
            <q-btn
              color="primary"
              label="创建并选中"
              no-caps
              :loading="creating"
              :disable="saving || creating || !newName.trim()"
              @click="createPlaylist"
            />
          </div>
        </div>
      </q-card-section>

      <q-card-actions align="right" class="q-px-md q-pb-md">
        <q-btn flat label="取消" color="grey" :disable="saving" @click="visible = false" />
        <q-btn
          color="primary"
          :label="confirmLabel"
          no-caps
          :loading="saving"
          :disable="saving || !hasChanges"
          @click="confirm"
        />
      </q-card-actions>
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
      initialState: {},
      loading: false,
      error: '',
      filter: '',
      showCreate: false,
      newName: '',
      newDescription: '',
      creating: false,
      saving: false,
      createError: ''
    }
  },

  computed: {
    ...mapState('Playlist', ['dialogWorkId']),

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
    },

    pendingAdditions () {
      return this.playlists.filter((p) => !!p.containsWork && !this.initialState[p.id])
    },

    pendingRemovals () {
      return this.playlists.filter((p) => !p.containsWork && !!this.initialState[p.id])
    },

    hasChanges () {
      return this.pendingAdditions.length > 0 || this.pendingRemovals.length > 0
    },

    confirmLabel () {
      return this.pendingRemovals.length > 0 ? '确认修改' : '确认添加'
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
      this.saving = false
      this.$axios.get('/api/playlists', { params: { workId } })
        .then((response) => {
          this.playlists = response.data.playlists || []
          const initial = {}
          this.playlists.forEach((playlist) => {
            initial[playlist.id] = !!playlist.containsWork
          })
          this.initialState = initial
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

    setSelected (playlist, value) {
      if (this.saving) return
      this.$set(playlist, 'containsWork', !!value)
    },

    toggleSelection (playlist) {
      this.setSelected(playlist, !playlist.containsWork)
    },

    createPlaylist () {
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
          playlist.containsWork = true
          playlist.workCount = 0
          this.playlists.unshift(playlist)
          this.$set(this.initialState, playlist.id, false)
          this.newName = ''
          this.newDescription = ''
          this.showCreate = false
        })
        .catch((error) => {
          this.createError = this.errorMessage(error)
        })
        .finally(() => {
          this.creating = false
        })
    },

    confirm () {
      if (this.saving || !this.hasChanges) return
      const workId = this.dialogWorkId
      const additions = this.pendingAdditions
      const removals = this.pendingRemovals
      const requests = [
        ...additions.map((playlist) => this.$axios.post(`/api/playlists/${playlist.id}/works`, { workIds: [workId] })),
        ...removals.map((playlist) => this.$axios.delete(`/api/playlists/${playlist.id}/works/${workId}`))
      ]

      this.saving = true
      this.error = ''
      Promise.all(requests)
        .then(() => {
          this.visible = false
          this.showSuccNotif(additions.length > 0 && removals.length === 0 ? '已添加到播放列表' : '播放列表已更新')
        })
        .catch((error) => {
          this.error = this.errorMessage(error)
        })
        .finally(() => {
          this.saving = false
        })
    },

    reset () {
      this.playlists = []
      this.initialState = {}
      this.loading = false
      this.error = ''
      this.filter = ''
      this.showCreate = false
      this.newName = ''
      this.newDescription = ''
      this.creating = false
      this.saving = false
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
