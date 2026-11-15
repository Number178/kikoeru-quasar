<template>
  <div
    class="work-tree"
    @dragenter.prevent="onDragEnter"
    @dragover.prevent="onDragOver"
    @dragleave.prevent="onDragLeave"
    @drop.prevent="onDrop"
  >
    <div class="row wrap items-center q-gutter-xs q-mb-sm">
      <q-breadcrumbs gutter="xs">
        <q-breadcrumbs-el>
          <q-btn no-caps flat dense size="md" icon="folder" @click="path = []">ROOT</q-btn>
        </q-breadcrumbs-el>

        <q-breadcrumbs-el v-for="(folderName, index) in path" :key="index" class="cursor-pointer">
          <q-btn no-caps flat dense size="md" icon="folder" @click="onClickBreadcrumb(index)">{{folderName}}</q-btn>
        </q-breadcrumbs-el>
      </q-breadcrumbs>

      <q-space />

      <div v-if="uploading" class="row items-center" style="width: 150px">
        <q-linear-progress :value="uploadProgress" color="primary" class="col" />
        <span class="text-caption text-grey q-ml-sm">{{ Math.round(uploadProgress * 100) }}%</span>
      </div>

      <q-chip v-if="fileOpsHint" dense icon="info_outline" color="blue-1" text-color="blue-10">
        {{ fileOpsHint }}
      </q-chip>

      <div
        v-if="fileOpsEnabled"
        class="work-tree-file-actions row items-center"
      >
        <div
          class="work-tree-actions-bar shadow-4 q-mr-md"
          :class="{ 'work-tree-actions-bar--expanded': fileActionsExpanded }"
        >
          <div
            class="work-tree-actions-bar__expanded"
            :style="{ width: fileActionsExpanded ? fileActionsWidth + 'px' : '0px' }"
          >
            <div ref="fileActionsInner" class="work-tree-actions-bar__expanded-inner">
              <q-btn
                flat
                dense
                no-caps
                text-color="black"
                class="work-tree-actions-bar__btn q-px-sm"
                icon="close"
                label="退出选择"
                @click="toggleFileActions"
              />
              <q-separator vertical class="work-tree-actions-bar__separator" />
              <q-btn
                flat
                dense
                no-caps
                text-color="black"
                class="work-tree-actions-bar__btn q-px-sm"
                icon="upload_file"
                label="上传文件"
                @click="pickUpload"
              />
              <q-separator vertical class="work-tree-actions-bar__separator" />
            </div>
          </div>

          <q-btn
            flat
            dense
            text-color="black"
            class="work-tree-actions-bar__toggle"
            :aria-label="fileActionsExpanded ? '收起文件操作' : '展开文件操作'"
            @click="toggleFileActions"
          >
            <span class="work-tree-actions-toggle__icons">
              <q-icon name="chevron_left" size="16px" />
              <q-icon name="chevron_left" size="16px" class="work-tree-actions-toggle__second" />
            </span>
            <q-tooltip>{{ fileActionsExpanded ? '收起文件操作' : '展开文件操作' }}</q-tooltip>
          </q-btn>
        </div>
      </div>
    </div>

    <!-- 文件操作/多选状态与批量操作 -->
    <div
      v-if="fileOpsEnabled"
      class="work-tree-batch-reveal"
      :class="{ 'work-tree-batch-reveal--open': selectionMode }"
    >
      <div class="work-tree-batch-reveal__inner">
        <div class="work-tree-batch-bar q-mb-sm">
          <q-icon name="checklist" class="q-mr-sm" />
          <span class="text-weight-medium q-mr-sm">已选择 {{ selectedPaths.length }} 项</span>
          <q-btn-group class="work-tree-batch-group shadow-4">
            <q-btn
              dense
              no-caps
              color="grey-5"
              text-color="black"
              class="q-px-xs"
              :label="allSelected ? '取消全选' : '全选'"
              @click="toggleSelectAll"
            />
            <q-btn
              dense
              no-caps
              color="grey-5"
              text-color="black"
              class="q-px-xs"
              icon="create_new_folder"
              label="新建文件夹"
              @click="promptMkdir"
            />
            <q-btn
              dense
              no-caps
              color="grey-5"
              text-color="black"
              class="q-px-xs"
              icon="drive_file_rename_outline"
              label="重命名"
              :disable="!canRenameSelected"
              @click="renameSelected"
            />
            <q-btn
              dense
              no-caps
              color="grey-5"
              text-color="black"
              class="q-px-xs"
              icon="drive_file_move"
              label="移动"
              :disable="selectedPaths.length === 0"
              @click="openBatchTargetDialog('move')"
            />
            <q-btn
              dense
              no-caps
              color="grey-5"
              text-color="black"
              class="q-px-xs"
              icon="content_copy"
              label="复制"
              :disable="selectedPaths.length === 0"
              @click="openBatchTargetDialog('copy')"
            />
            <q-btn
              dense
              no-caps
              color="grey-5"
              text-color="black"
              class="q-px-xs"
              icon="warning"
              label="修复 GBK"
              :disable="selectedPaths.length === 0"
              @click="confirmGbk(selectedPaths.slice())"
            />
            <q-btn
              dense
              no-caps
              color="negative"
              text-color="white"
              class="q-px-xs"
              icon="delete"
              label="删除"
              :disable="selectedPaths.length === 0"
              @click="confirmDeleteSelected"
            />
          </q-btn-group>
        </div>
      </div>
    </div>

    <q-dialog v-model="edit_img">
      <ImageEditor :src="edit_img_src" :work_id="metadata.id" />
    </q-dialog>

    <q-dialog v-model="preview_img" full-width>
      <q-card v-if="preview_img_list.length">
        <q-card-section>
          <div class="row items-center no-wrap">
            <div class="col">
              <div class="text-h6">{{preview_img_name}}</div>
              <div class="text-subtitle2">{{ preview_img_idx+1 }}/{{ preview_img_list.length }}</div>
            </div>

            <q-btn outline @click="editImg(preview_img_list[preview_img_idx])">编辑作为封面</q-btn>
            <div v-if="playWorkId > 0" class="col-auto">
              <q-btn outline @click="setVisualPlayerCover(preview_img_list[preview_img_idx])">用作可视化封面</q-btn>
            </div>
          </div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <q-img style="height: calc(100vh - 200pt);" :src="preview_img_url" contain />
        </q-card-section>

        <q-card-actions align="around">
          <q-btn flat label="上一个" color="primary" @click="changePreviewImg(false)" />
          <q-btn flat label="关闭" color="negative" v-close-popup />
          <q-btn flat label="下一个" color="primary" @click="changePreviewImg(true)" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-card class="relative-position">
      <!-- 卡片空白处右键菜单：不占布局；文件项通过 @contextmenu.stop 使用自己的菜单 -->
      <q-menu v-if="fileOpsEnabled && fileActionsExpanded" context-menu touch-position auto-close>
        <q-list>
          <q-item clickable v-close-popup @click="pickUpload">
            <q-item-section avatar><q-icon name="upload_file" /></q-item-section>
            <q-item-section>上传文件</q-item-section>
          </q-item>
          <q-item clickable v-close-popup @click="promptMkdir">
            <q-item-section avatar><q-icon name="create_new_folder" /></q-item-section>
            <q-item-section>新建文件夹</q-item-section>
          </q-item>
        </q-list>
      </q-menu>

      <q-list separator>
        <!-- 返回上一层文件夹 -->
        <q-item
          clickable
          v-ripple
          v-if="path.length >= 1"
          @click="folderGoUp()"
          class="non-selectable"
        >
          <q-item-section avatar style="position: relative;">
            <q-icon size="34px" color="amber-3" name="folder" />
          </q-item-section>
          <q-item-section>
            <q-item-label>..</q-item-label>
            <q-item-label caption lines="1">返回上层文件夹</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          v-for="item in fatherFolder"
          :key="item.hash || item.relPath || item.title"
          :active="item.type === 'audio' && currentPlayingFile.hash === item.hash"
          active-class="text-white bg-teal"
          @click="onClickItem(item)"
          @contextmenu.stop
          :class="{ 'work-tree-item--selected': selectionMode && isSelected(item) }"
          class="non-selectable"
        >
          <q-item-section avatar class="work-tree-item__avatar">
            <div class="work-tree-item__avatar-content">
              <q-checkbox
                v-if="selectionMode"
                dense
                :value="isSelected(item)"
                color="primary"
                @input="toggleSelect(item)"
                @click.stop
              />
              <q-icon size="34px" v-if="item.type === 'folder'" color="amber" name="folder" />
              <q-icon size="34px" v-else-if="item.type === 'text'" color="info" name="description" />
              <q-icon size="34px" v-else-if="item.type === 'image'" color="orange" name="photo" />
              <q-icon size="34px" v-else-if="item.type === 'other'" color="info" name="description" />
              <q-btn
                v-else-if="item.type === 'audio' && item.hash"
                round
                dense
                color="primary"
                :icon="playIcon(item.hash)"
                @click.stop="onClickPlayButton(item.hash)"
              />
              <q-icon v-else-if="item.type === 'audio'" size="34px" color="primary" name="audiotrack" />
              <q-icon v-else size="34px" color="info" name="insert_drive_file" />
            </div>
          </q-item-section>

          <q-item-section>
            <q-item-label>{{ item.title }}</q-item-label>
            <q-item-label v-if="item.children" caption lines="1">{{ `${item.children.length} 项目` }}</q-item-label>

            <q-item-label
              v-if="item.type !== 'folder' && item.size"
              caption
              lines="1"
            >
              <q-icon size="0.8rem" name="save" class="q-mr-xs"></q-icon>
              {{ formatBytes(item.size) }}
            </q-item-label>

            <!--音频文件时长-->
            <q-item-label
              v-if="item.type === 'audio' && typeof(item.duration) === 'number'"
              caption
              lines="1"
            >
              <q-icon size="0.8rem" name="schedule" class="q-mr-xs"></q-icon>
              {{ formatSeconds(item.duration) }}
            </q-item-label>
          </q-item-section>

          <q-item-section v-if="item.status > AILyricTaskStatus.NONE" avatar>
            <AIStatus :status="item.status"/>
          </q-item-section>

          <!-- 上下文菜单 -->
          <q-menu
            v-if="hasContextMenu(item)"
            touch-position
            context-menu
            auto-close
            transition-show="jump-down"
            transition-hide="jump-up"
          >
            <q-list separator style="min-width: 190px">
              <!-- 文件操作状态：只显示文件操作 -->
              <template v-if="fileActionsExpanded">
                <q-item clickable v-close-popup @click="promptRename(item)">
                  <q-item-section avatar>
                    <q-icon name="drive_file_rename_outline" />
                  </q-item-section>
                  <q-item-section>重命名</q-item-section>
                </q-item>

                <q-item clickable v-close-popup @click="openTargetDialog(item, 'move')">
                  <q-item-section avatar>
                    <q-icon name="drive_file_move" />
                  </q-item-section>
                  <q-item-section>移动到...</q-item-section>
                </q-item>

                <q-item clickable v-close-popup @click="openTargetDialog(item, 'copy')">
                  <q-item-section avatar>
                    <q-icon name="content_copy" />
                  </q-item-section>
                  <q-item-section>复制到...</q-item-section>
                </q-item>

                <q-item
                  clickable
                  v-close-popup
                  class="text-warning"
                  @click="confirmGbk([item.relPath])"
                >
                  <q-item-section avatar>
                    <q-icon name="warning" color="warning" />
                  </q-item-section>
                  <q-item-section>
                    <q-item-label class="text-warning">修复 GBK 乱码</q-item-label>
                    <q-item-label caption class="text-orange-8">
                      仅对当前{{ item.type === 'folder' ? '文件夹' : '文件' }}，先预览再确认
                    </q-item-label>
                  </q-item-section>
                </q-item>

                <q-item clickable v-close-popup @click="confirmDelete(item)">
                  <q-item-section avatar>
                    <q-icon name="delete" color="negative" />
                  </q-item-section>
                  <q-item-section class="text-negative">删除</q-item-section>
                </q-item>
              </template>

              <!-- 普通状态：只显示媒体操作，不显示文件操作 -->
              <template v-else>
                <q-item clickable @click="addToQueue(item)" v-if="item.type === 'audio'">
                  <q-item-section>添加到播放列表</q-item-section>
                </q-item>

                <q-item clickable @click="playNext(item)" v-if="item.type === 'audio'">
                  <q-item-section>下一曲播放</q-item-section>
                </q-item>

                <q-item clickable @click="editImg(item)" v-if="item.type === 'image'">
                  <q-item-section>编辑作为封面</q-item-section>
                </q-item>

                <q-item clickable @click="aiTranslateToServer(item)" v-if="item.type === 'audio' && item.hash">
                  <q-item-section>进行AI翻译</q-item-section>
                </q-item>

                <q-item clickable @click="download(item)" v-if="item.type !== 'folder' && (item.mediaDownloadUrl || item.downloadUrl)">
                  <q-item-section>下载文件</q-item-section>
                </q-item>
              </template>
            </q-list>
          </q-menu>
        </q-item>
      </q-list>

    </q-card>

    <!-- 拖拽上传提示层 -->
    <div v-if="dragActive" class="work-tree-drop-overlay flex flex-center column">
      <q-icon name="cloud_upload" size="64px" color="primary" />
      <div class="text-subtitle1 q-mt-sm">松开鼠标，上传到「{{ currentFolderLabel }}」</div>
    </div>

    <input
      ref="uploadInput"
      type="file"
      multiple
      style="display: none"
      @change="onUploadInputChange"
    />

    <WorkFileTargetDialog
      v-model="targetDialogVisible"
      :tree="internalTree"
      :sources="targetSources"
      :mode="targetMode"
      @select="onTargetSelected"
    />
  </div>
