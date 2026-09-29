<!--作品内部数据检查弹窗：展示媒体库/路径信息与 t_track 明细，用于排查时长/LUFS/waveform/缓存登记-->
<template>
  <!-- no-wrap 必须加：Quasar 的 .column 带 flex-wrap:wrap，只给 max-height 时
       内容超高会被折成第二列（表现为左右两栏）；固定 height 让下方 .col.scroll 生效 -->
  <q-card class="column no-wrap" style="width: 1100px; max-width: 96vw; height: 88vh">
    <q-card-section class="row items-center q-pb-xs">
      <q-icon name="fact_check" size="sm" class="q-mr-sm" />
      <div class="text-h6">作品内部数据</div>
      <div class="text-caption text-grey q-ml-sm ellipsis">{{ title }}</div>
      <q-space />
      <q-btn flat round dense icon="refresh" :loading="loading" @click="load">
        <q-tooltip>重新加载</q-tooltip>
      </q-btn>
      <q-btn flat round dense icon="close" v-close-popup />
    </q-card-section>
    <q-separator />

    <q-card-section v-if="loading" class="col flex flex-center">
      <q-spinner-dots size="40px" color="primary" />
    </q-card-section>

    <q-card-section v-else-if="error" class="col flex flex-center column">
      <q-icon name="error_outline" color="negative" size="2em" />
      <div class="text-negative q-mt-sm">{{ error }}</div>
      <q-btn class="q-mt-md" color="primary" label="重试" @click="load" />
    </q-card-section>

    <q-card-section v-else class="col scroll q-pt-sm">
      <!-- 媒体库与路径 -->
      <div class="text-subtitle1 q-mb-xs">媒体库与路径</div>
      <div class="bg-grey-2 q-pa-sm rounded-borders q-mb-md">
        <div class="row q-mb-xs">
          <div class="col-3 col-md-2 text-grey">RootFolder</div>
          <div class="col-9 col-md-10 text-weight-medium">{{ mediaLibrary.name || '未知' }}</div>
        </div>
        <div class="row q-mb-xs">
          <div class="col-3 col-md-2 text-grey">类型</div>
          <div class="col-9 col-md-10">
            <q-badge v-if="mediaLibrary.type === 'openlist'" color="blue">远程只读</q-badge>
            <q-badge v-else color="amber" text-color="black">本地可写</q-badge>
            <span class="text-caption text-grey q-ml-sm">writable = {{ mediaLibrary.writable }}</span>
          </div>
        </div>
        <div v-if="mediaLibrary.url" class="row q-mb-xs">
          <div class="col-3 col-md-2 text-grey">OpenList</div>
          <div class="col-9 col-md-10 path-text">{{ mediaLibrary.url }}{{ mediaLibrary.basePath }}</div>
        </div>
        <div class="row q-mb-xs">
          <div class="col-3 col-md-2 text-grey">媒体库路径</div>
          <div class="col-9 col-md-10 path-text">{{ mediaLibrary.absolutePath || '未知' }}</div>
        </div>
        <div class="row q-mb-xs">
          <div class="col-3 col-md-2 text-grey">相对路径</div>
          <div class="col-9 col-md-10 path-text">{{ paths.dir }}</div>
        </div>
        <div class="row q-mb-xs">
          <div class="col-3 col-md-2 text-grey">完整路径</div>
          <div class="col-9 col-md-10 path-text">{{ paths.fullPath || '未知' }}</div>
        </div>
        <div class="row q-mb-xs">
          <div class="col-3 col-md-2 text-grey">缓存目录</div>
          <div class="col-9 col-md-10 path-text">{{ paths.cacheDir }}</div>
        </div>
        <div class="row">
          <div class="col-3 col-md-2 text-grey">track_max_seq</div>
          <div class="col-9 col-md-10 text-weight-medium">{{ work.trackMaxSeq }}</div>
        </div>
      </div>

      <!-- 概览 -->
      <div class="row items-center q-mb-xs">
        <div class="text-subtitle1">t_track 概览</div>
        <q-space />
        <q-badge v-if="!trackTableReady" color="negative">t_track 表不可用（迁移未执行？）</q-badge>
      </div>
      <div class="q-mb-md">
        <q-chip dense color="grey-3" text-color="black">文件 {{ summary.total }}</q-chip>
        <q-chip dense color="grey-3" text-color="black">音频 {{ summary.audio }}</q-chip>
        <q-chip dense color="grey-3" text-color="black">时长(t_track) {{ summary.withDuration }}</q-chip>
        <q-chip dense color="grey-3" text-color="black">时长(memo) {{ summary.withMemoDuration }}</q-chip>
        <q-chip dense color="grey-3" text-color="black">LUFS {{ summary.withLufs }}</q-chip>
        <q-chip dense color="grey-3" text-color="black">waveform {{ summary.withWaveform }}</q-chip>
        <q-chip dense color="grey-3" text-color="black">transcode {{ summary.withTranscode }}</q-chip>
        <q-chip dense color="grey-3" text-color="black">占用 {{ formatBytes(summary.totalSize) }}</q-chip>
      </div>

      <q-banner dense class="bg-blue-1 text-blue-10 q-mb-md">
        时长目前仍以 t_work.memo 为准（D4 迁移尚未执行），下表「时长」列会优先显示 memo 值并用标签标注来源，便于与 t_track 对照。
      </q-banner>

      <!-- 明细 -->
      <div class="text-subtitle1 q-mb-xs">t_track 明细（点击行展开全部原始字段）</div>
      <q-table
        dense
        flat
        bordered
        :data="tableRows"
        :columns="columns"
        row-key="id"
        :pagination="{ rowsPerPage: 0 }"
        :rows-per-page-options="[0]"
      >
        <template v-slot:body="props">
          <q-tr :props="props" class="cursor-pointer" @click="props.expand = !props.expand">
            <q-td key="seq" :props="props">{{ props.row.seq }}</q-td>
            <q-td key="relPath" :props="props" class="ellipsis" style="max-width: 340px">{{ props.row.relPath }}</q-td>
            <q-td key="fileType" :props="props">{{ props.row.fileType }}</q-td>
            <q-td key="size" :props="props">{{ formatBytes(props.row.size) }}</q-td>
            <q-td key="duration" :props="props">
              <template v-if="props.row.durationSource === 't_track'">{{ props.row.durationText }}</template>
              <template v-else-if="props.row.durationSource === 'memo'">
                {{ props.row.durationText }}
                <q-badge color="orange" text-color="black" class="q-ml-xs">memo</q-badge>
              </template>
              <span v-else class="text-grey">—</span>
            </q-td>
            <q-td key="lufs" :props="props">{{ props.row.lufs === null || props.row.lufs === undefined ? '—' : props.row.lufs.toFixed(2) }}</q-td>
            <q-td key="waveform" :props="props">
              <span v-if="props.row.waveformPath">{{ props.row.waveformFormat || 'KWAV' }}</span>
              <span v-else class="text-grey">—</span>
            </q-td>
            <q-td key="mtime" :props="props">{{ props.row.mtimeText }}</q-td>
            <q-td key="expand" :props="props">
              <q-icon :name="props.expand ? 'expand_less' : 'expand_more'" />
            </q-td>
          </q-tr>
          <q-tr v-show="props.expand" :props="props">
            <q-td colspan="100%">
              <div class="row q-col-gutter-sm text-caption">
                <div v-for="item in rawFields(props.row)" :key="item.label" class="col-12 col-md-6">
                  <span class="text-grey">{{ item.label }}:</span>
                  <span class="q-ml-xs path-text">{{ item.value }}</span>
                </div>
              </div>
            </q-td>
          </q-tr>
        </template>
      </q-table>
    </q-card-section>
  </q-card>
