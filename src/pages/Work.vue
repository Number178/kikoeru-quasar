<template>
  <div>
    <WorkDetails :metadata="metadata" @reset="requestData()" @resumeHistroy="resumeMetadataPlayHistroy" @translateCwd="translateCwd" />
    <!-- <WorkQueue :queue="tracks" :editable="false" /> -->
    <RelatedWorks :metadata="metadata" />
    <WorkTree
      ref="workTree"
      :tree="tree"
      :metadata="metadata"
      :editable="false"
      :importantTreePathArr="importantTreePathArr"
      :writable="treeWritable"
      :file-ops-supported="fileOpsSupported"
      @refresh="requestTracks"
    />
  </div>
</template>

<script>
import WorkDetails from 'components/WorkDetails'
// import WorkQueue from 'components/WorkQueue'
import WorkTree from 'components/WorkTree'
import NotifyMixin from '../mixins/Notification.js'
import { mapState } from 'vuex'
import RelatedWorks from 'src/components/RelatedWorks.vue'
import { getImportantPathArr } from 'src/utils.js'

export default {
  name: 'Work',

  mixins: [NotifyMixin],

  components: {
    WorkDetails,
    // WorkQueue,
    WorkTree,
    RelatedWorks,
  },

  data () {
    return {
      workid: this.$route.params.id,
      metadata: {
        id: parseInt(this.$route.params.id),
        circle: {}
      },
      tree: [],
      importantTreePathArr: [],
      treeWritable: false,
      fileOpsSupported: false,
    }
  },

  computed: {
    ...mapState('AudioPlayer', [
      'playing',
      'playWorkId'
    ]),
  },

  watch: {
    $route (to) {
      this.workid = to.params.id;
      this.metadata.state = null;
      this.requestData();
    },
    
    metadata() {
    }
  },

  created () {
    this.requestData()
  },

  methods: {
    async requestMetaData() {
      try {
        const response = await this.$axios.get(`/api/work/${this.workid}`);
        this.metadata = response.data
        // 如果有播放状态记录
        // 同时当前尚未播放，则设置历史播放进度
        if (this.metadata.state && this.playWorkId == 0) {
          this.resumeMetadataPlayHistroy()
        }
      } catch (error ) {
        if (error.response) {
          // 请求已发出，但服务器响应的状态码不在 2xx 范围内
          this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
        } else {
          this.showErrNotif(error.message || error)
        }
      }
    },

    async requestTracks() {
      let reportError = null;
      try {
        // 新接口返回真实磁盘树（含空文件夹/未入库文件），并带 writable 标记
        const response = await this.$axios.get(`/api/files/${this.workid}/tree`);
        this.tree = response.data.tree || [];
        this.treeWritable = response.data.writable !== false;
        this.fileOpsSupported = true;
        this.importantTreePathArr = getImportantPathArr(this.tree);
        return;
      } catch (error) {
        const status = error.response && error.response.status;
        // 老服务器没有 /api/files/:id/tree：回退到原 /api/tracks/:id，只读展示
        if (status === 404 || status === 501) {
          try {
            const fallback = await this.$axios.get(`/api/tracks/${this.workid}`);
            this.tree = fallback.data;
            this.treeWritable = true;
            this.fileOpsSupported = false;
            this.importantTreePathArr = getImportantPathArr(this.tree);
            return;
          } catch (fallbackError) {
            reportError = fallbackError;
          }
        } else {
          reportError = error;
        }
      }

      if (reportError.response) {
        // 请求已发出，但服务器响应的状态码不在 2xx 范围内
        this.showErrNotif(reportError.response.data.error || `${reportError.response.status} ${reportError.response.statusText}`)
      } else {
        this.showErrNotif(reportError.message || reportError)
      }
    },

    requestData () {
      this.requestMetaData();
      this.requestTracks();
    },

    resumeMetadataPlayHistroy() {
      // 播放状态数据可能缺失或为空（如历史数据损坏被重置），此时无历史可恢复
      if (!this.metadata.state || !Array.isArray(this.metadata.state.queue) || this.metadata.state.queue.length === 0) {
        return;
      }
      this.$store.commit('AudioPlayer/SET_QUEUE', {
        workId: this.metadata.id,
        queue: this.metadata.state.queue,
        index: this.metadata.state.index,
        resetPlaying: false,
        resumeHistroySeconds: this.metadata.state.seconds,
      })
      console.log(`resume seconds = ${this.metadata.state.seconds}`)
    },

    // 翻译当前浏览目录的所有音频文件
    translateCwd() {
      this.$refs.workTree.translateCwd();
    }
  }
}
</script>