</template>

<script>
import AIStatus from './AIStatus.vue';
import { mapState, mapGetters } from 'vuex'
import { audioLyricNameMatch, basenameWithoutExt, ServerApi, AILyricTaskStatus, formatBytes } from 'src/utils'
import { debounce } from 'quasar';
import { formatSeconds } from '../utils'
import NotifyMixin from '../mixins/Notification.js'
import ImageEditor from './ImageEditor.vue';
import WorkFileTargetDialog from './WorkFileTargetDialog.vue';

function escapeHtml (value) {
  return String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]))
}

export default {
  name: 'WorkTree',
  mixins: [NotifyMixin],

  components: {
    AIStatus,
    ImageEditor,
    WorkFileTargetDialog,
  },

  data() {
    return {
      path: [],
      internalTree: [],
      preview_img: false,
      edit_img: false, // 编辑图像
      edit_img_src: "", // 编辑图像url
      preview_img_idx: 0,
      preview_img_list: [],
      preview_img_hash: "",
      AILyricTaskStatus,

      sumAITaskStatus: AILyricTaskStatus.NONE,

      checkAITaskStatusIntervalId: 0, // 周期性检查ai翻译进度的inteval id
      checkAITaskIntervalSeconds: 10, // 检查间隔

      // 路径初始化 / 重要文件夹自动展开只做一次，文件操作刷新树时不要重置用户当前位置
      initialPathDone: false,
      autoImportantDone: false,

      // 文件管理
      dragActive: false,
      uploading: false,
      uploadProgress: 0,
      targetDialogVisible: false,
      targetMode: 'move',
      targetSources: [],
      // 多选
      selectionMode: false,
      selectedPaths: [],
      // 顶部文件操作按钮默认收起，只显示右箭头（<<）开关
      fileActionsExpanded: false,
      // 展开区域的内容宽度：由 DOM 实测，避免 width: auto 无法过渡
      fileActionsWidth: 0,
    }
  },

  props: {
    tree: {
      type: Array,
      required: true,
    },
    metadata: {
      type: Object,
      required: true,
    },
    // 用于立即打开文件夹的路径，比如某些文件夹音频文件数量最多，立即打开这里
    importantTreePathArr: {
      type: Array,
      required: true,
    },
    // 作品所在媒体库是否可写（远程 OpenList 为 false）
    writable: {
      type: Boolean,
      default: false,
    },
    // 服务端是否提供 /api/files/:id/*（旧服务器回退到 /api/tracks 时为 false）
    fileOpsSupported: {
      type: Boolean,
      default: false,
    },
  },

  watch: {
    tree (value) {
      this.internalTree = value;
      this.normalizePathOrInit();
      if (this.selectionMode) this.pruneSelection();
      this.updateTreeAITaskStatus();
    },

    fileOpsEnabled (enabled) {
      if (enabled) {
        this.measureFileActionsWidth()
      } else if (this.selectionMode || this.fileActionsExpanded) {
        // 从可写作品切到远程/不支持文件操作的作品时，退出残留的选择状态
        this.exitSelectionMode()
      }
    },

    pathKey (value, oldValue) {
      if (!this.fileActionsExpanded) return;
      // 文件操作状态下进入/返回文件夹只清空选择，仍保持操作状态
      if (value !== oldValue) this.clearSelection();
    },

    importantTreePathArr () {
      if (this.initialPathDone || this.autoImportantDone) return;
      if (this.pathExists(this.importantTreePathArr)) {
        this.path = this.importantTreePathArr.concat();
        this.autoImportantDone = true;
      }
    },

    'metadata.id' () {
      this.path = [];
      this.initialPathDone = false;
      this.autoImportantDone = false;
      this.exitSelectionMode();
    },

    sumAITaskStatus(currentStatus) {
      switch(currentStatus) {
        case AILyricTaskStatus.SUCCESS:
        case AILyricTaskStatus.ERROR:
        case AILyricTaskStatus.NONE:
          // 本作品的翻译任务均处于静止状态，无需周期性检查
          this.disableIntervalCheckAITasks();
          break;

        case AILyricTaskStatus.PENDING:
        case AILyricTaskStatus.TRASCRIPTING:
          // 本作品的翻译任务处于运行状态或者排队状态，需要周期性检查
          this.enableIntervalCheckAITasks();
          break;
      }
    }
  },

  computed: {
    fileOpsEnabled () {
      return this.fileOpsSupported === true && this.writable !== false
    },

    fileOpsHint () {
      if (!this.fileOpsSupported) return '当前服务器不支持文件管理接口'
      return ''
    },

    allSelected () {
      const paths = this.fatherFolder
        .map(item => item.relPath)
        .filter(rel => typeof rel === 'string' && rel.length > 0)
      return paths.length > 0 && paths.every(rel => this.selectedPaths.indexOf(rel) >= 0)
    },

    selectedItems () {
      const byRelPath = new Map(this.fatherFolder.map(item => [item.relPath, item]))
      return this.selectedPaths
        .map(relPath => byRelPath.get(relPath))
        .filter(item => !!item)
    },

    canRenameSelected () {
      return this.selectedItems.length === 1 && this.selectedItems[0].type !== 'folder'
    },

    fatherFolder () {
      let fatherFolder = this.internalTree.concat()
      for (const folderName of this.path) {
        const node = fatherFolder.find(item => item.type === 'folder' && item.title === folderName)
        if (!node || !Array.isArray(node.children)) return []
        fatherFolder = node.children
      }

      return fatherFolder
    },

    pathKey () {
      return this.path.join('/')
    },

    currentFolderLabel () {
      return this.path.length ? this.path.join(' / ') : '作品根目录'
    },

    currentDirRelPath () {
      let nodes = this.internalTree
      let rel = ''
      for (const folderName of this.path) {
        const node = nodes.find(item => item.type === 'folder' && item.title === folderName)
        if (!node) break
        rel = (node.relPath !== undefined && node.relPath !== null)
          ? node.relPath
          : (rel ? rel + '/' + folderName : folderName)
        nodes = node.children || []
      }
      return rel
    },

    queue () {
      const queue = []
      this.fatherFolder.forEach(item => {
        if (item.type === 'audio' && item.hash) {
          queue.push(item)
        }
      })

      return queue
    },

    preview_img_url () {
      const item = this.preview_img_list[this.preview_img_idx];
      return item ? this.originalImgSrc(item) : "";
    },

    preview_img_name () {
      const item = this.preview_img_list[this.preview_img_idx];
      return item ? item.title : "";
    },

    ...mapState('AudioPlayer', [
      'playing',
      'playWorkId',
      'hide',
    ]),

    ...mapGetters('AudioPlayer', [
      'currentPlayingFile'
    ])
  },

  methods: {
    formatSeconds,
    formatBytes,

    playIcon (hash) {
      return this.playing && this.currentPlayingFile.hash === hash ? "pause" : "play_arrow"
    },

    pathExists (pathArr) {
      if (!Array.isArray(pathArr) || pathArr.length === 0) return false
      let nodes = this.internalTree
      for (const folderName of pathArr) {
        const node = nodes.find(item => item.type === 'folder' && item.title === folderName)
        if (!node) return false
        nodes = node.children || []
      }
      return true
    },

    normalizePathOrInit () {
      // 刷新树后保留用户当前浏览位置；被删除的目录则回退到最近的已存在祖先
      const nextPath = []
      let nodes = this.internalTree
      for (const folderName of this.path) {
        const node = nodes.find(item => item.type === 'folder' && item.title === folderName)
        if (!node) break
        nextPath.push(folderName)
        nodes = node.children || []
      }
      this.path = nextPath

      // 初始 tree 通常是父组件异步请求前的空数组，必须等真实树到达后再决定
      // 是否自动展开「唯一子文件夹」或「重要文件夹」，否则会永远停在 ROOT。
      if (this.initialPathDone || this.internalTree.length === 0) return

      this.initialPathDone = true
      this.autoImportantDone = true
      if (this.pathExists(this.importantTreePathArr)) {
        this.path = this.importantTreePathArr.concat()
      } else if (this.path.length === 0) {
        this.initPath()
      }
    },

    initPath () {
      const initialPath = []
      let fatherFolder = this.internalTree.concat()
      while (fatherFolder.length === 1) {
        if (fatherFolder[0].type === 'audio') {
          break
        }
        if (fatherFolder[0].type !== 'folder') {
          break
        }
        initialPath.push(fatherFolder[0].title)
        fatherFolder = fatherFolder[0].children || []
      }
      this.path = initialPath
    },

    onClickBreadcrumb (index) {
      this.path = this.path.slice(0, index+1)
    },

    folderGoUp () {
      if (this.path.length >= 1) {
        this.path = this.path.slice(0, this.path.length - 1);
      }
    },

    onClickItem (item) {
      if (this.fileActionsExpanded) {
        // 文件操作状态：文件点击切换选择，文件夹点击进入并清空上层选择；
        // 文件夹本身只能通过左侧复选框选择。
        if (item.type === 'folder') {
          this.path.push(item.title);
        } else {
          this.toggleSelect(item);
        }
        return;
      }
      if (item.type === 'folder') {
        this.path.push(item.title);
      } else if (item.type === 'image') {
        this.openPreviewImg(item);
      } else if (item.type === 'text') {
        this.openFile(item);
      } else if (item.type === 'other') {
        this.download(item);
      } else if (item.type === 'audio' && item.hash) {
        if (this.currentPlayingFile.hash !== item.hash) {
          this.$store.commit('AudioPlayer/SET_QUEUE', {
            workId: this.metadata.id,
            queue: this.queue.concat(),
            index: this.queue.findIndex(file => file.hash === item.hash),
            resetPlaying: true
          })
        }
      } else {
        this.download(item);
      }
    },

    onClickPlayButton (hash) {
      if (!hash) return
      if (this.currentPlayingFile.hash === hash) {
        this.$store.commit('AudioPlayer/TOGGLE_PLAYING')
      } else {
        this.$store.commit('AudioPlayer/SET_QUEUE', {
          workId: this.metadata.id,
          queue: this.queue.concat(),
          index: this.queue.findIndex(file => file.hash === hash),
          resetPlaying: true
        })
      }
    },

    addToQueue (file) {
      this.$store.commit('AudioPlayer/ADD_TO_QUEUE', file)
    },

    playNext (file) {
      this.$store.commit('AudioPlayer/PLAY_NEXT', file)
    },

    withToken (url) {
      if (!url) return ''
      const token = this.$q.localStorage.getItem('jwt-token') || '';
      if (!token) return url
      return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'token=' + encodeURIComponent(token)
    },

    download (file) {
      if (!file || file.type === 'folder') return
      const base = file.mediaDownloadUrl || file.downloadUrl
      if (!base) return
      const link = document.createElement('a');
      link.href = this.withToken(base);
      link.target="_blank";
      link.click();
    },

    // 翻译当前所在目录的所有音频文件，注意不是当前作品的所有音频文件
    async translateCwd() {
      for (const item of this.fatherFolder) {
        if (item.type === 'audio' && item.hash) {
          await this.aiTranslateToServer(item);
        }
      }
    },

    async aiTranslateToServer(file) {
      if (!file || !file.hash) return
      try {
        await ServerApi.translateAudio(file.hash);
        await this.enableIntervalCheckAITasks();
      } catch(error) {
        if (error.response) {
          // 请求已发出，但服务器响应的状态码不在 2xx 范围内
          if (error.response.status !== 401) {
            this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`);
          }
        } else {
          this.showErrNotif(error.message || error);
        }
      }
    },

    setVisualPlayerCover (imgFile) {
      if (!imgFile) return;
      const url = imgFile.mediaStreamUrl || imgFile.contentUrl;
      if (!url) return;
      this.$store.commit('AudioPlayer/SET_VISUAL_PLAYER_COVER_URL', url);
      this.$q.notify({
        message: "封面设置成功",
        actions: [
          { label: "前往大屏页面",
            handler: () => {
              this.$router.push(`/fullScreenPlayer`)
            }
          },
        ],
      });
    },

    openFile (file) {
      const base = file.mediaStreamUrl || file.contentUrl;
      if (!base) return;
      const link = document.createElement('a');
      link.href = this.withToken(base);
      link.target="_blank";
      link.click();
    },

    originalImgSrc (file) {
      const base = file.mediaStreamUrl || file.contentUrl;
      return base ? this.withToken(base) : '';
    },

    openPreviewImg(item) {
      const preview_img_list = this.fatherFolder.filter(item => item.type === 'image')
      let preview_img_idx = -1;
      preview_img_list.forEach((i, idx) => {
        if (i.hash === item.hash || (i.relPath && i.relPath === item.relPath)) {
          preview_img_idx = idx;
        }
      });
      this.preview_img = true;
      this.preview_img_list = preview_img_list;
      this.preview_img_idx = preview_img_idx;
    },

    changePreviewImg(next) {
      if (this.preview_img_list.length <= 1) return;
      const length = this.preview_img_list.length;
      this.preview_img_idx = (length +this.preview_img_idx + (next ? 1 : -1) ) % length;
    },

    editImg(item) {
      this.edit_img_src = this.originalImgSrc(item);
      this.edit_img = true;
    },

    hasContextMenu (item) {
      // 文件操作状态：所有条目都只弹出文件操作菜单
      if (this.fileActionsExpanded) return true
      // 普通状态：只给可播放/可下载的媒体条目弹菜单，不再包含文件操作
      return item.type === 'audio' || item.type === 'text' || item.type === 'image' || item.type === 'other'
    },

    /* ------------------------------ 文件管理 ------------------------------ */

    isValidEntryName (value) {
      if (typeof value !== 'string') return false
      if (!value || value !== value.trim()) return false
      if (value === '.' || value === '..') return false
      if (value.indexOf('/') >= 0 || value.indexOf('\\') >= 0) return false
      for (let i = 0; i < value.length; i += 1) {
        const code = value.charCodeAt(i)
        if (code < 32 || code === 127) return false
      }
      return true
    },

    showFileOpError (error) {
      if (error.response) {
        if (error.response.status === 501) {
          this.showWarnNotif(error.response.data.error || '该媒体库为远程只读，不支持文件操作')
          return
        }
        this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
      } else {
        this.showErrNotif(error.message || String(error))
      }
    },

    notifyBatch (data, successMessage) {
      const results = (data && data.results) || []
      const errors = (data && data.errors) || []
      if (errors.length > 0) {
        this.showWarnNotif(`${results.length} 项成功，${errors.length} 项失败：${errors[0].error}`)
      } else {
        this.showSuccNotif(successMessage || '操作完成')
      }
      this.clearSelection()
      this.$emit('refresh')
    },

    promptRename (item) {
      if (!this.fileOpsEnabled) return
      this.$q.dialog({
        title: `${item.type === 'folder' ? '重命名文件夹' : '重命名文件'}`,
        message: `当前名称：${item.title}`,
        prompt: {
          model: item.title,
          label: '新名称',
          outlined: true,
          isValid: this.isValidEntryName,
        },
        cancel: { label: '取消', color: 'secondary' },
        ok: { label: '重命名', color: 'primary' },
        persistent: true,
      }).onOk(async (name) => {
        try {
          await this.$axios.post(`/api/files/${this.metadata.id}/rename`, {
            path: item.relPath,
            newName: name,
          })
          this.showSuccNotif('重命名成功')
          this.clearSelection()
          this.$emit('refresh')
        } catch (error) {
          this.showFileOpError(error)
        }
      })
    },

    promptMkdir () {
      if (!this.fileOpsEnabled) return
      this.$q.dialog({
        title: '新建文件夹',
        message: `创建位置：${this.currentFolderLabel}`,
        prompt: {
          model: '',
          label: '文件夹名称',
          outlined: true,
          isValid: this.isValidEntryName,
        },
        cancel: { label: '取消', color: 'secondary' },
        ok: { label: '创建', color: 'primary' },
        persistent: true,
      }).onOk(async (name) => {
        try {
          await this.$axios.post(`/api/files/${this.metadata.id}/mkdir`, {
            path: this.currentDirRelPath,
            name,
          })
          this.showSuccNotif('文件夹创建成功')
          this.$emit('refresh')
        } catch (error) {
          this.showFileOpError(error)
        }
      })
    },

    async measureFileActionsWidth () {
      await this.$nextTick()
      const el = this.$refs.fileActionsInner
      if (el) this.fileActionsWidth = el.scrollWidth
    },

    async toggleFileActions () {
      if (this.fileActionsExpanded) {
        this.exitSelectionMode()
        return
      }
      if (!this.fileOpsEnabled) return
      if (this.fileActionsWidth === 0) {
        await this.measureFileActionsWidth()
      }
      // 展开文件操作区即进入文件操作/多选状态
      this.fileActionsExpanded = true
      this.selectionMode = true
      this.selectedPaths = []
    },

    exitSelectionMode () {
      this.fileActionsExpanded = false
      this.selectionMode = false
      this.selectedPaths = []
      // 退出操作状态后重新测量普通态宽度（退出选择文案更长）
      this.measureFileActionsWidth()
    },

    clearSelection () {
      this.selectedPaths = []
    },

    isSelected (item) {
      return !!item && this.selectedPaths.indexOf(item.relPath) >= 0
    },

    toggleSelect (item) {
      if (!this.selectionMode || !item || !item.relPath) return
      const index = this.selectedPaths.indexOf(item.relPath)
      if (index >= 0) {
        this.selectedPaths.splice(index, 1)
      } else {
        this.selectedPaths.push(item.relPath)
      }
    },

    selectAll () {
      if (!this.selectionMode) return
      this.selectedPaths = this.fatherFolder
        .map(item => item.relPath)
        .filter(rel => typeof rel === 'string' && rel.length > 0)
    },

    toggleSelectAll () {
      if (!this.selectionMode) return
      if (this.allSelected) {
        this.selectedPaths = []
      } else {
        this.selectAll()
      }
    },

    pruneSelection () {
      if (!this.selectionMode) return
      const valid = new Set(this.fatherFolder.map(item => item.relPath).filter(rel => !!rel))
      this.selectedPaths = this.selectedPaths.filter(rel => valid.has(rel))
    },

    renameSelected () {
      if (!this.canRenameSelected) return
      this.promptRename(this.selectedItems[0])
    },

    openTargetDialogForPaths (paths, mode) {
      if (!this.fileOpsEnabled) return
      const sources = (paths || []).filter(path => typeof path === 'string' && path.length > 0)
      if (sources.length === 0) return
      this.targetSources = sources.slice()
      this.targetMode = mode
      this.targetDialogVisible = true
    },

    openTargetDialog (item, mode) {
      if (!item) return
      this.openTargetDialogForPaths([item.relPath], mode)
    },

    openBatchTargetDialog (mode) {
      this.openTargetDialogForPaths(this.selectedPaths, mode)
    },

    async onTargetSelected (targetRel) {
      const action = this.targetMode === 'move' ? 'move' : 'copy'
      const successMessage = this.targetMode === 'move' ? '移动完成' : '复制完成'
      try {
        const response = await this.$axios.post(`/api/files/${this.metadata.id}/${action}`, {
          paths: this.targetSources,
          target: targetRel,
        })
        this.notifyBatch(response.data, successMessage)
      } catch (error) {
        this.showFileOpError(error)
      }
    },

    confirmDelete (itemOrPaths) {
      if (!this.fileOpsEnabled) return
      const isBatch = Array.isArray(itemOrPaths)
      const paths = isBatch
        ? itemOrPaths.slice()
        : (itemOrPaths && itemOrPaths.relPath ? [itemOrPaths.relPath] : [])
      if (paths.length === 0) return

      const singleItem = isBatch ? null : itemOrPaths
      const message = isBatch
        ? `确定删除选中的 ${paths.length} 个项目吗？文件夹内的所有内容会一并删除，此操作不可撤销。`
        : (singleItem.type === 'folder'
          ? `确定删除文件夹「${singleItem.title}」及其内部所有内容吗？此操作不可撤销。`
          : `确定删除文件「${singleItem.title}」吗？此操作不可撤销。`)

      this.$q.dialog({
        title: '删除确认',
        message,
        cancel: { label: '取消', color: 'secondary' },
        ok: { label: '删除', color: 'negative' },
        persistent: true,
      }).onOk(async () => {
        try {
          const response = await this.$axios.post(`/api/files/${this.metadata.id}/delete`, {
            paths,
            recursive: true,
          })
          this.notifyBatch(response.data, '删除成功')
        } catch (error) {
          this.showFileOpError(error)
        }
      })
    },

    confirmDeleteSelected () {
      this.confirmDelete(this.selectedPaths.slice())
    },

    confirmGbk (paths) {
      if (!this.fileOpsEnabled) return
      const targets = Array.isArray(paths) ? paths.filter(path => typeof path === 'string' && path.length > 0) : []
      if (targets.length === 0) return
      const scopeText = targets.length > 1 ? `选中的 ${targets.length} 个项目` : '选中的文件/文件夹'
      this.$q.dialog({
        title: '修复 GBK 乱码',
        message: `该操作会重命名${scopeText}中的乱码文件名，正常名称会被跳过；执行后无法自动回退。下一步会先展示预览，请确认预览无误后再执行。`,
        cancel: { label: '取消', color: 'secondary' },
        ok: { label: '继续预览', color: 'warning' },
        persistent: true,
      }).onOk(() => {
        this.previewGbk(targets)
      })
    },

    async previewGbk (paths) {
      if (!this.fileOpsEnabled) return
      try {
        const response = await this.$axios.post(`/api/files/${this.metadata.id}/fix-gbk`, {
          paths,
          dryRun: true,
        })
        const data = response.data || {}
        const items = data.items || []
        if (items.length === 0) {
          this.showToast('没有检测到可修复的 GBK 乱码文件名')
          return
        }

        const okItems = items.filter(item => item.status === 'ok')
        const conflicts = items.filter(item => item.status === 'conflict')
        if (okItems.length === 0) {
          this.showWarnNotif(`检测到 ${items.length} 项，但都因目标重名无法自动修复`)
          return
        }

        const previewItems = okItems.slice(0, 30)
        let html = `<div class="text-body2 q-mb-sm">可修复 <b>${okItems.length}</b> 项`
        if (conflicts.length > 0) html += `，另有 <b>${conflicts.length}</b> 项因冲突将跳过`
        html += '。</div>'
        html += previewItems.map(item => (
          `<div class="q-py-xs"><span class="text-grey">${escapeHtml(item.from)}</span>` +
          ` → <span class="text-weight-medium">${escapeHtml(item.proposedName)}</span></div>`
        )).join('')
        if (okItems.length > previewItems.length) {
          html += `<div class="text-caption text-grey q-mt-sm">仅显示前 ${previewItems.length} 项，共 ${okItems.length} 项</div>`
        }
        if (conflicts.length > 0) {
          html += `<div class="text-caption text-negative q-mt-sm">冲突项（不会修改）：` +
            conflicts.slice(0, 5).map(item => escapeHtml(item.from)).join('、') +
            (conflicts.length > 5 ? '…' : '') + '</div>'
        }

        this.$q.dialog({
          title: 'GBK 乱码修复预览',
          message: html,
          html: true,
          cancel: { label: '取消', color: 'secondary' },
          ok: { label: `修复 ${okItems.length} 项`, color: 'warning' },
          persistent: true,
        }).onOk(async () => {
          try {
            const applied = await this.$axios.post(`/api/files/${this.metadata.id}/fix-gbk`, {
              paths,
              dryRun: false,
            })
            const appliedData = applied.data || {}
            if (appliedData.errors && appliedData.errors.length > 0) {
              this.showWarnNotif(`已修复 ${appliedData.applied || 0} 项，${appliedData.errors.length} 项失败：${appliedData.errors[0].error}`)
            } else {
              this.showSuccNotif(`已修复 ${appliedData.applied || 0} 项文件名`)
            }
            this.clearSelection()
            this.$emit('refresh')
          } catch (error) {
            this.showFileOpError(error)
          }
        })
      } catch (error) {
        this.showFileOpError(error)
      }
    },

    pickUpload () {
      if (!this.fileOpsEnabled) return
      if (this.$refs.uploadInput) this.$refs.uploadInput.click()
    },

    onUploadInputChange (event) {
      const input = event.target
      const files = input && input.files ? Array.from(input.files) : []
      if (input) input.value = ''
      if (files.length > 0) this.uploadFiles(files)
    },

    async uploadFiles (files) {
      if (!this.fileOpsEnabled) return
      if (!files || files.length === 0) return

      const form = new FormData()
      form.append('path', this.currentDirRelPath)
      files.forEach(file => form.append('files', file, file.name))

      this.uploading = true
      this.uploadProgress = 0
      try {
        const response = await this.$axios.post(`/api/files/${this.metadata.id}/upload`, form, {
          onUploadProgress: (event) => {
            if (event.total) this.uploadProgress = event.loaded / event.total
          },
        })
        const data = response.data || {}
        const saved = data.files || []
        const errors = data.errors || []
        if (errors.length > 0) {
          this.showWarnNotif(`已上传 ${saved.length} 个文件，${errors.length} 个失败：${errors[0].error}`)
        } else {
          this.showSuccNotif(`已上传 ${saved.length} 个文件到「${this.currentFolderLabel}」`)
        }
        this.$emit('refresh')
      } catch (error) {
        this.showFileOpError(error)
      } finally {
        this.uploading = false
        this.uploadProgress = 0
      }
    },

    hasFileDrag (event) {
      const dt = event.dataTransfer
      if (!dt || !dt.types) return false
      return Array.prototype.indexOf.call(dt.types, 'Files') !== -1
    },

    onDragEnter (event) {
      if (!this.fileOpsEnabled || !this.hasFileDrag(event)) return
      this.dragActive = true
    },

    onDragOver (event) {
      if (!this.fileOpsEnabled || !this.hasFileDrag(event)) return
      this.dragActive = true
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
    },

    onDragLeave (event) {
      if (!this.dragActive) return
      const related = event.relatedTarget
      if (!related || !this.$el.contains(related)) this.dragActive = false
    },

    onDrop (event) {
      this.dragActive = false
      if (!this.fileOpsEnabled) return
      const files = event.dataTransfer && event.dataTransfer.files
        ? Array.from(event.dataTransfer.files)
        : []
      if (files.length === 0) {
        this.showWarnNotif('没有检测到文件；暂不支持拖拽文件夹')
        return
      }
      this.uploadFiles(files)
    },

    /* ------------------------------ AI 翻译状态 ------------------------------ */

    async updateTreeAITaskStatus() {
      console.log("检查翻译进度")

      const tasks = await ServerApi.searchWorkTask(this.metadata.id);

      const [tree, status] = this.updateAiTranslateStatusToTracks(tasks, this.internalTree);
      this.internalTree = tree;
      this.sumAITaskStatus = status;
    },

    // return updated tree
    //
    updateAiTranslateStatusToTracks(tasks, tree) {
      // tree:
      // [
      //   {
      //     type: "folder",
      //     children: [
      //       {type: "audio", title: "audio1.mp3"},
      //       {type: "audio", title: "audio2.mp3"},
      //       {type: "audio", title: "audio3.mp3"},
      //     ]
      //   },
      //   {
      //     type: "folder",
      //     children: [
      //       { "type": "image", "title": "image1.jpg" },
      //     ]
      //   },
      //   {type: "audio", title: "audio4.mp3"},
      // ]


      function mergeStatus(statusList, isSuccessMoreImportant) {
        if (statusList.length == 0) return AILyricTaskStatus.NONE;
        const includeTranscripting = statusList.includes(AILyricTaskStatus.TRASCRIPTING);
        const includeSuccess = statusList.includes(AILyricTaskStatus.SUCCESS);
        const includeError = statusList.includes(AILyricTaskStatus.ERROR);
        const includePending = statusList.includes(AILyricTaskStatus.PENDING);

        if (includeTranscripting) return AILyricTaskStatus.TRASCRIPTING;
        else if (includePending) return AILyricTaskStatus.PENDING;
        else if (isSuccessMoreImportant) {
          // 对于单个音频文件的多个翻译任务，我们更在意是否有成功的任务
          if (includeSuccess) return AILyricTaskStatus.SUCCESS;
          else if (includeError) return AILyricTaskStatus.ERROR;
        } else {
          // 对于文件夹内多个音频的翻译状态，我们更在意是否有错误
          if (includeError) return AILyricTaskStatus.ERROR;
          else if (includeSuccess) return AILyricTaskStatus.SUCCESS;
        }

        // 兜底
        return AILyricTaskStatus.NONE;
      }

      const sumStatus = [];
      const treeUpdated = tree.map((node, index) => {
        const nodeTitle = basenameWithoutExt(node.title);
        switch(node.type) {
          case "folder": {
            const newNode = Object.assign({}, node);
            const [newChilldren, status] = this.updateAiTranslateStatusToTracks(tasks, node.children || []);
            sumStatus.push(status);
            newNode.status = status;
            newNode.children = newChilldren;
            return newNode;
          }

          case "audio": {
            const matchedTasks = tasks.filter((t) => audioLyricNameMatch(nodeTitle, t.fileName))
            const status = mergeStatus(matchedTasks.map(t => t.status), true);

            // hack status for debug
            // const status = index + 1;

            const newNode = Object.assign({}, node);
            newNode.tasks = matchedTasks;
            newNode.status = status;
            sumStatus.push(status);
            return newNode;
          }

          default:
            return Object.assign({ status: AILyricTaskStatus.NONE, tasks: [] }, node);
        }
      })

      return [treeUpdated, mergeStatus(sumStatus, false)];
    },

    async checkAITaskStatus() {
      const tasks = await ServerApi.searchWorkTask(this.workid);
      const [tree, status] = this.updateAiTranslateStatusToTracks(tasks, this.internalTree);
      this.internalTree = tree;
      this.sumAITaskStatus = status;
    },

    async enableIntervalCheckAITasks() {
      if (this.checkAITaskStatusIntervalId > 0) clearInterval(this.checkAITaskStatusIntervalId)
      console.log("定期检查ai歌词翻译进度")

      await this.updateTreeAITaskStatus();
      this.checkAITaskStatusIntervalId = setInterval(
        () => this.updateTreeAITaskStatus(),
        this.checkAITaskIntervalSeconds * 1000,
      )
    },

    disableIntervalCheckAITasks() {
      console.log("取消定期检查ai歌词翻译进度")
      clearInterval(this.checkAITaskStatusIntervalId)
      this.checkAITaskStatusIntervalId = 0;
    },
  },

  created() {
    this.updateTreeAITaskStatus = debounce(this.updateTreeAITaskStatus, 500); // ai进度检查防抖动2秒
  },

  mounted() {
    this.internalTree = this.tree;
    this.normalizePathOrInit();
    this.updateTreeAITaskStatus();
    this.measureFileActionsWidth();
  },

  beforeDestroy() {
    this.disableIntervalCheckAITasks();
  }
}
</script>

<style scoped>
.work-tree {
  position: relative;
}

.work-tree-file-actions {
  flex-wrap: nowrap;
}

.work-tree-actions-bar {
  display: inline-flex;
  align-items: center;
  height: 32px;
  min-height: 32px;
  background: #9e9e9e;
  border-radius: 8px;
  overflow: hidden;
}

.work-tree-actions-bar__expanded {
  position: relative;
  width: 0;
  height: 32px;
  overflow: hidden;
  transition: width 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.work-tree-actions-bar__expanded-inner {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  align-items: center;
  width: max-content;
  height: 32px;
  white-space: nowrap;
}

.work-tree-actions-bar__expanded-inner > * {
  flex-shrink: 0;
}

.work-tree-actions-bar__btn {
  height: 32px;
  min-height: 32px;
  border-radius: 0;
  white-space: nowrap;
}

.work-tree-actions-bar__separator {
  height: 18px;
  min-height: 18px;
  align-self: center;
  background: rgba(0, 0, 0, 0.24);
}

.work-tree-actions-bar__toggle {
  width: 40px;
  height: 32px;
  min-width: 40px;
  min-height: 32px;
  padding: 0;
  border-radius: 0;
}

.work-tree-actions-bar__toggle ::v-deep .q-btn__content {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.work-tree-actions-toggle__icons {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.work-tree-actions-bar--expanded .work-tree-actions-toggle__icons {
  transform: rotate(180deg);
}

.work-tree-actions-toggle__second {
  margin-left: -9px;
}

.work-tree-batch-reveal {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.work-tree-batch-reveal--open {
  grid-template-rows: 1fr;
}

.work-tree-batch-reveal__inner {
  min-height: 0;
  overflow: hidden;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.work-tree-batch-reveal--open .work-tree-batch-reveal__inner {
  opacity: 1;
}

.work-tree-item__avatar-content {
  display: flex;
  align-items: center;
  gap: 6px;
}

.work-tree-batch-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  padding: 8px 16px;
  color: #000000;
}

body.body--dark .work-tree-batch-bar {
  color: #ffffff;
}

.work-tree-batch-group {
  border-radius: 8px;
  overflow: hidden;
}

.work-tree-item--selected {
  background: rgba(25, 118, 210, 0.12);
}

body.body--dark .work-tree-item--selected {
  background: rgba(144, 202, 249, 0.16);
}


.work-tree-drop-overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 10;
  pointer-events: none;
  background: rgba(255, 255, 255, 0.92);
  border: 2px dashed var(--q-color-primary);
  border-radius: 6px;
}

body.body--dark .work-tree-drop-overlay {
  background: rgba(0, 0, 0, 0.78);
}
</style>
