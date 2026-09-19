<template>
  <div>
    <q-card class="q-ma-md">
      <q-form @submit="onSubmitRootFolder">
        <q-toolbar>
          <q-toolbar-title>{{ editingIndex >= 0 ? `编辑媒体库：${rootFolder.name || ''}` : '添加新媒体库' }}</q-toolbar-title>
        </q-toolbar>

        <div class="q-pa-sm">
          <q-btn-toggle
            v-model="rootFolder.type"
            spread
            no-caps
            toggle-color="primary"
            class="q-mb-sm"
            :options="[
              { label: '本地文件夹', value: 'local' },
              { label: 'OpenList 远程库', value: 'openlist' }
            ]"
          />

          <q-input
            outlined
            dense
            v-model="rootFolder.name"
            required
            lazy-rules
            :rules="[val => !isNameTaken(val) || '该别名已存在，库别名不能重复']"
            label="媒体库别名"
            hint="数据库中以此别名记录作品属于哪个媒体库，请勿随意修改"
          />

          <!--
            本地 / OpenList 两组字段都在 q-input 之间切换，必须给每个字段唯一 key：
            否则 Vue 会复用同一个 q-input 实例，本地「绝对路径」的文件夹浏览按钮（append 插槽）
            会被带到 OpenList 的「地址」字段上（切回本地时也可能丢按钮）。
          -->
          <template v-if="rootFolder.type === 'local'">
            <q-input
              outlined
              dense
              v-model="rootFolder.path"
              :key="'root-folder-path'"
              required
              lazy-rules
              :rules="[val => !isPathTaken(val) || '该路径已存在，文件夹路径不能重复']"
              label="绝对路径"
              hint="点左侧文件夹图标浏览服务器目录并选择，无需手动输入"
            >
              <template v-slot:prepend>
                <q-btn dense flat round color="primary" icon="folder_open" @click="openPicker('local')">
                  <q-tooltip>浏览服务器上的文件夹</q-tooltip>
                </q-btn>
              </template>
            </q-input>
          </template>

          <template v-else>
            <q-input
              outlined
              dense
              v-model="rootFolder.url"
              :key="'openlist-url'"
              required
              label="OpenList 地址"
              placeholder="http://192.168.1.10:5244"
            />
            <q-input
              outlined
              dense
              v-model="rootFolder.username"
              :key="'openlist-username'"
              label="用户名"
            />
            <q-input
              outlined
              dense
              v-model="rootFolder.password"
              :key="'openlist-password'"
              :type="showPassword ? 'text' : 'password'"
              label="密码"
              hint="以明文保存在 config.json 中"
            >
              <template v-slot:append>
                <q-icon
                  :name="showPassword ? 'visibility_off' : 'visibility'"
                  class="cursor-pointer"
                  @click="showPassword = !showPassword"
                />
              </template>
            </q-input>
            <q-input
              outlined
              dense
              v-model="rootFolder.basePath"
              :key="'openlist-base-path'"
              required
              label="媒体库在 OpenList 中的根路径"
              placeholder="/baidupan/VoiceWork"
              :hint="rootFolder.url
                ? '点左侧文件夹图标浏览 OpenList 目录并选择（用上面的地址与账号登录）'
                : '请先填写上面的 OpenList 地址、用户名与密码，再点左侧文件夹图标浏览选择'"
            >
              <template v-slot:prepend>
                <q-btn dense flat round color="primary" icon="folder_open" :disable="!rootFolder.url" @click="openPicker('openlist')">
                  <q-tooltip>{{ rootFolder.url ? '浏览 OpenList 中的文件夹' : '请先填写 OpenList 地址' }}</q-tooltip>
                </q-btn>
              </template>
            </q-input>
            <q-input
              outlined
              dense
              v-model.number="rootFolder.rawUrlCacheTtlMinutes"
              :key="'openlist-ttl'"
              type="number"
              label="直链缓存时长（分钟）"
              hint="默认 60 分钟。越大越省网盘请求配额，越小越不容易遇到直链过期"
            />
            <div class="text-caption text-grey q-mb-sm">
              远程媒体库为只读：不支持文件监听，新增作品必须手动扫描入库；转码会从网盘完整下载音频，消耗服务器带宽。
            </div>
          </template>

          <!-- 提交时检查目录是否存在；不存在才弹一个告警窗（见 onSubmitRootFolder / confirmSaveWithMissingPath） -->
          <div v-if="pathChecking" class="text-caption q-mb-sm" :class="mutedTextClass">
            <q-spinner size="1em" class="q-mr-xs" />正在检查目录是否存在…
          </div>

          <div class="row justify-end q-gutter-sm">
            <q-btn v-if="editingIndex >= 0" flat color="grey" label="取消" @click="cancelEdit()" />
            <q-btn type="submit" color="primary" :label="editingIndex >= 0 ? '保存修改' : '添加'" />
          </div>
        </div>
      </q-form>
    </q-card>

    <!-- 文件夹选择器：本地路径 / OpenList 根路径都通过浏览点选 -->
    <DirectoryPicker
      v-model="picker.show"
      :mode="picker.mode"
      :initial-path="picker.mode === 'openlist' ? rootFolder.basePath : rootFolder.path"
      :openlist="openlistCredentials"
      @select="onPickFolder"
    />

    <q-form @submit="onSubmit">
      <!-- 编辑某个媒体库时不再显示列表，避免误点其它行的编辑/删除 -->
      <q-card class="q-ma-md" v-show="config.rootFolders.length && editingIndex < 0">
        <q-toolbar>
          <q-toolbar-title>媒体库列表</q-toolbar-title>
        </q-toolbar>

        <q-list>
          <q-item v-for="rootFolder, index in config.rootFolders" :key="rootFolder.name">
            <q-item-section avatar>
              <q-icon :color="isRemote(rootFolder) ? 'blue' : 'amber'" :name="isRemote(rootFolder) ? 'cloud' : 'folder'" />
            </q-item-section>

            <q-item-section>
              <q-item-label>
                {{rootFolder.name}}
                <q-badge v-if="isRemote(rootFolder)" color="blue" class="q-ml-sm">远程</q-badge>
              </q-item-label>
              <q-item-label caption v-if="isRemote(rootFolder)">
                {{rootFolder.url}}{{rootFolder.basePath}}
              </q-item-label>
              <q-item-label caption v-else>{{rootFolder.path}}</q-item-label>
            </q-item-section>

            <q-item-section side>
              <div class="row no-wrap items-center">
                <q-btn dense flat round color="primary" icon="edit" @click="editRootFolder(index)">
                  <q-tooltip>编辑这个媒体库</q-tooltip>
                </q-btn>
                <q-btn dense flat round color="red" icon="delete" @click="removeFromRootFolders(index)">
                  <q-tooltip>删除这个媒体库</q-tooltip>
                </q-btn>
              </div>
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>

      <q-card class="q-ma-md">
        <q-toolbar>
          <q-toolbar-title>封面文件夹路径</q-toolbar-title>
        </q-toolbar>

        <div v-if="config.coverUseDefaultPath" class="q-pa-md">已指定为默认路径，即程序所在位置下的covers文件夹。如需修改，请前往高级设置并取消“封面使用默认路径”。</div>
        <q-input v-else outlined dense required v-model="config.coverFolderDir" class="q-pa-sm" />
      </q-card>

      <div class="q-ma-lg row justify-end">
        <q-btn :loading="loading" label="保存" type="submit" color="primary" />
      </div>
    </q-form>
  </div>
