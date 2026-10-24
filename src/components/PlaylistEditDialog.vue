<template>
  <q-dialog
    :value="visible"
    persistent
    @input="onDialogInput"
  >
    <q-card style="min-width: 320px; max-width: 480px; width: 100%">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">{{ playlist ? '编辑播放列表' : '新建播放列表' }}</div>
        <q-space />
        <q-btn icon="close" flat round dense @click="close" />
      </q-card-section>

      <q-card-section class="dialog-section">
        <q-input
          v-model="name"
          label="名称"
          maxlength="64"
          counter
          autofocus
          outlined
          dense
          :error="!!error"
          :error-message="error"
          @keyup.enter="save"
        />
        <q-input
          v-model="description"
          label="描述（可选）"
          maxlength="500"
          counter
          outlined
          dense
          type="textarea"
          autogrow
        />
      </q-card-section>

      <q-card-actions align="right">
        <q-btn flat label="取消" color="grey" @click="close" />
        <q-btn
          label="保存"
          color="primary"
          :loading="saving"
          :disable="saving || !name.trim()"
          @click="save"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script>
export default {
  name: 'PlaylistEditDialog',

  props: {
    visible: {
      type: Boolean,
      default: false
    },
    playlist: {
      type: Object,
      default: null
    }
  },

  data () {
    return {
      name: '',
      description: '',
      saving: false,
      error: ''
    }
  },

  watch: {
    visible (value) {
      if (value) this.reset()
    },
    playlist () {
      if (this.visible) this.reset()
    }
  },

  methods: {
    reset () {
      this.name = this.playlist ? this.playlist.name : ''
      this.description = this.playlist ? (this.playlist.description || '') : ''
      this.error = ''
    },

    onDialogInput (value) {
      if (!value) this.close()
    },

    close () {
      if (this.saving) return
      this.$emit('update:visible', false)
      this.$emit('close')
    },

    save () {
      const name = this.name.trim()
      if (!name) {
        this.error = '播放列表名称不能为空'
        return
      }
      this.error = ''
      this.saving = true

      const payload = { name, description: this.description.trim() }
      const request = this.playlist
        ? this.$axios.put(`/api/playlists/${this.playlist.id}`, payload)
        : this.$axios.post('/api/playlists', payload)

      request
        .then((response) => {
          this.saving = false
          this.$emit('saved', response.data.playlist)
          this.$emit('update:visible', false)
        })
        .catch((error) => {
          this.saving = false
          if (error.response) {
            this.error = error.response.data.error || `${error.response.status} ${error.response.statusText}`
          } else {
            this.error = error.message || String(error)
          }
        })
    }
  }
}
</script>

<style scoped>
.dialog-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
