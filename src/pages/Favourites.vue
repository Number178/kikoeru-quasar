<template>
  <q-page padding>
    <div class="fit row wrap justify-between items-start q-px-sm">
      <div class="col-lg-3 col-sm-12 col-xs-12">
          <q-btn-toggle
            v-model="mode"
            @input="changeMode"
            spread
            no-caps
            rounded
            toggle-color="primary"
            class="text-bold outline-style"
            :options="modeOptions"
          />
      </div>

      <!-- 排序选项 -->
      <div v-if="mode !== 'histroy' && mode !== 'playlist'" class="col-auto row q-pt-md">
        <q-select dense rounded outlined v-model="sortBy" :options="sortOptions"/>
        <q-btn
          :disable="sortButtonDisabled"
          dense
          round
          outline
          padding="sm"
          class="q-ml-sm"
          :icon="direction? 'arrow_downward' : 'arrow_upward'"
          @click="switchSortMode" 
        />
      </div>
    </div>

    <!-- 进度选项，仅在我的进度tab选项中显示-->
    <div
      v-if="mode === 'progress'"
      class="q-px-sm q-pt-md"
    >
      <q-btn-toggle
        v-model="progressFilter"
        @input="changeProgressFilter"
        toggle-color="primary"
        rounded
        class="outline-style"
        :options="[
          {label: '想听', value: 'marked'},
          {label: '在听', value: 'listening'},
          {label: '听过', value: 'listened'},
          {label: '重听', value: 'replay'},
          {label: '搁置', value: 'postponed'}
        ]"
      />
    </div>

    <!-- 作品列表 -->
    <div>
      <div class="q-px-sm q-pt-md">
        <q-infinite-scroll @load="onLoad" :offset="500" :disable="stopLoad" ref="scroll" v-if="mode !== 'playlist'">
          <div class="row justify-center text-grey" v-if="works.length === 0">在作品界面上点击星标、标记进度，标记的音声就会出现在这里啦</div>
          <q-list bordered separator class="shadow-2" v-if="works.length">
             <FavListItem v-for="work in works" :key="work.id" :workid="work.id" :metadata="work" @reset="reset()" :mode="mode"></FavListItem> 
          </q-list>
          <template v-slot:loading>
            <div class="row justify-center q-my-md">
              <q-spinner-dots color="primary" size="40px" />
            </div>
          </template>
        </q-infinite-scroll>

        <PlaylistsPanel v-else />
      </div>
    </div>
  </q-page>
</template>

<script>
import FavListItem from 'components/FavListItem'
import PlaylistsPanel from 'components/PlaylistsPanel'
import NotifyMixin from '../mixins/Notification.js'
import { mapState } from 'vuex'

export default {
  name: 'Favourites',

  mixins: [NotifyMixin],

  components: {
    FavListItem,
    PlaylistsPanel
  },

  props: {
    route: {
      type: String,
      default: 'review'
    },
    progress: {
      type: String,
      default: 'marked'
    }
  },

  computed: {
    ...mapState('Playlist', ['supported']),

    modeOptions () {
      const options = [
        {label: '播放历史', value: 'histroy'},
        {label: '我的评价', value: 'review'},
        {label: '我的进度', value: 'progress'},
        {label: '播放列表', value: 'playlist'},
      ]
      if (this.supported === false) {
        return options.filter((option) => option.value !== 'playlist')
      }
      return options
    },

    direction () {
      return this.sortMode === 'desc'
    },

    sortButtonDisabled () {
      return this.sortBy.order === 'allage' || this.sortBy.order === 'nsfw'
    }
  },

  data() {
    return {
      mode: 'histroy',
      progressFilter: 'marked',
      works: [],
      stopLoad: false,
      pagination: { currentPage:0, pageSize:12, totalCount:0 },
      sortMode: 'desc',
      sortBy: {
          label: '标记时间',
          order: 'updated_at'
        },
      sortOptions: [
        {
          label: '标记时间',
          order: 'updated_at'
        },
        {
          label: '评价',
          order: 'userRating'
        },
        {
          label: '发布时间',
          order: 'release'
        },
        {
          label: '评论数量',
          order: 'review_count'
        },
        {
          label: '售出数量',
          order: 'dl_count'
        },
        {
          label: '全年龄新作',
          order: 'allage'
        },
        {
          label: '18禁新作',
          order: 'nsfw'
        }
      ]
    }
  },

  created() {
    this.mode = this.route === 'folder' ? 'playlist' : this.route;
    this.progressFilter = this.progress;
  },

  mounted() {
    if (localStorage.sortByFavourites) {
      try {
        this.sortBy = JSON.parse(localStorage.sortByFavourites);
      } catch {
        localStorage.removeItem('sortByFavourites');
      }
    }
  },

  watch: {
    sortBy(newSortOptionSetting) {
      localStorage.sortByFavourites = JSON.stringify(newSortOptionSetting);
      this.reset();
    },

    sortMode() {
      this.reset();
    },

    // Browser back and forth
    route() {
      this.mode = this.route === 'folder' ? 'playlist' : this.route;
      this.reset();
    },
    progress() {
      this.progressFilter = this.progress;
      this.reset();
    }
  },

  methods: {
    // Split two-way binding
    changeMode(newMode) {
      if (newMode === 'playlist') {
        this.$router.push('/favourites/playlist');
      } else {
        this.$router.push(`/favourites/${newMode}`);
      }
      this.reset();
    },

    // Split two-way binding
    changeProgressFilter(newFilter) {
      this.$router.push(`/favourites/progress/${newFilter}`);
      this.reset();
    },

    switchSortMode() {
      if(this.sortMode ==='desc') {
        this.sortMode = 'asc'
      } else {
        this.sortMode = 'desc'
      }
    },

    onLoad (index, done) {
      this.requestWorksQueue()
        .then(() => done())
    },

    reset () {
      if (this.mode === 'playlist') {
        this.stopLoad = true
        this.works = []
        return
      }
      // Freeze the scroller first
      this.stopLoad = true
      this.pagination = { currentPage:0, pageSize:12, totalCount:0 }
      // Manually fetch first page content before enable scroller
      // Note: the internal API of the infinite scroller does not work well
      this.requestWorksQueue()
        .then(() => {
          this.stopLoad = false
        })
    },

    requestWorksQueue () {
      if (this.mode === 'playlist') return Promise.resolve()
      const params = {
        order: this.sortBy.order,
        sort: this.sortMode,
        page: this.pagination.currentPage + 1 || 1
      }

      if (this.sortBy.order === 'allage') {
        params.order = 'nsfw'
        params.sort = 'asc'
      }

      if (this.sortBy.order === 'nsfw') {
        params.order = 'nsfw'
        params.sort = 'desc'
      }

      if (this.mode === 'progress') {
        params.filter = this.progressFilter;
      }

      const requestUrl = this.mode == 'histroy' ? "/api/histroy" : 'api/review'
      return this.$axios.get(requestUrl, { params })
        .then((response) => {                  
          const works = response.data.works
          this.works = (params.page === 1) ? works.concat() : this.works.concat(works)
          this.pagination = response.data.pagination

          if (this.works.length >= this.pagination.totalCount) {
            this.stopLoad = true
          }
        })
        .catch((error) => {
          if (error.response) {
            // 请求已发出，但服务器响应的状态码不在 2xx 范围内
            if (error.response.status !== 401) {
              this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
            }
          } else {
            this.showErrNotif(error.message || error)
          }
          this.stopLoad = true
        })
    },
  }
}
</script>

<style scoped>
.outline-style {
  border: 1px solid var(--q-color-primary);
}
</style>
