<template>
  <q-dialog :value="value" @input="$emit('input', $event)">
    <q-card style="width: 560px; max-width: 94vw">
      <q-card-section class="row items-center q-pb-xs">
        <q-icon :name="mode === 'move' ? 'drive_file_move' : 'content_copy'" size="sm" class="q-mr-sm" />
        <div class="text-h6">{{ mode === 'move' ? '移动到文件夹' : '复制到文件夹' }}</div>
        <q-space />
        <q-btn flat round dense icon="close" v-close-popup />
      </q-card-section>

      <q-card-section class="q-pt-none">
        <div class="text-caption text-grey q-mb-sm ellipsis">
          源：{{ sourceLabel }} → 目标：
          <span class="text-weight-medium text-primary">{{ currentLabel }}</span>
        </div>

        <q-breadcrumbs gutter="xs" class="q-mb-sm">
          <q-breadcrumbs-el>
            <q-btn flat dense no-caps size="sm" icon="home" label="作品根目录" @click="goRoot" />
          </q-breadcrumbs-el>
          <q-breadcrumbs-el v-for="(item, index) in chain" :key="item.relPath">
            <q-btn flat dense no-caps size="sm" icon="folder" :label="item.title" @click="goTo(index)" />
          </q-breadcrumbs-el>
        </q-breadcrumbs>

        <q-list bordered separator class="work-file-target-list scroll">
          <q-item v-if="chain.length > 0" clickable v-ripple @click="goUp">
            <q-item-section avatar>
              <q-icon name="arrow_upward" />
            </q-item-section>
            <q-item-section>返回上层</q-item-section>
          </q-item>

          <q-item
            v-for="folder in folders"
            :key="folder.relPath"
            clickable
            v-ripple
            @click="enter(folder)"
          >
            <q-item-section avatar>
              <q-icon name="folder" color="amber" />
            </q-item-section>
            <q-item-section>{{ folder.title }}</q-item-section>
            <q-item-section side>
              <q-icon name="chevron_right" />
            </q-item-section>
          </q-item>

          <q-item v-if="folders.length === 0">
            <q-item-section class="text-grey">此文件夹下没有子文件夹</q-item-section>
          </q-item>
        </q-list>

        <div v-if="forbiddenMessage" class="text-negative text-caption q-mt-sm">
          <q-icon name="error_outline" size="14px" class="q-mr-xs" />{{ forbiddenMessage }}
        </div>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn flat label="取消" color="grey" v-close-popup />
        <q-btn
          color="primary"
          :label="mode === 'move' ? '移动到这里' : '复制到这里'"
          :disable="!canConfirm"
          @click="confirm"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script>
export default {
  name: 'WorkFileTargetDialog',

  props: {
    value: {
      type: Boolean,
      default: false,
    },
    tree: {
      type: Array,
      default: () => [],
    },
    sources: {
      type: Array,
      default: () => [],
    },
    mode: {
      type: String,
      default: 'move', // move | copy
    },
  },

  data () {
    return {
      // 从作品根目录开始，逐层进入目标文件夹
      chain: [],
    }
  },

  computed: {
    sourceLabel () {
      if (this.sources.length === 0) return '—'
      if (this.sources.length === 1) return this.sources[0]
      return `${this.sources.length} 个项目`
    },

    currentLabel () {
      if (this.chain.length === 0) return '作品根目录'
      return this.chain.map(item => item.title).join(' / ')
    },

    currentRel () {
      if (this.chain.length === 0) return ''
      return this.chain[this.chain.length - 1].relPath
    },

    folders () {
      let nodes = this.tree
      for (const item of this.chain) {
        const node = nodes.find(child => child.type === 'folder' && child.relPath === item.relPath)
        if (!node) return []
        nodes = node.children || []
      }
      return nodes.filter(child => child.type === 'folder')
    },

    forbiddenMessage () {
      const target = this.currentRel
      for (const source of this.sources) {
        const normalized = String(source || '').replace(/\/+$/, '')
        if (!normalized) continue
        if (target === normalized) {
          return '目标不能是源文件夹自身'
        }
        if (target.indexOf(normalized + '/') === 0) {
          return '目标不能是源文件夹的子文件夹'
        }
      }
      return ''
    },

    canConfirm () {
      return !this.forbiddenMessage
    },
  },

  watch: {
    value (opened) {
      if (opened) {
        // 每次打开都从作品根目录重新选择
        this.chain = []
      }
    },
  },

  methods: {
    goRoot () {
      this.chain = []
    },

    goUp () {
      this.chain = this.chain.slice(0, Math.max(0, this.chain.length - 1))
    },

    goTo (index) {
      this.chain = this.chain.slice(0, index + 1)
    },

    enter (folder) {
      this.chain = this.chain.concat([{ title: folder.title, relPath: folder.relPath || '' }])
    },

    confirm () {
      if (!this.canConfirm) return
      this.$emit('select', this.currentRel)
      this.$emit('input', false)
    },
  },
}
</script>

<style scoped>
.work-file-target-list {
  min-height: 120px;
  max-height: 50vh;
}
</style>
