<template>
  <q-item clickable :to="`/work/${metadata.id}`" style="padding: 5px;">
    <q-item-section avatar style="padding: 0px 5px 0px 0px;">
      <router-link :to="`/work/${metadata.id}`">
        <q-img transition="fade" :src="samCoverUrl" style="height: 60px; width: 60px;" />
      </router-link>
    </q-item-section>

    <q-item-section>
      <q-item-label lines="2" class="text">
        <router-link :to="`/work/${metadata.id}`" class="text-secondary">
          {{ metadata.title }}
        </router-link>
        <q-icon v-if="metadata.remote" name="cloud" color="blue-5" size="1em" class="q-ml-xs">
          <q-tooltip>远程媒体库（OpenList）中的作品：服务器只读，播放/下载走网盘直链</q-tooltip>
        </q-icon>
      </q-item-label>

      <q-item-label>
        <div class="row q-gutter-x-sm q-gutter-y-xs">
          <router-link :to="`/works?circleId=${metadata.circle.id}`" class="col-auto text-grey">
            {{ metadata.circle.name }}
          </router-link>

          <span class="col-auto">/</span>

          <router-link
            v-for="(va, index) in metadata.vas"
            :to="`/works?vaId=${va.id}`"
            :key=index
            class="col-auto text-primary"
          >
            {{ va.name }}
          </router-link>
        </div>
      </q-item-label>

      <q-item-label v-if="showLabel && $q.screen.width> 700">
        <div class="row q-gutter-x-sm q-gutter-y-xs">
          <router-link
            v-for="(tag, index) in metadata.tags"
            :to="`/works?tagId=${tag.id}`"
            :key=index
            class="col-auto text-grey"
          >
            {{ tag.name }}
          </router-link>
        </div>
      </q-item-label>
    </q-item-section>

    <q-item-section v-if="playlistSupported" side>
      <q-btn flat dense round icon="playlist_add" @click.stop.prevent="openPlaylistDialog">
        <q-tooltip>添加到播放列表</q-tooltip>
      </q-btn>
    </q-item-section>
  </q-item>   
</template>

<script>
import { mapState } from 'vuex'

export default {
  name: 'WorkListItem',

  props: {
    metadata: {
      type: Object,
      required: true
    },
    showLabel: {
      type: Boolean,
      default: true
    },
  },

  computed: {
    ...mapState('Playlist', {
      playlistSupported: state => state.supported === true
    }),

    samCoverUrl () {
      // 从 LocalStorage 中读取 token
      const token = this.$q.localStorage.getItem('jwt-token') || ''
      return this.metadata.id ? `/api/cover/${this.metadata.id}?type=sam&token=${token}` : ""
    },
  },

  methods: {
    openPlaylistDialog () {
      this.$store.commit('Playlist/OPEN_ADD_DIALOG', this.metadata.id)
    }
  }
}
</script>
