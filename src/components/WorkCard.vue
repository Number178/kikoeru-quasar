<template>
  <q-card class="card hover-show">
    <router-link :to="`/work/${metadata.id}`">
      <CoverSFW :workid="metadata.id" :nsfw="false" :release="metadata.release" :lyric_status="metadata.lyric_status" :tags="metadata.tags" />
    </router-link>

    <q-separator />

    <div v-if="!thumbnailMode">
      <!-- 标题 -->
      <div class="q-mx-sm text-h6 text-weight-regular ellipsis-2-lines">
        <router-link :to="`/work/${metadata.id}`" class="text-primary">
          {{ metadata.title }}
        </router-link>
      </div>

      <!-- 社团 -->
      <div class="q-ml-sm q-mt-sm q-mb-xs text-subtitle1 text-weight-regular ellipsis">
        <router-link :to="`/works?circleId=${metadata.circle.id}`" class="text-grey">
          {{ metadata.circle.name }}
        </router-link>
      </div>

      <!-- 评价&评论 -->
      <div v-show="metadata.title" class="row items-center">
        <!-- 评价 -->
        <div class="col-auto q-ml-sm">
          <q-rating
            v-model="rating"
            size="sm"
            :color="userMarked ? 'blue' : 'amber'"
            icon="star_border"
            icon-selected="star"
            icon-half="star_half"
          />

          <!-- 评价分布明细 -->
          <q-tooltip content-class="text-subtitle1" v-if=metadata.rate_count_detail>
            <div>平均: {{ metadata.rate_average_2dp }}</div>
            <div v-for="(rate, index) in sortedRatings" :key=index class="row items-center">
              <div class="col">{{ rate.review_point }}星</div>

              <!-- 评价占比 -->
              <q-linear-progress
                :value="rate.ratio/100"
                color="amber"
                track-color="white"
                style="height: 15px; width: 100px"
                class="col-auto"
              />

              <div class="col q-mx-sm">({{ rate.count }})</div>
            </div>
          </q-tooltip>
        </div>

        <div class="col-auto">
          <span class="text-weight-medium text-body1 text-red">{{ metadata.rate_average_2dp }}</span>
          <span class="text-grey"> ({{ metadata.rate_count }})</span>
        </div>

        <!-- 评论数量 -->
        <div class="col-auto q-px-sm">
          <q-icon name="chat" size="xs" />
          <span class="text-grey"> ({{ metadata.review_count }})</span>
        </div>

        <!-- DLsite链接 -->
        <div class="col-auto">
          <q-icon name="launch" size="xs" />
          <a class="text-blue" :href="`https://www.dlsite.com/home/work/=/product_id/${dlsiteCode}.html`" rel="noreferrer noopener" target="_blank">DLsite</a>
        </div>

        <!-- 添加到播放列表（放在 DLsite 右侧，不打断卡片跳转） -->
        <div v-if="playlistSupported" class="col-auto q-ml-auto q-mr-sm">
          <q-btn
            outline
            dense
            size="sm"
            color="primary"
            icon="playlist_add"
            class="playlist-add-btn"
            @click.stop.prevent="openPlaylistDialog"
          >
            <q-tooltip>添加到播放列表</q-tooltip>
          </q-btn>
        </div>
      </div>

      <!-- 价格&售出数&nsfw&多语种&时长 -->
      <div v-show="metadata.title" class="row items-center">
        <span class="q-ml-sm text-weight-medium text-h6 text-red">
          {{ metadata.price }}¥
        </span>
        <q-chip size="sm" icon="sell">{{ metadata.dl_count }}</q-chip>
        <q-chip v-if="!metadata.nsfw" class="q-mx-sm" dense style="background: #e6f7d6; color: #56842a">全年龄</q-chip>
        <!-- 远程媒体库作品标记 -->
        <q-chip v-if="metadata.remote" class="q-mx-sm" dense icon="cloud" color="blue-5" text-color="white">
          远程库
          <q-tooltip>远程媒体库（OpenList）中的作品：服务器只读，播放/下载走网盘直链</q-tooltip>
        </q-chip>
        <q-chip v-if="metadata.relatedWorks.length > 1" size="sm" icon="translate">多语种</q-chip>
        <q-chip v-if="totalDuration" size="sm" icon="schedule">{{shortHumanReadableSeconds(totalDuration)}}</q-chip>
      </div>

      <!-- 声优 -->
      <div
        class="q-mx-xs q-my-sm"
        :class="{ 'horize-scroll-va-list': $q.platform.has.touch }"
      >
        <router-link
          v-for="(va, index) in metadata.vas"
          :to="`/works?vaId=${va.id}`"
          :key=index
        >
          <q-chip square size="md" class="shadow-2" color="teal" text-color="white">
            {{ va.name }}
          </q-chip>
        </router-link>
      </div>
    </div>
  </q-card>
