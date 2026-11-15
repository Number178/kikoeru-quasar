<template>
  <div class="row">
      <CoverSFW 
        class="col q-ma-sm row justify-start shadow-4"
        :workid="metadata.id" 
        :nsfw="false" 
        :release="metadata.release" 
        :lyric_status="metadata.lyric_status"
        style="border-radius: 8px; overflow: hidden;"
      />

    <div class="col-md-6 col-12 q-pa-sm">
      <div class="q-px-sm q-py-none">
        <!-- 标题 -->
        <div class="text-h6 text-weight-regular text-secondary">
          {{metadata.title}}
        </div>

        <!-- 社团名 -->
        <div class="text-subtitle1 text-weight-regular">
          <router-link :to="`/works?circleId=${metadata.circle.id}`" class="text-grey">
            {{metadata.circle.name}}
          </router-link>
        </div>

        <!-- 评价&评论 -->
        <div class="row items-center q-gutter-xs">
          <!-- 评价 -->
          <div class="col-auto">
            <q-rating
              v-model="rating"
              @input="setRating"
              name="rating"
              size="sm"
              :color="userMarked ? 'blue' : 'amber'"
              icon="star_border"
              icon-selected="star"
              icon-half="star_half"
            />

            <!-- 评价分布明细 -->
            <q-tooltip v-if=metadata.rate_count_detail content-class="text-subtitle1">
              <div>平均: {{metadata.rate_average_2dp}}</div>
              <div v-for="(rate, index) in sortedRatings" :key=index class="row items-center">
                <div class="col"> {{rate.review_point}}星 </div>

                <!-- 评价占比 -->
                <q-linear-progress
                  :value="rate.ratio/100"
                  color="amber"
                  track-color="white"
                  style="height: 15px; width: 100px"
                  class="col-auto"
                />

                <div class="col q-mx-sm"> ({{rate.count}}) </div>
              </div>
            </q-tooltip>
          </div>

          <div class="col-auto">
            <span class="text-weight-medium text-body1 text-red">{{metadata.rate_average_2dp}}</span> <span class="text-grey"> ({{metadata.rate_count}})</span>
          </div>

          <!-- 评论数量 -->
          <div class="col-auto q-px-sm">
            <q-icon name="chat" size="xs" /> <span class="text-grey"> ({{metadata.review_count}})</span>
          </div>

          <!-- DLsite链接 -->
          <div class="col-auto">
            <q-icon name="launch" size="xs" /><a class="text-blue" :href="`https://www.dlsite.com/home/work/=/product_id/${dlsiteCode}.html`" rel="noreferrer noopener" target="_blank">DLsite</a>
          </div>
        </div>
      </div>

      <!-- 价格&售出数 -->
      <div class="q-pt-sm q-pb-none">
        <span class="q-mx-sm text-weight-medium text-h6 text-red">{{metadata.price}} 日元</span>
        <q-chip size="md" icon="sell">售出数: {{metadata.dl_count}}</q-chip>
        <q-chip v-if="totalDuration" size="md" icon="schedule">总时长: {{humanReadableSeconds(totalDuration)}}</q-chip>
        <!-- 远程媒体库作品标记 -->
        <q-chip v-if="metadata.remote" size="md" icon="cloud" color="blue-5" text-color="white">
          远程库
          <q-tooltip>远程媒体库（OpenList）中的作品：服务器只读，播放/下载走网盘直链</q-tooltip>
        </q-chip>
      </div>

      <!-- 标签 -->
      <div class="q-px-none q-py-sm" v-if="showTags">
        <router-link
          v-for="(tag, index) in metadata.tags"
          :to="`/works?tagId=${tag.id}`"
          :key=index
        >
          <q-chip size="md" class="shadow-4">
            {{tag.name}}
          </q-chip>
        </router-link>
      </div>

      <!-- 声优 -->
      <div class="q-px-none q-pt-sm q-py-sm">
        <router-link
          v-for="(va, index) in metadata.vas"
          :to="`/works?vaId=${va.id}`"
          :key=index
        >
          <q-chip square size="md" class="shadow-4" color="teal" text-color="white" icon="mic">
            {{va.name}}
          </q-chip>
        </router-link>
      </div>

      <q-btn dense @click="showEditMetaDialog = true" color="cyan q-mt-sm shadow-4 q-mx-xs q-px-sm" label="修改作品信息" />

      <q-btn-dropdown
        dense
        class="q-mt-sm shadow-4 q-mx-xs q-pl-sm"
        color="cyan"
        label="标记进度"
      >
        <q-list>
          <q-item clickable @click="setProgress('marked')" class="q-pa-xs">
            <q-item-section avatar>
              <q-avatar icon="headset" v-show="progress === 'marked'" />
            </q-item-section>
            <q-item-section>
              <q-item-label>想听</q-item-label>
            </q-item-section>
          </q-item>

          <q-item clickable @click="setProgress('listening')" class="q-pa-xs">
            <q-item-section avatar>
              <q-avatar icon="headset" v-show="progress === 'listening'" />
            </q-item-section>
            <q-item-section>
              <q-item-label>在听</q-item-label>
            </q-item-section>
          </q-item>
          <q-item clickable @click="setProgress('listened')" class="q-pa-xs">
            <q-item-section avatar>
              <q-avatar icon="headset" v-show="progress === 'listened'" />
            </q-item-section>
            <q-item-section>
              <q-item-label>听过</q-item-label>
            </q-item-section>
          </q-item>
          <q-item clickable @click="setProgress('replay')" class="q-pa-xs">
            <q-item-section avatar>
              <q-avatar icon="headset" v-show="progress === 'replay'" />
            </q-item-section>
            <q-item-section>
              <q-item-label>重听</q-item-label>
            </q-item-section>
          </q-item>
          <q-item clickable @click="setProgress('postponed')" class="q-pa-xs">
            <q-item-section avatar>
              <q-avatar icon="headset" v-show="progress === 'postponed'" />
            </q-item-section>
            <q-item-section>
              <q-item-label>搁置</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </q-btn-dropdown>

      <q-btn v-if="playlistSupported" dense color="cyan q-mt-sm shadow-4 q-mx-xs q-px-sm" icon="playlist_add" label="添加到播放列表" @click="openPlaylistDialog" />

      <q-btn dense @click="showReviewDialog = true" color="cyan q-mt-sm shadow-4 q-mx-xs q-px-sm" label="写评论" />

      <q-btn v-if="metadata.state && playWorkId !== metadata.id" dense @click="resumeThisHistroy" color="cyan q-mt-sm shadow-4 q-mx-xs q-px-sm" label="播放此作品的历史记录" />
      <q-btn v-if="metadata.state" dense @click="clearThisHistroy" color="cyan q-mt-sm shadow-4 q-mx-xs q-px-sm" label="删除播放记录">
        <q-tooltip>当历史记录中有已被删除的音频文件，可能会无法正确播放文件，可通过此按钮解决</q-tooltip>
      </q-btn>

      <q-btn dense @click="$emit('translateCwd')" color="cyan q-mt-sm shadow-4 q-mx-xs q-px-sm" label="翻译当前目录音频">
        <q-tooltip>不包括递归的子目录音频</q-tooltip>
      </q-btn>

      <q-btn-dropdown dense color="cyan q-mt-sm shadow-4 q-mx-xs q-px-sm" label="更多">
        <q-list>
          <q-item clickable v-close-popup @click="scanWorkFile">
            <q-item-section avatar>
              <q-avatar icon="folder_open" text-color="primary"/>
            </q-item-section>
            <q-item-section>
              <q-item-label>扫描本地文件</q-item-label>
            </q-item-section>
          </q-item>

          <q-item clickable v-close-popup @click="showDataInspector = true">
            <q-item-section avatar>
              <q-avatar icon="fact_check" text-color="primary"/>
            </q-item-section>
            <q-item-section>
              <q-item-label>查看内部数据</q-item-label>
              <q-item-label caption>媒体库/路径 + t_track 明细（时长/LUFS/waveform）</q-item-label>
            </q-item-section>
          </q-item>

          <q-item clickable v-close-popup @click="recoverOriginCover">
            <q-item-section avatar>
              <q-avatar icon="restore" text-color="primary"/>
            </q-item-section>
            <q-item-section>
              <q-item-label>恢复原始作品封面</q-item-label>
            </q-item-section>
          </q-item>

          <q-item clickable v-close-popup @click="fetchCover">
            <q-item-section avatar>
              <q-avatar icon="image" text-color="primary"/>
            </q-item-section>
            <q-item-section>
              <q-item-label>抓取封面</q-item-label>
            </q-item-section>
          </q-item>

          <q-item clickable v-close-popup :disable="isRemoteWork" @click="fixGBKShiftJISEncodingBug(false)">
            <q-item-section avatar>
              <q-avatar icon="warning" text-color="warning"/>
            </q-item-section>
            <q-item-section>
              <q-item-label class="text-warning">修复此作品下的GBK乱码问题</q-item-label>
              <q-item-label caption class="text-blue">
                整部作品强制转换；更推荐在文件列表中右键单个文件/文件夹预览修复
              </q-item-label>
              <q-item-label v-if="isRemoteWork" caption class="text-blue">
                该作品位于只读的远程媒体库，不支持重命名文件
              </q-item-label>
            </q-item-section>
          </q-item>

          <q-item clickable v-close-popup @click="openDeleteDialog">
            <q-item-section avatar>
              <q-avatar icon="delete" text-color="negative"/>
            </q-item-section>
            <q-item-section>
              <q-item-label>删除作品</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </q-btn-dropdown>

      <WriteReview v-if="showReviewDialog" @closed="processReview" :workid="metadata.id" :metadata="metadata"></WriteReview>
      <q-dialog v-model="showEditMetaDialog">
        <EditMeta :workid="metadata.id" :metadata="metadata"></EditMeta>
      </q-dialog>

      <!-- 删除作品对话框 -->
      <q-dialog v-model="showDeleteDialog">
        <q-card style="min-width: 400px; max-width: 500px">
          <q-card-section class="row items-center q-pb-none">
            <div class="text-h6 text-negative">删除作品</div>
            <q-space />
            <q-btn icon="close" flat round dense v-close-popup />
          </q-card-section>

          <q-card-section class="text-subtitle1">
            确认要删除作品 "<strong>{{metadata.title}}</strong>" 吗？此操作不可撤销。
          </q-card-section>

          <q-tabs
            v-model="deleteTab"
            dense
            class="text-grey"
            active-color="negative"
            indicator-color="negative"
            align="justify"
            narrow-indicator
          >
            <q-tab name="keepFiles" label="保留本地文件" />
            <q-tab name="deleteFiles" label="删除本地文件" :disable="isRemoteWork" />
          </q-tabs>

          <q-separator />

          <q-tab-panels v-model="deleteTab" animated>
            <!-- 保留本地文件面板 -->
            <q-tab-panel name="keepFiles">
              <div class="text-body2 q-mb-sm">
                删除数据库记录，但保留本地文件不删除。文件位置信息如下：
              </div>

              <div v-if="fileInfoLoading" class="text-center q-py-md">
                <q-spinner-dots size="30px" color="primary" />
                <div class="text-grey q-mt-sm">正在加载文件信息...</div>
              </div>

              <div v-else-if="fileInfo" class="bg-grey-2 q-pa-sm rounded-borders">
                <div class="row q-mb-xs">
                  <div class="col-3 text-grey">RootFolder:</div>
                  <div class="col-9 text-weight-medium">{{ fileInfo.rootFolder ? fileInfo.rootFolder.name : '未知' }}</div>
                </div>
                <div class="row q-mb-xs">
                  <div class="col-3 text-grey">类型:</div>
                  <div class="col-9">
                    <q-badge v-if="fileInfo.rootFolder && fileInfo.rootFolder.type === 'openlist'" color="blue">远程只读</q-badge>
                    <q-badge v-else color="amber" text-color="black">本地可写</q-badge>
                  </div>
                </div>
                <div v-if="fileInfo.rootFolder && fileInfo.rootFolder.type === 'openlist'" class="row q-mb-xs">
                  <div class="col-3 text-grey">OpenList:</div>
                  <div class="col-9 text-weight-medium" style="word-break: break-all">{{ fileInfo.rootFolder.url ? (fileInfo.rootFolder.url + fileInfo.rootFolder.basePath) : '未知' }}</div>
                </div>
                <div v-else class="row q-mb-xs">
                  <div class="col-3 text-grey">绝对路径:</div>
                  <div class="col-9 text-weight-medium" style="word-break: break-all">{{ fileInfo.rootFolder ? fileInfo.rootFolder.path : '未知' }}</div>
                </div>
                <div class="row q-mb-xs">
                  <div class="col-3 text-grey">相对路径:</div>
                  <div class="col-9 text-weight-medium" style="word-break: break-all">{{ fileInfo.dir }}</div>
                </div>
                <div v-if="fileInfo.fullPath" class="row">
                  <div class="col-3 text-grey">完整路径:</div>
                  <div class="col-9 text-weight-medium" style="word-break: break-all">{{ fileInfo.fullPath }}</div>
                </div>
              </div>
              <div v-else class="text-center text-grey q-py-md">
                加载文件信息失败
              </div>
            </q-tab-panel>

            <!-- 删除本地文件面板 -->
            <q-tab-panel name="deleteFiles">
              <div v-if="isRemoteWork" class="text-body2 q-mb-sm text-blue-10">
                <q-icon name="info" />
                该作品位于只读的远程媒体库：删除只会移除数据库记录与本地封面，网盘上的实际文件不会被删除。
              </div>
              <div class="text-body2 text-negative q-mb-sm">
                <q-icon name="warning" size="md" />
                将同时删除数据库记录和本地音声文件夹。此操作不可撤销！
              </div>
              <div class="bg-red-1 q-pa-sm rounded-borders">
                删除后将无法恢复作品数据，如需重新入库需要再次执行扫描操作。
              </div>
            </q-tab-panel>
          </q-tab-panels>

          <q-card-actions align="right">
            <q-btn flat label="取消" color="grey" v-close-popup />
            <q-btn flat :label="isRemoteWork ? '确认删除（远程文件保留）' : (deleteTab === 'deleteFiles' ? '确认删除（含本地文件）' : '确认删除（保留文件）')" color="negative" @click="confirmDeleteWork" />
          </q-card-actions>
        </q-card>
      </q-dialog>

      <!-- 作品内部数据检查弹窗（t_track 明细 / 媒体库路径） -->
      <q-dialog v-model="showDataInspector">
        <WorkDataInspector v-if="showDataInspector" :workid="metadata.id" />
      </q-dialog>
    </div>
  </div>
