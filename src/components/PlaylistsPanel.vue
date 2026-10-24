<template>
  <div>
    <div class="row items-center justify-between q-mb-md">
      <div class="text-h6">我的播放列表</div>
      <q-btn
        color="primary"
        icon="add"
        label="新建播放列表"
        no-caps
        @click="openCreate"
      />
    </div>

    <q-banner v-if="supported === false" class="bg-orange-1 text-orange-9 rounded-borders">
      当前服务器不支持播放列表。
    </q-banner>

    <template v-else>
      <q-inner-loading :showing="loading">
        <q-spinner-dots color="primary" size="40px" />
      </q-inner-loading>

      <div v-if="error" class="text-negative q-pa-md">
        {{ error }}
        <q-btn flat dense color="primary" label="重试" @click="load" />
      </div>

      <div v-else-if="!loading && playlists.length === 0" class="column items-center q-pa-xl text-grey">
        <q-icon name="playlist_play" size="64px" />
        <div class="text-subtitle1 q-mt-md">还没有播放列表</div>
        <div class="text-caption q-mb-md">创建一个，把喜欢的作品整理起来</div>
        <q-btn color="primary" label="新建播放列表" no-caps @click="openCreate" />
      </div>

      <div v-else class="row q-col-gutter-md">
        <div
          v-for="playlist in playlists"
          :key="playlist.id"
          class="col-12 col-sm-6 col-md-4 col-lg-3"
        >
          <q-card class="playlist-card cursor-pointer" @click="openPlaylist(playlist)">
            <div class="playlist-cover">
              <q-img
                v-if="coverUrl(playlist)"
                :src="coverUrl(playlist)"
                :ratio="4/3"
                transition="fade"
                @error="onCoverError(playlist)"
              />
              <div v-else class="playlist-cover-placeholder">
                <q-icon name="playlist_play" size="48px" />
              </div>
            </div>

            <q-card-section class="q-py-sm">
              <div class="row items-center no-wrap">
                <div class="col ellipsis text-subtitle1 text-weight-medium">{{ playlist.name }}</div>
                <q-btn
                  flat
                  round
                  dense
                  icon="more_vert"
                  class="q-ml-xs"
                  @click.stop
                >
                  <q-menu>
                    <q-list style="min-width: 120px">
                      <q-item clickable v-close-popup @click="openEdit(playlist)">
                        <q-item-section avatar><q-icon name="edit" /></q-item-section>
                        <q-item-section>编辑</q-item-section>
                      </q-item>
                      <q-item clickable v-close-popup @click="confirmDelete(playlist)">
                        <q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section>
                        <q-item-section class="text-negative">删除</q-item-section>
                      </q-item>
                    </q-list>
                  </q-menu>
                </q-btn>
              </div>
              <div class="text-caption text-grey q-mt-xs">
                {{ playlist.workCount }} 个作品
                <span v-if="playlist.updatedAt"> · {{ playlist.updatedAt }}</span>
              </div>
            </q-card-section>
          </q-card>
        </div>
      </div>
    </template>

    <PlaylistEditDialog
      :visible.sync="editVisible"
      :playlist="editingPlaylist"
      @saved="onSaved"
    />
  </div>
</template>

<script>
import PlaylistEditDialog from 'components/PlaylistEditDialog'
import NotifyMixin from '../mixins/Notification.js'
import { mapState } from 'vuex'

export default {
  name: 'PlaylistsPanel',

  mixins: [NotifyMixin],

  components: {
    PlaylistEditDialog
  },

  data () {
    return {
      playlists: [],
      loading: false,
      error: '',
      editVisible: false,
      editingPlaylist: null,
      failedCustomCovers: {}
    }
  },

  computed: {
    ...mapState('Playlist', ['supported'])
  },

  mounted () {
    if (this.supported !== false) this.load()
  },

  methods: {
    load () {
      this.loading = true
      this.error = ''
      this.$axios.get('/api/playlists')
        .then((response) => {
          this.playlists = response.data.playlists || []
          this.failedCustomCovers = {}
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

    coverUrl (playlist) {
      const token = this.$q.localStorage.getItem('jwt-token') || ''
      if (playlist.coverType === 'custom' && playlist.coverVersion && !this.failedCustomCovers[playlist.id]) {
        return `/api/playlists/${playlist.id}/cover?token=${encodeURIComponent(token)}&v=${encodeURIComponent(playlist.coverVersion)}`
      }
      if (playlist.coverWorkId) {
        return `/api/cover/${playlist.coverWorkId}?type=main&token=${encodeURIComponent(token)}`
      }
      return ''
    },

    onCoverError (playlist) {
      if (playlist.coverType === 'custom' && !this.failedCustomCovers[playlist.id]) {
        this.failedCustomCovers = { ...this.failedCustomCovers, [playlist.id]: true }
      }
    },

    openPlaylist (playlist) {
      this.$router.push(`/playlist/${playlist.id}`)
    },

    openCreate () {
      this.editingPlaylist = null
      this.editVisible = true
    },

    openEdit (playlist) {
      this.editingPlaylist = playlist
      this.editVisible = true
    },

    onSaved (playlist) {
      const index = this.playlists.findIndex((p) => p.id === playlist.id)
      if (index >= 0) {
        this.playlists.splice(index, 1, playlist)
      } else {
        this.playlists.unshift(playlist)
      }
    },

    confirmDelete (playlist) {
      this.$q.dialog({
        title: '删除播放列表',
        message: `确定删除「${playlist.name}」吗？只会删除列表，不会删除作品。`,
        cancel: '取消',
        ok: '删除',
        color: 'negative'
      }).onOk(() => {
        this.$axios.delete(`/api/playlists/${playlist.id}`)
          .then(() => {
            this.playlists = this.playlists.filter((p) => p.id !== playlist.id)
            this.showSuccNotif('删除播放列表成功')
          })
          .catch((error) => {
            this.showErrNotif(this.errorMessage(error))
          })
      })
    }
  }
}
</script>

<style scoped>
.playlist-card {
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.25);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.playlist-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
}

.playlist-cover {
  background: #eeeeee;
}

.playlist-cover-placeholder {
  width: 100%;
  aspect-ratio: 4 / 3;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9e9e9e;
  background: linear-gradient(135deg, #eceff1, #cfd8dc);
}
</style>
