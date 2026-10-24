<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <q-btn flat round dense icon="arrow_back" @click="$router.push('/favourites/playlist')">
        <q-tooltip>返回播放列表</q-tooltip>
      </q-btn>
      <div class="text-h5 ellipsis q-ml-sm">{{ playlist ? playlist.name : '播放列表' }}</div>
      <q-space />
      <template v-if="playlist">
        <q-btn flat round dense icon="edit" @click="editVisible = true">
          <q-tooltip>编辑名称/描述</q-tooltip>
        </q-btn>
        <q-btn flat round dense icon="delete" color="negative" @click="confirmDelete">
          <q-tooltip>删除播放列表</q-tooltip>
        </q-btn>
      </template>
    </div>

    <q-banner v-if="supported === false" class="bg-orange-1 text-orange-9 rounded-borders">
      当前服务器不支持播放列表。
    </q-banner>

    <div v-else-if="loading" class="column items-center q-pa-xl">
      <q-spinner-dots color="primary" size="40px" />
    </div>

    <div v-else-if="error" class="text-negative q-pa-md">
      {{ error }}
      <q-btn flat dense color="primary" label="重试" @click="load" />
    </div>

    <div v-else-if="playlist" class="row q-col-gutter-lg">
      <div class="col-12 col-md-4 col-lg-3">
        <q-card class="playlist-cover-card">
          <q-img
            v-if="coverUrl"
            :src="coverUrl"
            :ratio="4/3"
            transition="fade"
            @error="onCoverError"
          />
          <div v-else class="playlist-cover-placeholder">
            <q-icon name="playlist_play" size="64px" />
          </div>
          <q-card-actions class="q-px-sm">
            <q-btn flat dense color="primary" label="更换封面" :loading="coverUploading" @click="pickCover" />
            <q-btn
              v-if="playlist.coverType === 'custom'"
              flat
              dense
              color="grey"
              label="恢复默认"
              :disable="coverUploading"
              @click="resetCover"
            />
          </q-card-actions>
          <input
            ref="coverInput"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            style="display: none"
            @change="onCoverSelected"
          />
        </q-card>

        <div class="text-caption text-grey q-mt-sm">
          {{ playlist.workCount }} 个作品
          <span v-if="playlist.updatedAt"> · 更新于 {{ playlist.updatedAt }}</span>
        </div>
        <div v-if="playlist.description" class="text-body2 q-mt-sm text-grey-9" style="white-space: pre-wrap">
          {{ playlist.description }}
        </div>
      </div>

      <div class="col-12 col-md-8 col-lg-9">
        <div class="row items-center q-mb-sm">
          <div class="text-subtitle1">作品</div>
          <q-space />
          <div v-if="savingOrder" class="text-caption text-grey">正在保存排序…</div>
        </div>

        <div v-if="works.length === 0" class="column items-center q-pa-xl text-grey">
          <q-icon name="queue_music" size="56px" />
          <div class="text-subtitle1 q-mt-md">列表还是空的</div>
          <div class="text-caption">去作品页把喜欢的作品加进来</div>
        </div>

        <draggable
          v-else
          v-model="works"
          handle=".drag-handle"
          :animation="160"
          @end="saveOrder"
        >
          <div
            v-for="work in works"
            :key="work.id"
            class="playlist-work-row row items-center q-pa-sm"
            @click="openWork(work)"
          >
            <q-img :src="workCoverUrl(work)" style="width: 56px; height: 56px; flex: 0 0 auto" />
            <div class="col q-mx-sm" style="min-width: 0">
              <div class="text-subtitle1 ellipsis">{{ work.title }}</div>
              <div class="text-caption text-grey ellipsis">
                {{ work.circle ? work.circle.name : '' }}
                <span v-if="work.vas && work.vas.length"> · {{ vaNames(work) }}</span>
              </div>
            </div>
            <q-btn class="drag-handle" flat round dense icon="drag_indicator" @click.stop />
            <q-btn flat round dense icon="remove_circle" color="negative" @click.stop="removeWork(work)">
              <q-tooltip>从列表移除</q-tooltip>
            </q-btn>
          </div>
        </draggable>
      </div>
    </div>

    <PlaylistEditDialog
      :visible.sync="editVisible"
      :playlist="playlist"
      @saved="onSaved"
    />
  </q-page>
</template>

<script>
import draggable from 'vuedraggable'
import PlaylistEditDialog from 'components/PlaylistEditDialog'
import NotifyMixin from '../mixins/Notification.js'
import { mapState } from 'vuex'

const MAX_COVER_BYTES = 5 * 1024 * 1024
const ALLOWED_COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const COVER_RATIO = 4 / 3
const COVER_RATIO_TOLERANCE = 0.02

