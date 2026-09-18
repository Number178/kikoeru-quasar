<!--文件夹选择器：媒体库根路径不再手输，浏览后点选（本地=服务器目录，openlist=远程目录）-->
<template>
  <q-dialog v-model="show" @show="onShow">
    <q-card style="width: 640px; max-width: 92vw;">
      <q-card-section class="row items-center q-pb-xs">
        <q-icon name="folder_open" color="amber" size="1.5em" class="q-mr-sm" />
        <div class="text-subtitle1">
          {{ mode === 'openlist' ? '选择 OpenList 中的文件夹' : '选择服务器上的文件夹' }}
        </div>
        <q-space />
        <q-btn dense flat round icon="close" v-close-popup />
      </q-card-section>

      <q-card-section class="q-py-xs">
        <div class="row items-center q-gutter-xs no-wrap">
          <q-btn dense flat icon="arrow_upward" :disable="!parent || loading" @click="load(parent)">
            <q-tooltip>上一级</q-tooltip>
          </q-btn>

          <q-btn
            v-if="homePath"
            dense
            flat
            icon="home"
            :disable="loading"
            @click="load(homePath)"
          >
            <q-tooltip>{{ mode === 'openlist' ? '回到 OpenList 根目录' : '回到用户目录' }} {{ homePath }}</q-tooltip>
          </q-btn>

          <q-input dense outlined readonly class="col" :value="currentPath" label="当前路径">
            <template v-slot:append>
              <q-spinner v-if="loading" size="1.2em" color="primary" />
            </template>
          </q-input>
        </div>
      </q-card-section>

      <div v-if="notice" class="text-warning q-px-md q-pt-xs text-caption">
        <q-icon name="info" size="14px" class="q-mr-xs" />{{ notice }}
      </div>

      <q-separator />

      <q-scroll-area style="height: 320px;">
        <q-list dense>
          <q-item v-for="entry in entries" :key="entry.path" clickable v-ripple @click="load(entry.path)">
            <q-item-section avatar>
              <q-icon name="folder" color="amber" />
            </q-item-section>
            <q-item-section>{{ entry.name }}</q-item-section>
            <q-item-section side>
              <q-icon name="chevron_right" color="grey" />
            </q-item-section>
          </q-item>
        </q-list>

        <div v-if="error" class="text-negative q-pa-md">{{ error }}</div>
        <div v-else-if="!loading && entries.length === 0" class="text-grey q-pa-md">该文件夹下没有子文件夹</div>
      </q-scroll-area>

      <q-separator />

      <q-card-actions align="right">
        <q-btn flat label="取消" v-close-popup />
        <q-btn color="primary" label="选择此文件夹" :disable="!currentPath || !!error || loading" @click="confirm" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script>
export default {
  name: 'DirectoryPicker',

  props: {
    // v-model：是否显示
    value: {
      type: Boolean,
      default: false,
    },
    // 'local' 浏览服务器本机目录；'openlist' 浏览远程 OpenList 目录
    mode: {
      type: String,
      default: 'local',
    },
    // 打开时定位到的路径，空则用后端默认（本地=voiceWorkDefaultPath，远程=/）
    initialPath: {
      type: String,
      default: '',
    },
    // openlist 模式下的连接信息 { name, url, username, password }
    openlist: {
      type: Object,
      default: () => ({}),
    },
  },

  data () {
    return {
      show: this.value,
      currentPath: '',
      parent: null,
      home: '',
      entries: [],
      loading: false,
      error: '',
      notice: '',
    }
  },

  computed: {
    // home 按钮的目标：本地 = 用户主目录，openlist = 远程根目录。
    // 后端会通过 home 字段下发；老后端没有该字段时兜底（openlist 恒为 '/'），
    // 避免「后端没重启 → 按钮消失」这种前后端版本耦合。
    homePath () {
      if (this.home) return this.home
      return this.mode === 'openlist' ? '/' : ''
    },
  },

  watch: {
    value (val) {
      this.show = val
    },
    show (val) {
      this.$emit('input', val)
    },
  },

  methods: {
    onShow () {
      this.currentPath = ''
      this.parent = null
      this.entries = []
      this.error = ''
      this.notice = ''
      this.load(this.initialPath)
    },

    async load (targetPath) {
      this.loading = true
      this.error = ''
      try {
        const isRemote = this.mode === 'openlist'
        const response = await this.$axios.post(
          isRemote ? '/api/browse/openlist' : '/api/browse/local',
          isRemote
            ? { ...this.openlist, path: targetPath || '' }
            : { path: targetPath || '' }
        )
        this.currentPath = response.data.path
        this.parent = response.data.parent
        this.home = response.data.home || ''
        this.entries = response.data.entries || []
        this.notice = response.data.notice || ''
      } catch (err) {
        this.entries = []
        this.notice = ''
        this.error = (err.response && err.response.data && err.response.data.error) || err.message || '读取文件夹失败'
      } finally {
        this.loading = false
      }
    },

    confirm () {
      this.$emit('select', this.currentPath)
      this.show = false
    },
  },
}
</script>
