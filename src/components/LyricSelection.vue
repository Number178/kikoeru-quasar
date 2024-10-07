<template>
  <q-card style="width: 70vw; max-width: 80vw; height: 80vh; max-height: 80vh;">
    <q-card-section class="row justify-between items-center full-width">
      <div class="text-h5">歌词编辑</div>
      <q-btn color="warning" @click="uploadData">上传数据</q-btn>
      <q-btn flat round icon="close" v-close-popup />
    </q-card-section>
    <q-card-section>
      <q-list class="scroll" style="max-height: calc(80vh - 250px)">
        <q-item clickable v-ripple v-for="(lyric, index) in lyricLines" :key="index" style="padding: 20px 10px;"
          :active="index === currentLyricLineNumber" active-class="bg-green-6" :id="`lyric_line${index}`"
          @dblclick.prevent="enterEditLyric(index)">
          <q-item-section side>
            <div
              :class="{ 'bg-warning': currentTime >= lyric.time / 1000 && ((!lyric.timeEnd && index === currentLyricLineNumber) || currentTime <= lyric.timeEnd / 1000) } /* 根据时间高亮歌词 */"
              style="padding: 10px 0">
              <q-chip color="primary" text-color="white">{{ formatSeconds(lyric.time / 1000) }}</q-chip>
              <q-icon v-if="lyric.timeEnd" name="arrow_forward" />
              <q-chip v-if="lyric.timeEnd" color="primary" text-color="white">{{ formatSeconds(lyric.timeEnd /
                1000) }}</q-chip>
            </div>
          </q-item-section>
          <q-item-section>
            <div class="row full-width justify-between">
              <div class="col-10 text-h4 text-weight-bold" :class="{ 'deleteText': lyric.deleted }">{{ lyric.text }}
              </div>
              <q-btn class="col-1" flat icon="arrow_forward" @click="SET_NEW_CURRENT_TIME(lyric.time / 1000)" />
              <q-btn v-if="!lyric.deleted" class="col-1" flat icon="close" @click="deleteLyricLine(index)" />
              <q-btn v-else class="col-1" flat icon="refresh" @click="recoverDeletedLyricLine(index)" />
            </div>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card-section>

    <q-card-section class="row justify-between">
      <q-btn color="secondary" @click="setEndTime">设置终止时间</q-btn>
    </q-card-section>

    <q-card-section class="row justify-between">
      <q-btn color="primary" @click="showCurrentLyric">转到当前播放歌词</q-btn>
      <q-toggle v-model="autoTrackCurrentLine" label="自动跟踪当前歌词" />
    </q-card-section>

    <q-dialog v-model="openEditor">
      <q-card style="width: 80vw; ">
        <q-card-section class="row items-center justify-between">
          {{ editLyricLineNumber }}
          <q-btn flat round icon="close" v-close-popup />
        </q-card-section>
        <q-card-section>
          原始文本：
          <div color="warning" class="text-h6 text-weight-bold">{{ editLyric.text }}</div>
          <q-input v-model="editLyricText" outlined label="编辑歌词" type="textarea">
            <template v-slot:append>
              <q-btn flat round icon="refresh" @click="editLyricText = editLyric.text" />
            </template>
          </q-input>
        </q-card-section>
        <q-card-actions>
          <q-btn color="primary" @click="confirmLyricChange">确认修改</q-btn>
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-card>
</template>

<script>
import { mapState, mapGetters, mapMutations } from 'vuex'
import { deepCopy, formatSeconds, idNumberToCode } from '../utils'

