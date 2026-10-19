<template>
  <div>
    <!-- 扫描范围：勾选本次要扫描的媒体库（默认全选），下面的按钮只对勾选的媒体库生效 -->
    <q-card v-if="config.rootFolders.length > 0" class="q-ma-md">
      <q-card-section class="q-py-sm">
        <div class="row items-center">
          <span class="text-subtitle2 q-mr-sm">扫描范围（媒体库）</span>
          <q-btn
            dense
            flat
            no-caps
            color="primary"
            :label="allRootFoldersSelected ? '全不选' : '全选'"
            @click="toggleAllRootFolders()"
          />
          <q-space />
          <span class="text-caption" :class="mutedTextClass">
            {{ selectedRootFolders.length === 0
              ? '未选择任何媒体库'
              : (allRootFoldersSelected ? '全部媒体库' : `已选 ${selectedRootFolders.length} / ${config.rootFolders.length} 个`) }}
          </span>
        </div>

        <div class="row items-center">
          <q-checkbox
            v-for="rf in config.rootFolders"
            :key="rf.name"
            dense
            class="q-mr-md"
            v-model="selectedRootFolders"
            :val="rf.name"
            :label="rf.name + (isRemoteRootFolder(rf) ? '（远程）' : '')"
          />
        </div>
      </q-card-section>
    </q-card>

    <div class="row q-ma-sm">
      <div v-if="state === 'running'" class="col-xs-12 col-sm-12 row q-pa-sm">
        <q-btn
          class="col"
          color="negative"
          label="终止扫描进程"
          :disable="state !== 'running' || !(loggedIn || $socket.connected)"
          @click="killScanProceess()"
        />
      </div>

      <div class="col-xs-6 col-sm-4 row q-pa-sm">
        <q-btn
          class="col"
          color="teal"
          label="扫描本地音声库"
          :disable="state === 'running' || !(loggedIn || $socket.connected)"
          @click="performScan()"
        />
      </div>

      <div class="col-xs-6 col-sm-4 row q-pa-sm">
        <q-btn
          class="col"
          color="teal"
          label="刷新音声库信息"
          :disable="state === 'running' || !(loggedIn || $socket.connected)"
          @click="performUpdate()"
        />
      </div>

      <div class="col-xs-6 col-sm-4 row q-pa-sm">
        <q-btn
          class="col"
          color="teal"
          label="扫描作品内文件变化"
          :disable="state === 'running' || !(loggedIn || $socket.connected)"
          @click="performWorkFileScan()"
        />
      </div>

      <div class="col-xs-6 col-sm-4 row q-pa-sm">
        <q-btn
          class="col"
          color="teal"
          label="扫描缺失封面"
          :disable="state === 'running' || !(loggedIn || $socket.connected)"
          @click="performCoverScan()"
        />
      </div>

      <div class="col-xs-6 col-sm-4 row q-pa-sm">
        <q-btn
          class="col"
          color="deep-orange"
          label="清理失效作品数据"
          :disable="state === 'running' || !(loggedIn || $socket.connected)"
          @click="performCleanup()"
        />
      </div>

      <!-- 所属媒体库已不存在的作品：它们不在上面的勾选框里，清理时要单独确认 -->
      <div v-if="orphanWorkTotal > 0" class="col-xs-12 q-px-sm q-pb-sm text-caption" :class="mutedTextClass">
        另有 {{ orphanWorkTotal }} 个作品所属的媒体库已不存在（{{ orphanLibraryNames }}），它们不在上面的勾选框里；点「清理失效作品数据」时会单独询问是否一并清理。
      </div>
    </div>

    <!-- 作品文件扫描队列：文件清单/mtime、字幕状态与音频时长一起扫，逐个作品执行 -->
    <WorkScanQueueStatus />

    <q-card v-show="state" class="q-ma-md">
      <q-expansion-item expand-separator>
        <template v-slot:header>
          <q-item-section avatar>
            <q-spinner-gears v-if="state === 'running'" color="primary" size="2em" />
            <q-icon v-else-if="state === 'finished'" name="done" color="positive" size="2em" />
            <q-icon v-else-if="state === 'error'" name="bug_report" color="red" size="2em" />
          </q-item-section>

          <q-item-section>
            <q-item-label v-if="allLogs.length > 1" class="ellipsis">{{allLogs[allLogs.length - 2].message}}</q-item-label>
            <q-item-label v-if="allLogs.length > 0" class="ellipsis">{{allLogs[allLogs.length - 1].message}}</q-item-label>
          </q-item-section>
        </template>
        
        <q-scroll-area style="height: 256px;" class="bg-dark text-white q-pa-md">
          <div v-for="(log, index) in allLogs" :key="index" >
            <span :class="textColorOnLevel(log.level)">➜ {{log.message}}</span>
          </div>
        </q-scroll-area>
        <div v-if="logsTruncated" class="text-caption q-pa-sm" :class="mutedTextClass">
          日志较多，仅显示最近约 {{ logDisplayLimit }} 条；完整统计以扫描结束汇总为准。
        </div>
      </q-expansion-item>
    </q-card>

    <q-card v-show="(tasks.length > 0) || (failedTasks.length > 0)" class="q-ma-md">
      <q-tabs
        v-model="tab"
        dense
        inline-label
        class="text-grey"
        active-color="white"
        active-bg-color="brown"
        indicator-color="yellow"
        align="justify"
        narrow-indicator
      >
        <q-tab name="tasks" icon="hourglass_full" label="处理中">
          <q-badge v-show="tasks.length > 0" color="primary" floating>{{tasks.length}}</q-badge>
        </q-tab>
        <q-tab name="failedTasks" icon="error_outline" label="处理失败">
          <q-badge v-show="failedTasks.length > 0" color="red" floating>{{failedTasks.length}}</q-badge>
        </q-tab>
      </q-tabs>

      <q-separator />

      <q-tab-panels v-model="tab" animated>
        <q-tab-panel name="tasks" class="q-pa-none">
          <q-virtual-scroll
            separator
            style="max-height: 313px;"
            :items="tasks"
            :virtual-scroll-item-size="52"
          >
            <template v-slot="{ item, index }">
              <q-expansion-item expand-separator :key="index">
                <template v-slot:header>
                  <q-item-section avatar>
                    <q-spinner-hourglass color="primary" size="2em" />
                  </q-item-section>

                  <q-item-section>
                    <q-item-label v-if="item.logs.length > 0" class="ellipsis">{{item.logs[item.logs.length - 1].message}}</q-item-label>
                    <q-item-label caption>{{`${item.rjcode}`}}</q-item-label>
                  </q-item-section>
                </template>
                
                <q-card>
                  <q-card-section class="bg-dark text-white">
                    <div v-for="(log, index) in item.logs" :key="index">
                      <span :class="textColorOnLevel(log.level)">➜ {{log.message}}</span>
                    </div>
                  </q-card-section>
                </q-card>
              </q-expansion-item>
            </template>
          </q-virtual-scroll>
        </q-tab-panel>

        <q-tab-panel name="failedTasks" class="q-pa-none">
          <q-virtual-scroll
            separator
            style="max-height: 313px;"
            :items="failedTasks"
            :virtual-scroll-item-size="52"
          >
            <template v-slot="{ item, index }">
              <q-expansion-item
                expand-separator
                :key="index"
                expand-icon-class="text-white"
                header-class="bg-negative"
              >
                <template v-slot:header>
                  <q-item-section avatar>
                    <q-icon name="bug_report" color="white" size="2em" />
                  </q-item-section>

                  <q-item-section>
                    <q-item-label class="text-white ellipsis" >
                      {{item.logs.length > 0 ? item.logs[item.logs.length - 1].message : item.rjcode}}
                    </q-item-label>

                    <q-item-label caption class="text-white">
                      {{`${item.rjcode}`}}
                    </q-item-label>
                  </q-item-section>
                </template>
                
                <q-card>
                  <q-card-section class="bg-dark text-white">
                    <div v-for="(log, index) in item.logs" :key="index">
                      <span :class="textColorOnLevel(log.level)">➜ {{log.message}}</span>
                    </div>
                  </q-card-section>
                </q-card>
              </q-expansion-item>
              
            </template>
          </q-virtual-scroll>
        </q-tab-panel>
      </q-tab-panels>
    </q-card>
  </div>