export default {
  name: 'PlaylistDetail',

  mixins: [NotifyMixin],

  components: {
    draggable,
    PlaylistEditDialog
  },

  data () {
    return {
      playlist: null,
      works: [],
      loading: false,
      error: '',
      editVisible: false,
      coverUploading: false,
      coverFailed: false,
      savingOrder: false
    }
  },

  computed: {
    ...mapState('Playlist', ['supported']),

    playlistId () {
      return Number(this.$route.params.id)
    },

    coverUrl () {
      const p = this.playlist
      if (!p) return ''
      const token = this.$q.localStorage.getItem('jwt-token') || ''
      if (p.coverType === 'custom' && p.coverVersion && !this.coverFailed) {
        return `/api/playlists/${p.id}/cover?token=${encodeURIComponent(token)}&v=${encodeURIComponent(p.coverVersion)}`
      }
      if (p.coverWorkId) {
        return `/api/cover/${p.coverWorkId}?type=main&token=${encodeURIComponent(token)}`
      }
      return ''
    }
  },

  watch: {
    '$route.params.id' () {
      this.load()
    }
  },

  mounted () {
    this.load()
  },

  methods: {
    load () {
      if (this.supported === false) return
      this.loading = true
      this.error = ''
      this.coverFailed = false
      this.$axios.get(`/api/playlists/${this.playlistId}`)
        .then((response) => {
          this.playlist = response.data.playlist
          this.works = response.data.works || []
        })
        .catch((error) => {
          this.playlist = null
          this.works = []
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

    openWork (work) {
      this.$router.push(`/work/${work.id}`)
    },

    vaNames (work) {
      return (work.vas || []).map((va) => va.name).join(' / ')
    },

    workCoverUrl (work) {
      const token = this.$q.localStorage.getItem('jwt-token') || ''
      return work.id ? `/api/cover/${work.id}?type=sam&token=${encodeURIComponent(token)}` : ''
    },

    onCoverError () {
      if (this.playlist && this.playlist.coverType === 'custom') {
        this.coverFailed = true
      }
    },

    pickCover () {
      this.$refs.coverInput.click()
    },

    onCoverSelected (event) {
      const file = event.target.files && event.target.files[0]
      event.target.value = ''
      if (!file) return
      if (!ALLOWED_COVER_TYPES.includes(file.type)) {
        this.showErrNotif('封面只支持 JPEG/PNG/WebP')
        return
      }
      if (file.size > MAX_COVER_BYTES) {
        this.showErrNotif('封面文件不能超过 5MB')
        return
      }

      const objectUrl = URL.createObjectURL(file)
      const image = new Image()
      image.onload = () => {
        URL.revokeObjectURL(objectUrl)
        const ratio = image.width / image.height
        if (Math.abs(ratio - COVER_RATIO) > COVER_RATIO_TOLERANCE) {
          this.showErrNotif('封面比例必须为 4:3')
          return
        }
        this.uploadCover(file)
      }
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl)
        this.showErrNotif('无法读取封面图片')
      }
      image.src = objectUrl
    },

    uploadCover (file) {
      const form = new FormData()
      form.append('file', file)
      this.coverUploading = true
      this.$axios.post(`/api/playlists/${this.playlistId}/cover`, form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
        .then((response) => {
          this.playlist = response.data.playlist
          this.coverFailed = false
          this.showSuccNotif('封面已更新')
        })
        .catch((error) => {
          this.showErrNotif(this.errorMessage(error))
        })
        .finally(() => {
          this.coverUploading = false
        })
    },

    resetCover () {
      this.coverUploading = true
      this.$axios.delete(`/api/playlists/${this.playlistId}/cover`)
        .then((response) => {
          this.playlist = response.data.playlist
          this.coverFailed = false
          this.showSuccNotif('已恢复默认封面')
        })
        .catch((error) => {
          this.showErrNotif(this.errorMessage(error))
        })
        .finally(() => {
          this.coverUploading = false
        })
    },

    onSaved (playlist) {
      this.playlist = playlist
    },

    removeWork (work) {
      this.$axios.delete(`/api/playlists/${this.playlistId}/works/${work.id}`)
        .then(() => {
          this.showSuccNotif('已从列表移除')
          this.load()
        })
        .catch((error) => {
          this.showErrNotif(this.errorMessage(error))
        })
    },

    saveOrder () {
      if (this.savingOrder) return
      this.savingOrder = true
      const workIds = this.works.map((work) => work.id)
      this.$axios.put(`/api/playlists/${this.playlistId}/works/order`, { workIds })
        .then(() => {
          this.showSuccNotif('排序已保存')
        })
        .catch((error) => {
          this.showErrNotif(this.errorMessage(error))
          this.load()
        })
        .finally(() => {
          this.savingOrder = false
        })
    },

    confirmDelete () {
      this.$q.dialog({
        title: '删除播放列表',
        message: `确定删除「${this.playlist.name}」吗？只会删除列表，不会删除作品。`,
        cancel: '取消',
        ok: '删除',
        color: 'negative'
      }).onOk(() => {
        this.$axios.delete(`/api/playlists/${this.playlistId}`)
          .then(() => {
            this.showSuccNotif('删除播放列表成功')
            this.$router.push('/favourites/playlist')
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
.playlist-cover-card {
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.25);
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

.playlist-work-row {
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.playlist-work-row:hover {
  background: rgba(0, 0, 0, 0.04);
}

.drag-handle {
  cursor: move;
}
</style>
