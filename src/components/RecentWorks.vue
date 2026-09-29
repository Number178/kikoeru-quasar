<template>
  <div>
    <div class="row justify-between q-mt-lg q-ml-md">
      <div class="col text-h5 text-weight-regular">最近播放</div>
      <q-btn flat icon="navigate_next" @click="$router.push('/favourites/histroy')"></q-btn>
    </div>
    <q-virtual-scroll
      class="q-px-sm"
      :class="{
        'scroll-style-change': !$q.platform.has.touch,
        'scroll-draggable': !$q.platform.has.touch,
        'scroll-dragging': isDragging,
      }"
      :items="works"
      ref="scroll"
      virtual-scroll-horizontal
      @virtual-scroll="onVirtualScroll"
      @mousedown="onDragStart"
    >
      <template v-slot="{ item }">
        <div
          class="q-pa-sm"
          style="width: 500px; max-width: 80vw;"
          @click.stop.prevent="resumeThisHistroy(item)"
        >
          <CoverSFW
            class="card q-mx-sm shadow-4"
            :workid="item.id"
            :nsfw="false"
            :release="''"
            :lyric_status="item.lyric_status"
          >
            <template slot="cover">
              <div class="playInfo absolute-bottom">
                <div class="ellipsis-2-lines audioText">
                  {{ getWorkHistoryInfo(item) }}
                </div>
                <div class="ellipsis workText" >
                  {{ item.title }}
                </div>
              </div>
            </template>
          </CoverSFW>
        </div>
      </template>
    </q-virtual-scroll>
  </div>
</template>

<script>

import CoverSFW from './CoverSFW.vue';

export default {
  name: 'RecentWorks',

  components: {
    CoverSFW
},

  data () {
    return {
      currentPage: 0,
      pagination: { currentPage:0, pageSize:12, totalCount:0 },
      works: [],
      stopLoad: false,
      isLoading: false,

      // 拖拽横向滚动相关状态（仅鼠标，触摸设备保持原生滚动）
      isDragging: false,
      dragMoved: false,
      dragStartX: 0,
      dragStartScrollLeft: 0,
    }
  },

  methods: {
    async getHistory() {
      if (this.stopLoad || this.isLoading) return;

      this.isLoading = true;

      const params = {
        page: this.pagination.currentPage + 1,
        sort: 'desc',
      };

      // console.warn('load more page on: ', params.page);
      try {
        const response = await this.$axios.get('/api/histroy', { params });
        this.works = this.works.concat(response.data.works);
        this.pagination = response.data.pagination;
        this.$refs.scroll.refresh();
        // console.log("vscroll = ", this.$refs.scroll);
      } catch(err) {
        console.warn('load recent work failed: ', err);
      }
      this.isLoading = false;

      if (this.works.length >= this.pagination.totalCount) {
        this.stopLoad = true;
      }
    },

    async onVirtualScroll(details) {
      // console.log('virtual on virtual scroll: ', details.from, '->', details.to, ' index = ', details.index);
      const alreadyScrolledCount = details.index + 1;
      const loadMoreThres = 3; // 当剩余显示的数量小于这个数字时，加载更多播放历史
      if (loadMoreThres > (this.works.length - alreadyScrolledCount)) {
        this.getHistory();
      }
    },

    getScroller() {
      return this.$refs.scroll ? this.$refs.scroll.$el : null;
    },

    // 按住鼠标左键拖拽列表以横向滚动（触摸设备保持原生滚动，不进入此逻辑）
    onDragStart(e) {
      if (e.button !== 0 || this.$q.platform.has.touch) return;

      const scroller = this.getScroller();
      if (!scroller) return;

      this.isDragging = true;
      this.dragMoved = false;
      this.dragStartX = e.clientX;
      this.dragStartScrollLeft = scroller.scrollLeft;

      // 阻止拖拽时选中文字、触发浏览器原生的图片拖拽
      e.preventDefault();

      window.addEventListener('mousemove', this.onDragMove);
      window.addEventListener('mouseup', this.onDragEnd);
      window.addEventListener('blur', this.onDragEnd);
    },

    onDragMove(e) {
      if (!this.isDragging) return;

      const scroller = this.getScroller();
      if (!scroller) return;

      const deltaX = e.clientX - this.dragStartX;
      // 位移超过阈值才认为是拖拽，避免影响普通点击
      if (!this.dragMoved && Math.abs(deltaX) > 5) {
        this.dragMoved = true;
      }
      if (this.dragMoved) {
        scroller.scrollLeft = this.dragStartScrollLeft - deltaX;
      }
    },

    onDragEnd() {
      if (!this.isDragging) return;

      this.isDragging = false;
      window.removeEventListener('mousemove', this.onDragMove);
      window.removeEventListener('mouseup', this.onDragEnd);
      window.removeEventListener('blur', this.onDragEnd);
    },

    // 返回单个作品播放历史的简单信息
    getWorkHistoryInfo(work) {
      const state = work.state;
      if (!state || !Array.isArray(state.queue) || state.queue.length === 0) {
        return '';
      }
      const lastPlayItem = state.queue[state.index] || state.queue[state.queue.length - 1];
      return lastPlayItem ? lastPlayItem.title : '';
    },

    resumeThisHistroy(work) {
      // 拖拽结束后浏览器会补发一次 click，此处忽略以免误触播放
      if (this.dragMoved) return;

      if (!work.state || !Array.isArray(work.state.queue) || work.state.queue.length === 0) {
        return;
      }
      this.$store.commit('AudioPlayer/SET_QUEUE', {
        workId: work.id,
        queue: work.state.queue,
        index: work.state.index,
        resetPlaying: false,
        resumeHistroySeconds: work.state.seconds,
      })
      console.log(`resume seconds = ${work.state.seconds}`)
    }

  },

  mounted() {
    this.getHistory();
  },

  beforeDestroy() {
    // 组件销毁时移除可能残留的拖拽监听，避免内存泄漏
    window.removeEventListener('mousemove', this.onDragMove);
    window.removeEventListener('mouseup', this.onDragEnd);
    window.removeEventListener('blur', this.onDragEnd);
  },
}
</script>

<style scoped lang="scss">

.card {
  border-radius: 8px;
  overflow: hidden;
}

.playInfo {
  background: linear-gradient(to top, black, rgba(0, 0, 0, 0.5), transparent);
  width: 100%;
  padding: 0.5rem;
}

.audioText {
  font-weight: bold;
  font-size: larger;
}

.workText {
  font-weight: normal;
  font-size: small;
  color: lightgrey;

}

.scroll-style-change {
  scrollbar-color: gray transparent;
}

.scroll-style-change::-webkit-scrollbar {
  background: transparent;
  height: 0.5rem;
}

.scroll-draggable {
  cursor: grab;
  // 横向滚动到两端后不要触发浏览器的前进/后退手势
  overscroll-behavior-x: contain;
}

.scroll-dragging {
  cursor: grabbing;
  // 拖拽过程中禁止选中文字，避免出现蓝色选区
  user-select: none;
}

.scroll-style-change::-webkit-scrollbar-thumb {
  background: gray;
  min-width: 3rem;
  border-radius: 10px;
}

</style>