</template>

<script>
import { formatBytes, formatSeconds } from 'src/utils'

export default {
  name: 'WorkDataInspector',

  props: {
    workid: {
      type: [Number, String],
      required: true,
    },
  },

  data () {
    return {
      loading: false,
      error: '',
      data: null,
      columns: [
        { name: 'seq', label: 'seq', field: 'seq', align: 'left', sortable: true },
        { name: 'relPath', label: 'rel_path（作品内）', field: 'relPath', align: 'left', sortable: true },
        { name: 'fileType', label: '类型', field: 'fileType', align: 'left', sortable: true },
        { name: 'size', label: '大小', field: 'size', align: 'right', sortable: true },
        { name: 'duration', label: '时长', field: 'durationText', align: 'left' },
        { name: 'lufs', label: 'LUFS', field: 'lufs', align: 'right', sortable: true },
        { name: 'waveform', label: 'waveform', field: 'waveformFormat', align: 'left' },
        { name: 'mtime', label: 'mtime', field: 'mtime', align: 'left', sortable: true },
        { name: 'expand', label: '', field: '', align: 'right' },
      ],
    }
  },

  computed: {
    work () { return (this.data && this.data.work) || {} },
    mediaLibrary () { return (this.data && this.data.mediaLibrary) || {} },
    paths () { return (this.data && this.data.paths) || {} },
    title () { return this.work.title || '' },
    trackTableReady () { return !this.data || this.data.trackTableReady !== false },
    summary () {
      return (this.data && this.data.summary) || {
        total: 0, audio: 0, withDuration: 0, withMemoDuration: 0,
        withLufs: 0, withWaveform: 0, withTranscode: 0, totalSize: 0,
      }
    },
    tableRows () {
      const tracks = (this.data && this.data.tracks) || []
      return tracks.map((t) => {
        let durationSource = null
        let durationSec = null
        if (t.duration !== null && t.duration !== undefined) {
          durationSource = 't_track'
          durationSec = t.duration
        } else if (t.memoDuration !== null && t.memoDuration !== undefined) {
          durationSource = 'memo'
          durationSec = t.memoDuration
        }
        return Object.assign({}, t, {
          durationSource,
          durationText: durationSec === null ? '—' : formatSeconds(durationSec, true),
          mtimeText: t.mtime ? new Date(t.mtime).toLocaleString() : '—',
        })
      })
    },
  },

  created () {
    this.load()
  },

  methods: {
    formatBytes,

    async load () {
      this.loading = true
      this.error = ''
      try {
        const response = await this.$axios.get('/api/work/' + this.workid + '/trackinfo')
        this.data = response.data
      } catch (err) {
        this.error = (err.response && err.response.data && err.response.data.error) || err.message || '加载失败'
      } finally {
        this.loading = false
      }
    },

    rawFields (row) {
      const s = (v) => (v === null || v === undefined || v === '') ? '—' : String(v)
      const time = (v) => v ? new Date(v).toLocaleString() : '—'
      const waveFile = row.waveformFile
        ? (row.waveformFile.exists ? '存在' : '缺失') + ' (' + formatBytes(row.waveformFile.size) + ') ' + row.waveformFile.path
        : '—'
      return [
        { label: 'id', value: s(row.id) },
        { label: 'rootRelPath', value: s(row.rootRelPath) },
        { label: 'ext', value: s(row.ext) },
        { label: 'size', value: s(row.size) + ' B' },
        { label: 'mtime', value: s(row.mtime) },
        { label: 'duration', value: s(row.duration) },
        { label: 'memoDuration', value: s(row.memoDuration) },
        { label: 'durationProbeMtime', value: s(row.durationProbeMtime) },
        { label: 'memoDurationFail', value: s(row.memoDurationFail) },
        { label: 'sampleRate', value: s(row.sampleRate) },
        { label: 'channels', value: s(row.channels) },
        { label: 'bitRate', value: s(row.bitRate) },
        { label: 'lufs', value: s(row.lufs) },
        { label: 'lufsUpdatedAt', value: time(row.lufsUpdatedAt) },
        { label: 'waveformPath', value: s(row.waveformPath) },
        { label: 'waveformFormat', value: s(row.waveformFormat) },
        { label: 'waveformResolution', value: s(row.waveformResolution) },
        { label: 'waveformUpdatedAt', value: time(row.waveformUpdatedAt) },
        { label: 'waveformFile', value: waveFile },
        { label: 'transcode', value: row.transcode ? JSON.stringify(row.transcode) : '—' },
        { label: 'createdAt', value: s(row.createdAt) },
        { label: 'updatedAt', value: s(row.updatedAt) },
      ]
    },
  },
}
</script>

<style scoped>
.path-text {
  word-break: break-all;
}
</style>