</template>

<script>
import NotifyMixin from '../../mixins/Notification.js'
import DirectoryPicker from '../../components/DirectoryPicker.vue'

const DEFAULT_RAW_URL_TTL_MINUTES = 60

export default {
  name: 'Folders',

  mixins: [NotifyMixin],

  components: {
    DirectoryPicker,
  },

  data () {
    return {
      config: {
        rootFolders: []
      },
      rootFolder: this.emptyRootFolder(),
      showPassword: false,
      loading: false,
      // 文件夹选择器：show 控制显隐，mode 决定本地/远程
      picker: {
        show: false,
        mode: 'local'
      },
      // >= 0 表示正在编辑列表里的这一项；-1 表示新增
      editingIndex: -1,
      // 目录存在性检查（新增、编辑都要检查）
      pathChecking: false,
      pathWarning: ''
    }
  },

  computed: {
    hasRemoteRootFolder () {
      return (this.config.rootFolders || []).some(rf => this.isRemote(rf))
    },

    mutedTextClass () {
      return this.$q.dark.isActive ? 'text-grey-5' : 'text-grey-8'
    },

    // 传给选择器的 OpenList 连接信息（编辑已有库时密码是脱敏占位符，后端会回填）
    openlistCredentials () {
      return {
        name: this.rootFolder.name,
        url: this.rootFolder.url,
        username: this.rootFolder.username,
        password: this.rootFolder.password
      }
    }
  },

  methods: {
    emptyRootFolder () {
      return {
        type: 'local',
        name: '',
        path: '',
        url: '',
        basePath: '',
        username: '',
        password: '',
        rawUrlCacheTtlMinutes: DEFAULT_RAW_URL_TTL_MINUTES
      }
    },

    isRemote (rootFolder) {
      return rootFolder && rootFolder.type === 'openlist'
    },

    // 别名 / 路径去重：编辑时要排除自己
    isNameTaken (name) {
      return this.config.rootFolders.some((rf, index) => rf.name === name && index !== this.editingIndex)
    },

    isPathTaken (path) {
      return this.config.rootFolders.some((rf, index) => rf.type !== 'openlist' && rf.path === path && index !== this.editingIndex)
    },

    // 编辑列表中的某一项：把配置读进表单
    editRootFolder (index) {
      const rf = this.config.rootFolders[index]
      if (!rf) return

      this.editingIndex = index
      this.pathWarning = ''
      this.showPassword = false
      this.rootFolder = {
        type: this.isRemote(rf) ? 'openlist' : 'local',
        name: rf.name || '',
        path: rf.path || '',
        url: rf.url || '',
        basePath: rf.basePath || '',
        username: rf.username || '',
        // 后端读取时密码已脱敏为占位符，原样提交即可（后端会回填真实密码）
        password: rf.password || '',
        rawUrlCacheTtlMinutes: rf.rawUrlCacheTtlMs
          ? Math.round(rf.rawUrlCacheTtlMs / 60000)
          : DEFAULT_RAW_URL_TTL_MINUTES
      }
    },

    cancelEdit () {
      this.editingIndex = -1
      this.pathWarning = ''
      this.rootFolder = this.emptyRootFolder()
      this.rootFolder.path = this.config.voiceWorkDefaultPath || ''
    },

    // 检查当前表单里的目录是否存在（本地=服务器目录，openlist=远程目录）
    // 检查当前表单里的目录是否存在（只在点「添加 / 保存修改」时调用，避免边填边弹窗）
    async checkPath () {
      const rf = this.rootFolder
      const targetPath = rf.type === 'openlist' ? (rf.basePath || '').trim() : (rf.path || '').trim()

      if (!targetPath) {
        this.pathWarning = ''
        return true
      }
      if (rf.type === 'openlist' && !rf.url) {
        this.pathWarning = ''
        return true
      }

      this.pathChecking = true
      try {
        const response = await this.$axios.post('/api/browse/check', {
          mode: rf.type,
          path: targetPath,
          name: rf.name,
          url: rf.url,
          username: rf.username,
          password: rf.password
        })
        if (response.data.ok) {
          this.pathWarning = ''
          return true
        }
        this.pathWarning = response.data.error || '目录不存在'
        return false
      } catch (err) {
        const status = err.response && err.response.status
        const serverError = err.response && err.response.data && err.response.data.error

        // 后端没有这个接口（老版本未重启）时不能误报「目录不存在」，也不该拦着保存
        if (status === 404) {
          console.warn('[Folders] 后端没有 /api/browse/check 接口（可能是后端未更新/未重启），跳过目录存在性检查')
          this.pathWarning = ''
          return true
        }

        // 其它失败（网络异常、服务端错误）同样不当作「目录不存在」，也不拦保存
        this.pathWarning = serverError || `检查目录失败：${err.message || err}`
        return true
      } finally {
        this.pathChecking = false
      }
    },

    // 目录不存在时的告警弹窗（添加与编辑都只在提交这一步弹，且只弹这一个）
    confirmSaveWithMissingPath () {
      return new Promise((resolve) => {
        this.$q.dialog({
          title: '目录不存在',
          message: `${this.pathWarning}\n\n保存后扫描会跳过这个媒体库，仍要保存吗？`,
          ok: { label: '仍然保存', color: 'primary' },
          cancel: { label: '取消', flat: true, color: 'grey' },
          persistent: true
        })
          .onOk(() => resolve(true))
          .onCancel(() => resolve(false))
          .onDismiss(() => resolve(false))
      })
    },

    openPicker (mode) {
      this.picker.mode = mode
      this.picker.show = true
    },

    onPickFolder (path) {
      if (!path) return
      if (this.picker.mode === 'openlist') this.rootFolder.basePath = path
      else this.rootFolder.path = path
    },

    requestConfig () {
      this.$axios.get('/api/config/admin')
        .then((response) => {
          this.config = response.data.config
          this.rootFolder.path = response.data.config.voiceWorkDefaultPath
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
        })
    },

    onSubmit () {
      this.loading = true
      this.$axios.put('/api/config/admin', {
        config: this.config
      })
        .then((response) => {
          this.showSuccNotif(response.data.message)
          this.loading = false
        })
        .catch((error) => {
          this.loading = false
          if (error.response) {
            // 请求已发出，但服务器响应的状态码不在 2xx 范围内
            this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
          } else {
            this.showErrNotif(error.message || error)
          }
        })
    },

    async onSubmitRootFolder () {
      const rf = this.rootFolder
      let entry

      if (rf.type === 'openlist') {
        if (!rf.name || !rf.url || !rf.basePath) return
        entry = {
          name: rf.name,
          type: 'openlist',
          url: rf.url,
          basePath: rf.basePath,
          username: rf.username || undefined,
          password: rf.password || undefined,
          rawUrlCacheTtlMs: (Number(rf.rawUrlCacheTtlMinutes) > 0 ? Number(rf.rawUrlCacheTtlMinutes) : DEFAULT_RAW_URL_TTL_MINUTES) * 60000
        }
      } else {
        if (!rf.name || !rf.path) return
        entry = {
          name: rf.name,
          type: 'local',
          path: rf.path
        }
      }

      // 只在提交时检查一次目录是否存在；不存在则弹一个告警窗
      const pathOk = await this.checkPath()
      if (!pathOk) {
        const proceed = await this.confirmSaveWithMissingPath()
        if (!proceed) return
      }

      const defaultPath = rf.type === 'openlist' ? this.config.voiceWorkDefaultPath : rf.path

      if (this.editingIndex >= 0) {
        this.config.rootFolders.splice(this.editingIndex, 1, entry)
        this.editingIndex = -1
      } else {
        this.config.rootFolders.push(entry)
      }

      this.pathWarning = ''
      this.rootFolder = this.emptyRootFolder()
      this.rootFolder.path = defaultPath
      this.onSubmit()
    },

    removeFromRootFolders (index) {
      this.config.rootFolders.splice(index, 1)
      this.onSubmit()
    },
  },

  created () {
    this.requestConfig()
  }
}
</script>