</template>

<script>
import NotifyMixin from '../../mixins/Notification.js'
import WorkScanQueueStatus from '../../components/WorkScanQueueStatus.vue'

// 后端已改为增量推送（append/removed）；这里再做一层上限，避免长时间扫描把浏览器内存和 DOM 撑爆。
// 与 kikoeru-express 的 scannerLogger 上限保持一致。
const MAX_MAIN_LOGS = 1000
const MAX_RESULTS = 1000
const MAX_FAILED_TASKS = 200
const MAX_TASK_LOGS = 100

function appendCapped (list, items, max) {
  if (!Array.isArray(items) || items.length === 0) return list
  const merged = list.concat(items)
  return merged.length > max ? merged.slice(merged.length - max) : merged
}

function normalizeTask (task) {
  const logs = Array.isArray(task && task.logs) ? task.logs : []
  return {
    rjcode: task && task.rjcode,
    result: task && task.result,
    logs: logs.length > MAX_TASK_LOGS ? logs.slice(logs.length - MAX_TASK_LOGS) : logs,
  }
}

function normalizeTasks (tasks) {
  return (Array.isArray(tasks) ? tasks : []).map(normalizeTask)
}

export default {
  name: 'Scanner',

  mixins: [NotifyMixin],

  components: {
    WorkScanQueueStatus,
  },

  data () {
    return {
      tab: 'tasks',
      state: null, // ['running', 'finished', 'error']
      loggedIn: false,
      tasks: [], // 正在处理中的并行任务
      failedTasks: [], // 处理失败的任务
      mainLogs: [],
      results: [],
      config: { rootFolders: [] },
      // 本次扫描限定哪些媒体库（空数组 = 不限制，即全部）
      selectedRootFolders: [],
      // 所属媒体库已不存在的作品（root_folder 不在配置里）：数量与来源库名
      orphanWorkTotal: 0,
      orphanLibraries: [],
      // 仅用于提示「日志已截断」，与 appendCapped 的上限一致
      logDisplayLimit: MAX_MAIN_LOGS + MAX_RESULTS
    }
  },

  sockets: {
    // 增量协议（对应服务器能力 GET /api/caniuse?apiName=scan_log_delta）：
    //   新增/更新任务 → { tasks: [task], append: true }
    //   删除任务     → { tasks: [], removed: [rjcode] }
    // 兼容旧后端：没有 append/removed 时仍按整包替换处理。
    SCAN_TASKS (payload) {
      payload = payload || {}
      const hasRemoved = Array.isArray(payload.removed) && payload.removed.length > 0
      if (hasRemoved) {
        const removed = new Set(payload.removed)
        this.tasks = this.tasks.filter((task) => !removed.has(task.rjcode))
      }
      // append=true 时只 upsert 传入的任务；否则按整包替换（兼容旧后端）。
      // 删除包是 { tasks: [], removed: [...] }，不能当成空整包把其它任务清掉。
      const shouldReplace = !payload.append && !hasRemoved
      if (Array.isArray(payload.tasks) && (payload.append ? payload.tasks.length > 0 : shouldReplace)) {
        if (payload.append) {
          const byCode = new Map(this.tasks.map((task) => [task.rjcode, task]))
          normalizeTasks(payload.tasks).forEach((task) => byCode.set(task.rjcode, task))
          this.tasks = Array.from(byCode.values())
        } else {
          this.tasks = normalizeTasks(payload.tasks)
        }
      }
    },
    SCAN_FAILED_TASKS (payload) {
      payload = payload || {}
      const items = normalizeTasks(payload.failedTasks)
      this.failedTasks = payload.append
        ? appendCapped(this.failedTasks, items, MAX_FAILED_TASKS)
        : items.slice(Math.max(0, items.length - MAX_FAILED_TASKS))
    },
    SCAN_MAIN_LOGS (payload) {
      payload = payload || {}
      const items = Array.isArray(payload.mainLogs) ? payload.mainLogs : []
      this.mainLogs = payload.append
        ? appendCapped(this.mainLogs, items, MAX_MAIN_LOGS)
        : items.slice(Math.max(0, items.length - MAX_MAIN_LOGS))
    },
    SCAN_RESULTS (payload) {
      payload = payload || {}
      const items = Array.isArray(payload.results) ? payload.results : []
      this.results = payload.append
        ? appendCapped(this.results, items, MAX_RESULTS)
        : items.slice(Math.max(0, items.length - MAX_RESULTS))
    },
    SCAN_INIT_STATE (payload) {
      payload = payload || {}
      this.state = 'running'
      this.tasks = normalizeTasks(payload.tasks)
      this.failedTasks = normalizeTasks(payload.failedTasks).slice(-MAX_FAILED_TASKS)
      this.mainLogs = (Array.isArray(payload.mainLogs) ? payload.mainLogs : []).slice(-MAX_MAIN_LOGS)
      this.results = (Array.isArray(payload.results) ? payload.results : []).slice(-MAX_RESULTS)
    },

    SCAN_FINISHED (payload) {
      this.state = 'finished'
      // allLogs 是 computed，不能 push；把汇总写进 mainLogs 才能渲染出来
      this.mainLogs = appendCapped(this.mainLogs, [{
        level: 'info',
        message: (payload && payload.message) || '扫描已结束'
      }], MAX_MAIN_LOGS)
      // 清理失效作品数据跑完后，重新统计「所属媒体库已不存在」的作品（提示可能该消失或变少）
      this.loadOrphanWorks()
    },
    SCAN_ERROR () {
      this.state = 'error'
    },

    success () {
      this.loggedIn = true
    }
  },

  created () {
    this.loadConfig()
  },

  methods: {
    cleanRerun() {
      this.tasks = []
      this.failedTasks = []
      this.mainLogs = []
      this.results = []
      this.state = 'running'
    },

    loadConfig () {
      this.$axios.get('/api/config/admin')
        .then((response) => {
          this.config = response.data.config
          // 默认全选：勾选列表里的媒体库都要能在配置里找到，否则视为「不限制/全部」
          this.selectedRootFolders = this.allRootFolderNames
        })
        .then(() => this.loadOrphanWorks())
        .catch(() => {
          // 配置读取失败不应阻塞扫描页
        })
    },

    performScan () {
      const remoteCount = this.selectedOpenlistRootFolderCount

      if (!this.ensureRootFolderSelected()) return

      // 每次扫描远程库前都提示（远程扫描慢、消耗网盘配额）
      if (remoteCount > 0) {
        this.$q.dialog({
          title: '确认扫描',
          message: `本次扫描包含 ${remoteCount} 个远程媒体库（OpenList）。\n\n远程库扫描通常较慢，会消耗网盘请求配额；对远程作品转码还会从网盘完整下载音频。是否继续？`,
          cancel: true,
          persistent: true
        }).onOk(() => {
          this.doPerformScan()
        })
        return
      }

      this.doPerformScan()
    },

    doPerformScan () {
      this.cleanRerun()
      this.$socket.emit('PERFORM_SCAN', this.scanPayload())
    },

    performWorkFileScan () {
      if (!this.ensureRootFolderSelected()) return
      this.cleanRerun()
      this.$socket.emit('PERFORM_LYRIC_SCAN', this.scanPayload())
    },

    performCoverScan () {
      if (!this.ensureRootFolderSelected()) return
      this.cleanRerun()
      this.$socket.emit('PERFORM_COVER_SCAN', this.scanPayload())
    },

    // 清理失效作品数据：已从全量扫描流程中独立出来，改为手动触发。
    // 媒体库分三类：① 已勾选且存在（清理）② 未勾选但存在（跳过）③ 已不存在（不在勾选框里，单独弹窗询问）
    async performCleanup () {
      let includeOrphanWorks = false

      if (this.orphanWorkTotal > 0) {
        includeOrphanWorks = await this.confirmCleanupOrphanWorks()
      } else if (!this.ensureRootFolderSelected()) {
        // 没有孤儿作品时，必须至少勾选一个媒体库
        return
      }

      if (!includeOrphanWorks && !this.ensureRootFolderSelected()) {
        // 用户选择了「不清理」孤儿作品，又没有勾选任何已存在的媒体库 → 没有可清理的对象
        return
      }

      this.cleanRerun()
      this.$socket.emit('PERFORM_CLEANUP', {
        rootFolders: this.selectedRootFolders,          // 显式勾选列表（可能为空）
        allRootFolders: this.allRootFoldersSelected,    // 区分「全选」与「一个都没勾」
        includeOrphanWorks,
      })
    },

    // 弹窗确认：是否连带清理「所属媒体库已不存在」的作品（是 / 否）
    confirmCleanupOrphanWorks () {
      return new Promise((resolve) => {
        this.$q.dialog({
          title: '清理已失效媒体库的作品',
          message: `检测到 ${this.orphanWorkTotal} 个作品所属的媒体库已不存在（${this.orphanLibraryNames}），`
            + '它们不在扫描范围的勾选框里。\n\n是否把这些作品也一并清理？（选「否」只清理上面勾选的媒体库中的失效作品）',
          ok: { label: '是，一并清理', color: 'deep-orange' },
          cancel: { label: '否，跳过它们', flat: true, color: 'grey' },
          persistent: true
        })
          .onOk(() => resolve(true))
          .onCancel(() => resolve(false))
          .onDismiss(() => resolve(false))
      })
    },

    // 查询「所属媒体库已不存在」的作品数量与来源库名（清理按钮旁的提示 + 弹窗内容用）
    async loadOrphanWorks () {
      try {
        const response = await this.$axios.get('/api/scan/orphan-works')
        this.orphanWorkTotal = response.data.total || 0
        this.orphanLibraries = response.data.libraries || []
      } catch (err) {
        // 老后端没有该接口：忽略，走「无孤儿作品」的既有流程
        this.orphanWorkTotal = 0
        this.orphanLibraries = []
      }
    },

    performUpdate () {
      if (!this.ensureRootFolderSelected()) return
      this.cleanRerun()
      this.$socket.emit('PERFORM_UPDATE', this.scanPayload())
    },

    isRemoteRootFolder (rf) {
      return rf && rf.type === 'openlist'
    },

    // 勾选的媒体库列表：全选时传空数组（= 不限制，能覆盖配置里已不存在的媒体库的残留作品）
    scanPayload () {
      return { rootFolders: this.allRootFoldersSelected ? [] : this.selectedRootFolders }
    },

    ensureRootFolderSelected () {
      if (this.selectedRootFolders.length > 0) return true
      this.showWarnNotif('请至少勾选一个媒体库')
      return false
    },

    toggleAllRootFolders () {
      this.selectedRootFolders = this.allRootFoldersSelected ? [] : this.allRootFolderNames
    },

    killScanProceess () {
      this.$socket.emit('KILL_SCAN_PROCESS')
    },

    textColorOnLevel(level) {
      switch(level) {
        case 'error': return 'text-red';
        case 'warn': return 'text-yellow';
        default: return '';
      }
    }
  },

  computed: {
    orphanLibraryNames () {
      return this.orphanLibraries.map(item => `${item.name}（${item.count} 个）`).join('、')
    },

    allRootFolderNames () {
      return (this.config.rootFolders || []).map(rf => rf.name)
    },

    allRootFoldersSelected () {
      return this.allRootFolderNames.length > 0 && this.selectedRootFolders.length === this.allRootFolderNames.length
    },

    // 勾选范围内的远程媒体库数量（用于全量扫描前的确认提示）
    selectedOpenlistRootFolderCount () {
      const selected = this.allRootFoldersSelected ? this.allRootFolderNames : this.selectedRootFolders
      return (this.config.rootFolders || []).filter(rf => rf.type === 'openlist' && selected.includes(rf.name)).length
    },

    mutedTextClass () {
      return this.$q.dark.isActive ? 'text-grey-5' : 'text-grey-8'
    },

    allLogs () {
      const resultLogs = this.results.map(res => {
        if (res.result === 'added') {
          return { level: 'info', message: `[${res.rjcode}] 添加成功! Added: ${res.count}` }
        } else if (res.result === 'updated') {
          return { level: 'info', message: `[${res.rjcode}] 更新成功! Updated: ${res.count}` }
        } else {
          return { level: 'error', message: `[${res.rjcode}] 处理失败! Failed: ${res.count}` }
        }
      })
      return this.mainLogs.concat(resultLogs)
    },

    logsTruncated () {
      return this.mainLogs.length >= MAX_MAIN_LOGS || this.results.length >= MAX_RESULTS
    }
  },

  mounted () {
    this.$socket.emit('ON_SCANNER_PAGE')
    this.$socket.on('connect_error', () => {
      this.showErrNotif('连接Socket失败')
    });
  },
}
</script>