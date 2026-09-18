<!--作品文件扫描队列：作品进度（粗，蓝）/ 当前作品文件进度（细，橙）/ 正在处理的文件-->
<template>
  <!-- 从未扫描过（服务器启动后什么都没跑）时不显示；扫描中或扫描完成后都保留 -->
  <q-card v-if="status.busy || status.finishedWorks > 0" class="q-ma-md">
    <q-card-section class="row items-center q-pb-xs">
      <q-item-section avatar>
        <q-spinner-gears v-if="status.busy" color="primary" size="2em" />
        <q-icon v-else name="fact_check" color="grey" size="2em" />
      </q-item-section>

      <q-item-section>
        <q-item-label class="text-subtitle1">
          作品文件扫描队列
        </q-item-label>
        <q-item-label class="text-caption" :class="mutedClass">
          文件清单/mtime、字幕状态与音频时长一次扫完，队列逐个作品执行（作品内并发 {{ status.settings.concurrency }}）
        </q-item-label>
      </q-item-section>

      <q-item-section side class="row items-center q-gutter-md no-wrap">
        <span class="text-caption" :class="mutedClass">{{ stateLabel }}</span>
        <span v-if="status.queueLength > 0" class="text-caption" :class="mutedClass">排队 {{ status.queueLength }}</span>
        <q-btn
          v-if="status.bulk.running"
          dense
          flat
          color="negative"
          icon="stop"
          label="取消批量扫描"
          @click="cancelBulkScan"
        />
      </q-item-section>
    </q-card-section>

    <q-separator />

    <q-card-section class="q-py-sm">
      <template v-if="status.current">
        <!-- 当前作品 -->
        <div class="row items-center q-gutter-xs q-mb-md">
          <router-link :to="`/work/${status.current.id}`" class="text-primary text-weight-medium">
            {{ status.current.code }}
          </router-link>
          <span class="ellipsis">{{ status.current.title }}</span>
          <span class="text-caption" :class="subtleClass">· {{ phaseLabel(status.current.phase) }} · {{ reasonLabel(status.current.reason) }}</span>
        </div>

        <!-- 作品纬度：粗进度条 -->
        <div class="row items-center">
          <span class="text-caption" :class="mutedClass">{{ workProgressLabel }}</span>
          <q-space />
          <span class="text-caption" :class="mutedClass">
            {{ workDone }} / {{ workTotal }} 个作品
            <template v-if="status.bulk.failed > 0">（失败 {{ status.bulk.failed }}）</template>
          </span>
        </div>
        <q-linear-progress
          class="q-mt-xs"
          size="22px"
          rounded
          :value="workProgressValue"
          color="primary"
          track-color="grey-4"
        />

        <!-- 当前作品内文件：细进度条 + 正在处理的文件 -->
        <div class="row items-center q-mt-md">
          <span class="text-caption" :class="mutedClass">
            当前作品文件
            <span class="q-ml-xs text-weight-medium">{{ status.current.code }}</span>
          </span>
          <q-space />
          <span class="text-caption" :class="mutedClass">
            <template v-if="status.current.filesTotal > 0">
              {{ status.current.filesDone }} / {{ status.current.filesTotal }} 个文件
              （成功 {{ status.current.succeeded }}<template v-if="status.current.failed > 0">，失败 {{ status.current.failed }}</template>）
            </template>
            <template v-else>枚举文件中…</template>
          </span>
        </div>
        <q-linear-progress
          class="q-mt-xs"
          size="6px"
          rounded
          :value="fileProgressValue"
          color="orange"
          track-color="grey-4"
        />
        <div class="text-caption ellipsis q-mt-xs" :class="mutedClass">
          <q-icon name="description" size="14px" class="q-mr-xs" />
          {{ status.current.currentFile || (status.current.filesTotal > 0 ? '（准备下一个文件）' : '（正在枚举作品内的文件）') }}
        </div>
      </template>

      <!-- 队列空闲：显示上一次扫描的结果 -->
      <template v-else>
        <div v-if="lastFinished" class="row items-center q-gutter-xs q-mb-xs">
          <router-link :to="`/work/${lastFinished.id}`" class="text-primary text-weight-medium">
            {{ lastFinished.code }}
          </router-link>
          <span class="ellipsis">{{ lastFinished.title }}</span>
          <span class="text-caption" :class="subtleClass">· {{ reasonLabel(lastFinished.reason) }}</span>
        </div>
        <div v-if="lastFinished" class="text-caption" :class="mutedClass">
          <template v-if="lastFinished.scanned > 0">
            探测 {{ lastFinished.scanned }} 个文件时长，成功 {{ lastFinished.succeeded }}，失败 {{ lastFinished.failed }}，耗时 {{ formatDuration(lastFinished.durationMs) }}
          </template>
          <template v-else>{{ lastFinished.note || '文件信息已更新，无需补扫时长' }}</template>
          · {{ formatClock(lastFinished.finishedAt) }}
        </div>
        <div v-if="status.lastBulk" class="text-caption q-mt-xs" :class="mutedClass">
          上次批量扫描：{{ status.lastBulk.cancelled ? '已取消' : '已完成' }}，共处理 {{ status.lastBulk.done }}/{{ status.lastBulk.total }} 个作品，失败 {{ status.lastBulk.failed }} 个 · {{ formatClock(status.lastBulk.finishedAt) }}
        </div>
      </template>
    </q-card-section>
  </q-card>