</template>

<script>
import CoverSFW from 'components/CoverSFW'
import NotifyMixin from '../mixins/Notification.js'
import { mapState } from 'vuex'
import { idNumberToCode, shortHumanReadableSeconds } from 'src/utils.js'

export default {
  name: 'WorkCard',

  mixins: [NotifyMixin],

  components: {
    CoverSFW
  },

  props: {
    metadata: {
      type: Object,
      required: true
    },
    thumbnailMode: {
      type: Boolean,
      default: false
    }
  },

  data () {
    return {
      rating: 0,
      userMarked: false,
    }
  },

  computed: {
    ...mapState('Playlist', {
      playlistSupported: state => state.supported === true
    }),

    sortedRatings: function() {
      function compare(a, b) {
        return (a.review_point > b.review_point) ? -1 : 1;
      }

      return this.metadata.rate_count_detail.slice().sort(compare);
    },
    dlsiteCode() {
      return idNumberToCode(this.metadata.id);
    },
    totalDuration() {
      if (this.metadata.memo && this.metadata.memo.totalDuration) {
        return this.metadata.memo.totalDuration;
      }
      return null;
    }
  },

  // TODO: Refactor with Vuex?
  mounted() {
    if (this.metadata.userRating) {
      this.userMarked = true;
      this.rating = this.metadata.userRating;
    } else {
      this.userMarked = false;
      this.rating = this.metadata.rate_average_2dp || 0;
    }
  },

  watch: {
    rating (newRating, oldRating) {
      if (oldRating) {
        const submitPayload = {
          'user_name': this.$store.state.User.name, // 用户名不会被后端使用
          'work_id': this.metadata.id,
          'rating': newRating
        };
        this.userMarked = true;
        this.submitRating(submitPayload);
      }
    }
  },

  methods: {
    shortHumanReadableSeconds,

    openPlaylistDialog () {
      this.$store.commit('Playlist/OPEN_ADD_DIALOG', this.metadata.id)
    },
    submitRating (payload) {
      this.$axios.put('/api/review', payload)
        .then((response) => {
          this.showSuccNotif(response.data.message)
        })
        .catch((error) => {
          if (error.response) {
            // 请求已发出，但服务器响应的状态码不在 2xx 范围内
            this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
          } else {
            this.showErrNotif(error.message || error)
          }
        })
    },
  }
}
</script>


<style scoped>
.playlist-add-btn {
  border-radius: 6px;
  min-width: 32px;
}

.card {
  overflow: hidden;
  border-radius: 8px;
  box-shadow: 0 0px 8px rgba(0, 0, 0, 0.4);
}

.horize-scroll-va-list {
  display: flex;
  overflow-y: scroll;
}

.hover-show {
  --hover-work-card: 0; /* 桌面平台上，鼠标的hover状态 */
  --active-work-card: 0; /* 桌面平台上，组建被选中状态 */
}

.hover-show:hover {
  --hover-work-card: 1;
}

.hover-show:active {
  --active-work-card: 1;
}

</style>