export default {
  name: 'LyricSelection',
  data() {
    return {
      openPanel: true,
      autoTrackCurrentLine: true,


      openEditor: false,
      editLyricLineNumber: 0,
      editLyricText: "",
    }
  },
  watch: {
    openPanel() {
      setTimeout(() => {
        this.showCurrentLyric();
      }, 50)
    },
    lyricLines() {
      this.autoShowCurrentLine();
    },
    currentLyricLineNumber() {
      this.autoShowCurrentLine();
    },
    autoTrackCurrentLine(v) {
      if (!v) return;
      this.showCurrentLyric();
    },
    'currentPlayingFile.hash'() {
      this.showCurrentLyric();
      console.log("changing track");
    }
  },
  computed: {
    ...mapState('AudioPlayer', [
      'playing',
      'hide',
      'currentTime',
      'duration',
      'queueIndex',
      'playMode',
      'rewindSeekTime',
      'forwardSeekTime',
      'swapSeekButton',
      'enableVisualizer',
      'enableVideoSource',
      'enableVideoSourcePIP',
      'enablePIPLyrics',
      'playWorkId',
      'rewindSeekMode',
      'forwardSeekMode',

      'hasLyric',
      'lyricOffsetSeconds',
      'lyricLines',
      'currentLyricLineNumber',

      "aiLabelMediaServer",
      "aiLabelDbServer",
    ]),

    ...mapGetters('AudioPlayer', [
      'currentPlayingFile',
    ]),

    editLyric() {
      return this.lyricLines[this.editLyricLineNumber];
    },

    currentLyric() {
      return this.lyricLines[this.currentLyricLineNumber];
    }
  },
  methods: {
    ...mapMutations('AudioPlayer', [
      'SET_NEW_CURRENT_TIME',
    ]),
    formatSeconds: (s) => formatSeconds(s, true), // show milliseconds
    autoShowCurrentLine() {
      if (!this.autoTrackCurrentLine) return;
      this.showCurrentLyric();
    },
    showCurrentLyric() {
      const target = document.querySelector(`#lyric_line${this.currentLyricLineNumber}`);
      if (!target) { return }
      target.scrollIntoView({ behavior: "smooth", block: "center" /* 垂直方向 */, inline: "center" /* 水平方向 */ });
    },
    enterEditLyric(index) {
      this.openEditor = true;
      this.editLyricLineNumber = index;
      this.editLyricText = this.lyricLines[index].text;
    },

    // 为当前正在播放的歌词增加终止时间记录
    setEndTime() {
      const currentLine = this.currentLyricLineNumber;
      const lines = deepCopy(this.lyricLines);
      lines[currentLine].timeEnd = this.currentTime * 1000;
      this.$store.commit('AudioPlayer/SET_LYRIC_LINES', lines)
    },
    deleteEndTime() {
      const currentLine = this.currentLyricLineNumber;
      const lines = deepCopy(this.lyricLines);
      delete lines[currentLine].timeEnd;
      this.$store.commit('AudioPlayer/SET_LYRIC_LINES', lines)
    },
    confirmLyricChange() {
      const currentLine = this.editLyricLineNumber;
      const lines = deepCopy(this.lyricLines);
      lines[currentLine].text = this.editLyricText;
      this.$store.commit('AudioPlayer/SET_LYRIC_LINES', lines)
      this.openEditor = false;
      this.editLyricLineNumber = 0;
    },
    async uploadData() {
      const lyric = deepCopy(this.lyricLines);

      const data = {
        host: this.aiLabelMediaServer,
        duration: this.duration,
        workId: idNumberToCode(this.playWorkId),
        name: this.currentPlayingFile.title,
        hash: this.currentPlayingFile.hash,
        lyric,
      };

      try {
        const res = await this.$axios.post(`${this.aiLabelDbServer}/api/upload`, data)
        console.log('upload data response: ', res.data);
        this.$q.notify({ message: `上传成功(${res.data.msg})`, timeout: 1000, color: 'positive', icon: 'done' })
      } catch (err) {
        this.$q.notify({ message: `上传失败`, timeout: 1000, color: 'negative', icon: 'bug_report' })
      }
    },

    // 删除歌词
    deleteLyricLine(index) {
      const lines = deepCopy(this.lyricLines);
      lines[index].deleted = true;
      this.$store.commit('AudioPlayer/SET_LYRIC_LINES', lines)
    },

    // 恢复被deleteLyricLine删除的歌词
    recoverDeletedLyricLine(index) {
      const lines = deepCopy(this.lyricLines);
      delete lines[index].deleted;
      this.$store.commit('AudioPlayer/SET_LYRIC_LINES', lines)
    },
  }
}
</script>
<style lang="scss" scoped>
.deleteText {
  text-decoration: line-through;
  color: red;
}
</style>