</template>

<script>
import CoverSFW from 'components/CoverSFW'
import WriteReview from './WriteReview'
import EditMeta from './EditMeta'
import WorkDataInspector from './WorkDataInspector'
import NotifyMixin from '../mixins/Notification.js'
import { mapState } from 'vuex'
import { idNumberToCode, humanReadableSeconds, ServerApi } from 'src/utils'

export default {
  name: 'WorkDetails',

  mixins: [NotifyMixin],

  components: {
    CoverSFW,
    WriteReview,
    EditMeta,
    WorkDataInspector,
  },

  props: {
    metadata: {
      type: Object,
      required: true
    }
  },

  data() {
    return {
      rating: 0,
      userMarked: false,
      progress: '',
      showReviewDialog: false,
      showEditMetaDialog: false, // 显示元信息编辑面板
      showTags: true,
      showDeleteDialog: false,
      deleteTab: 'keepFiles',
      fileInfo: null,
      fileInfoLoading: false,
      workFileInfo: null, // 当前作品所在媒体库的信息（判断是否远程只读）
      showDataInspector: false, // 作品内部数据检查弹窗
    }
  },

  computed: {
    // 所在媒体库是否为只读的远程库（OpenList）
    isRemoteWork () {
      return !!(this.workFileInfo && this.workFileInfo.writable === false)
    },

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
    },

    ...mapState('AudioPlayer', [
      'playing',
      'playWorkId'
    ]),

    ...mapState('Playlist', {
      playlistSupported: state => state.supported === true
    }),
  },

  watch: {
    // 需要用watch因为父component pages/work.vue是先用空值初始化的
    metadata (newMetaData) {
      if (newMetaData.userRating) {
        this.userMarked = true;
        this.rating = newMetaData.userRating;
      } else {
        this.userMarked = false;
        this.rating = newMetaData.rate_average_2dp || 0;
      }
      this.progress = newMetaData.progress;

      // 极个别作品没有标签（自定义作品 tags 可能为空数组）
      if (newMetaData.tags && newMetaData.tags.length > 0 && newMetaData.tags[0].name === null) {
        this.showTags = false;
      }

      this.loadWorkFileInfo();
    },
  },

  methods: {
    humanReadableSeconds,

    openPlaylistDialog () {
      this.$store.commit('Playlist/OPEN_ADD_DIALOG', this.metadata.id)
    },

    setProgress (newProgress) {
      this.progress = newProgress;
      const submitPayload = {
        'user_name': this.$store.state.User.name, // 用户名不会被后端使用
        'work_id': this.metadata.id,
        'progress': newProgress
      };
      this.submitProgress(submitPayload);
    },

    submitProgress (payload) {
      const params = {
        starOnly: false,
        progressOnly: true
      }
      this.$axios.put('/api/review', payload, {params})
        .then((response) => {
          this.showSuccNotif(response.data.message);
          this.$emit('reset');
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

    setRating (newRating) {
      const submitPayload = {
        'user_name': this.$store.state.User.name, // 用户名不会被后端使用
        'work_id': this.metadata.id,
        'rating': newRating
      };
      this.submitRating(submitPayload);
    },

    submitRating (payload) {
      this.$axios.put('/api/review', payload)
        .then((response) => {
          this.showSuccNotif(response.data.message);
          this.$emit('reset');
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

    processReview () {
      this.showReviewDialog = false;
    },

    resumeThisHistroy() {
      this.$emit("resumeHistroy")
    },

    clearThisHistroy() {
      this.$q.dialog({
        title: '注意',
        message: '确定要删除这个作品的播放历史吗？',
        cancel: "取消",
        ok: "确定"
      }).onOk(async () => {
        this.$axios.delete('/api/histroy', { data: { work_id: this.metadata.id } })
          .then((_) => {
            this.$q.notify("删除历史成功")
          })
          .catch((err) => {
            this.$q.notify("删除历史失败：", err.message)
            console.error(err)
          })
      })
    },

    async scanWorkFile() {
      try {
        const response = await this.$axios.post(`/api/work/scan/${this.metadata.id}`);
        if (response.data.memo) {
          this.$router.go(0);
        }
      } catch(err) {
        console.error(err);
        this.showErrNotif(err.message || err);
      }
    },

    async recoverOriginCover() {
      try {
        let data = await ServerApi.recoverEditImg(this.metadata.id, "main");
        if (!data.success) {
          this.showErrNotif("recover main cover failed");
          return;
        }

        data = await ServerApi.recoverEditImg(this.metadata.id, "sam");
        if (!data.success) {
          this.showErrNotif("recover sam cover failed");
          return;
        }
        this.$router.go(0);
      } catch(err) {
        console.error(err);
        this.showErrNotif(err.message || err);
      }
    },

    async fetchCover() {
      try {
        const response = await this.$axios.post(`/api/work/${this.metadata.id}/cover`);
        this.showSuccNotif(response.data.message || '封面抓取完成');
        // 重新加载页面以刷新封面（PWA 下封面可能被缓存，强制 reload）
        this.$router.go(0);
      } catch (err) {
        console.error(err);
        const msg = (err.response && err.response.data && err.response.data.error) || err.message || err;
        this.showErrNotif(msg);
      }
    },

    async fixGBKShiftJISEncodingBugImpl() {
      try {
        const response = await this.$axios.post(`/api/work/fix/gbk/${this.metadata.id}`);
        if (response.data.memo) {
          this.$router.go(0);
        }
      } catch (err) {
        console.error(err);
        this.showErrNotif(err.message || err);
      }
    },

    fixGBKShiftJISEncodingBug(isDoubleCheck) {
      isDoubleCheck = isDoubleCheck || false;
      // 打开的话，需要提示一些用户信息
      this.$q.dialog({
        title: isDoubleCheck ? '二次警告！此操作执行后将无法回退修改' : '警告！此操作执行后将无法回退修改',
        message: isDoubleCheck
          ? '你确定你知道在做什么吗？这个功能没有单独文件的乱码检测，而是强制所有文件名称转换编码，如果存在正常文件名字，则正常文件名字会被改乱掉，无法修复，请一定确保这个作品文件夹下只有乱码文件，因此造成的任何数据丢失，本软件概不负责'
          : '乱码修复功能，解决ShiftJIS编码文件名在GBK环境下出现的乱码，此功能将作用于这个作品内部的所有子文件，包括递归的子文件夹，但是不包括最顶层的文件夹名字（就是顶层那个带RJ****文件夹名不会变，反正你也看不到这个文件夹的名字），所有作品文件夹内部文件的名字将会被修改，如果存在正常的文件名，则这个正常的文件名会被修改成错误的，请确保这个作品中只有乱码文件，然后再点击确定修改，无法保证的话，请勿使用本功能',
        ok: {
          label: isDoubleCheck ? '我知道，确认修改' : '确认修改',
          color: 'negative',
        },
        cancel: {
          label: "取消",
          color: 'secondary',
        },
      }).onOk(() => {
        if (isDoubleCheck) { // 双重保险
          this.fixGBKShiftJISEncodingBugImpl();
        } else {
          this.fixGBKShiftJISEncodingBug(true);
        }
      })
    },

    // 加载当前作品所在媒体库的信息（远程只读库需要禁用写型操作）
    async loadWorkFileInfo() {
      if (!this.metadata || !this.metadata.id) return;
      try {
        const response = await this.$axios.get(`/api/work/${this.metadata.id}/fileinfo`);
        this.workFileInfo = response.data;
      } catch (err) {
        // 拿不到就按本地库处理（保持原有行为）
        this.workFileInfo = null;
      }
    },

    // 打开删除对话框，加载文件信息
    openDeleteDialog() {
      this.showDeleteDialog = true;
      this.deleteTab = 'keepFiles';
      this.fileInfo = null;
      this.fileInfoLoading = true;
      this.fetchFileInfo();
    },

    // 获取作品文件位置信息
    async fetchFileInfo() {
      this.fileInfoLoading = true;
      try {
        const response = await this.$axios.get(`/api/work/${this.metadata.id}/fileinfo`);
        this.fileInfo = response.data;
      } catch (err) {
        console.error('获取文件信息失败:', err);
        this.fileInfo = null;
      } finally {
        this.fileInfoLoading = false;
      }
    },

    // 确认删除作品
    async confirmDeleteWork() {
      const deleteFiles = this.deleteTab === 'deleteFiles';
      try {
        const response = await this.$axios.delete(`/api/work/${this.metadata.id}`, {
          params: { deleteFiles }
        });
        this.showDeleteDialog = false;
        this.showSuccNotif(response.data.message || '删除成功');
        // 返回作品列表页
        this.$router.push('/works');
      } catch (err) {
        console.error('删除作品失败:', err);
        if (err.response && err.response.data && err.response.data.error) {
          this.showErrNotif(err.response.data.error);
        } else {
          this.showErrNotif(err.message || '删除失败');
        }
      }
    },
  }
}
</script>