</template>

<script>
const REASON_LABELS = {
  'import': '入库自动扫描',
  'library-scan': '扫描作品内文件变化',
  'tracks-query': '打开作品时发现缺时长',
  'manual-rescan': '手动重新扫描',
  'gbk-fix': '修复文件名乱码',
  'unknown': '未知来源',
}

const PHASE_LABELS = {
  'listing': '枚举文件',
  'probing': '探测时长',
  'writing': '写入记录',
}

const POLL_INTERVAL_MS = 2000

function emptyStatus () {
  return {
    busy: false,
    queueLength: 0,
    finishedWorks: 0,
    lastBulk: null,
    current: null,
    pending: [],
    recent: [],
    totals: { processed: 0, succeeded: 0, failed: 0 },
    bulk: { running: false, total: 0, done: 0, remaining: 0, failed: 0, cancelled: false, startedAt: null },
    logs: [],
    settings: { concurrency: 1 },
  }
}

export default {
  name: 'WorkScanQueueStatus',

  data () {
    return {
      status: emptyStatus(),
      timer: null,
    }
  },

  computed: {
    // 说明性文字：暗色主题下 Quasar 的 caption/grey-8 是深色，几乎看不清，统一改为主题感知颜色
    mutedClass () {
      return this.$q.dark.isActive ? 'text-grey-5' : 'text-grey-8'
    },

    subtleClass () {
      return this.$q.dark.isActive ? 'text-grey-6' : 'text-grey-7'
    },

    stateLabel () {
      if (this.status.bulk.running) return '批量扫描中'
      return this.status.busy ? '扫描中' : '空闲'
    },

    // 上一次完成的扫描（用于空闲时展示结果）
    lastFinished () {
      return this.status.recent && this.status.recent.length > 0 ? this.status.recent[0] : null
    },

    // 作品纬度（粗进度条）：批量扫描用批量进度；单作品扫描时就是队列里的这些作品
    workTotal () {
      if (this.status.bulk.running) return this.status.bulk.total
      return (this.status.current ? 1 : 0) + this.status.pending.length
    },

    workDone () {
      return this.status.bulk.running ? this.status.bulk.done : 0
    },

    workProgressLabel () {
      return this.status.bulk.running ? '作品进度（本次批量扫描）' : '作品进度（本次队列）'
    },

    workProgressValue () {
      if (!this.workTotal) return 0
      return Math.min(1, this.workDone / this.workTotal)
    },

    // 当前作品内的文件进度（细进度条）
    fileProgressValue () {
      const cur = this.status.current
      if (!cur || !cur.filesTotal) return 0
      return Math.min(1, cur.filesDone / cur.filesTotal)
    },

  },

  methods: {
    reasonLabel (reason) {
      return REASON_LABELS[reason] || REASON_LABELS['unknown']
    },

    phaseLabel (phase) {
      return PHASE_LABELS[phase] || '扫描中'
    },

    formatDuration (ms) {
      if (typeof ms !== 'number' || isNaN(ms)) return '-'
      if (ms < 1000) return `${Math.round(ms)}ms`
      const seconds = ms / 1000
      if (seconds < 60) return `${seconds.toFixed(1)}s`
      const minutes = Math.floor(seconds / 60)
      return `${minutes}m${Math.round(seconds % 60)}s`
    },

    formatClock (timestamp) {
      if (!timestamp) return '-'
      const d = new Date(timestamp)
      const pad = (n) => `${n}`.padStart(2, '0')
      return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
    },

    cancelBulkScan () {
      // 与扫描页顶部「终止扫描进程」同一事件：摘掉队列中剩余的批量作品
      this.$socket.emit('KILL_SCAN_PROCESS')
    },

    async fetchStatus () {
      // 页面不可见时跳过请求，避免后台标签页一直轮询
      if (typeof document !== 'undefined' && document.hidden) return
      try {
        const response = await this.$axios.get('/api/scan/work-queue')
        this.status = response.data
      } catch (err) {
        // 读取失败（例如未登录）静默忽略
      }
    },
  },

  mounted () {
    this.fetchStatus()
    this.timer = setInterval(this.fetchStatus, POLL_INTERVAL_MS)
    document.addEventListener('visibilitychange', this.fetchStatus)
  },

  beforeDestroy () {
    if (this.timer) clearInterval(this.timer)
    document.removeEventListener('visibilitychange', this.fetchStatus)
  },
}
</script>
