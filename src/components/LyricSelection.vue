<template>
  <q-card style="width: 90vw; max-width: 90vw; height: 80vh; max-height: 80vh;">
    <q-card-section class="row justify-between items-center full-width">
      <div class="text-h5">歌词选择</div>
      <q-btn flat round icon="close" v-close-popup />
    </q-card-section>

    <q-card-section class="row justify-between">
      <q-btn color="warning" @click="uploadData">歌词保存</q-btn>
      <q-btn color="secondary" @click="fetchOtherLyricFiles">选择其他歌词</q-btn>
      <q-btn color="negative" @click="closeLyric">关闭歌词</q-btn>
      <q-btn color="primary" @click="showCurrentLyric">转到当前播放歌词</q-btn>
      <q-toggle v-model="autoTrackCurrentLine" label="自动跟踪当前歌词" />
    </q-card-section>

    <q-card-section>
      <q-list class="scroll" separator style="max-height: calc(80vh - 250px)">
        <q-item clickable v-ripple v-for="(lyric, index) in lyricLines" :key="index"
          :active="index === currentLyricLineNumber" active-class="bg-green-6" :id="`lyric_line${index}`"
          @click.prevent="SET_NEW_CURRENT_TIME(lyric.time/1000)">
          <q-item-section side>
            <!-- 根据时间高亮歌词
              :class="{ 'bg-warning': currentTime >= lyric.time / 1000 && ((!lyric.timeEnd && index === currentLyricLineNumber) || currentTime <= lyric.timeEnd / 1000) }"
            -->
            <div>
              <q-chip size="xs" color="primary" text-color="white">{{ formatSeconds(lyric.time / 1000) }}</q-chip>
              <!--
              <q-icon v-if="lyric.timeEnd" name="arrow_forward" />
              <q-chip v-if="lyric.timeEnd" color="primary" text-color="white">{{ formatSeconds(lyric.timeEnd / 1000) }}</q-chip>
              -->
            </div>
          </q-item-section>
          <q-item-section>
            <div class="row full-width justify-between">
              <div class="col-10 text-weight-bold" :class="{ 'deleteText': lyric.deleted }">{{ lyric.text }}
              </div>
              <!-- 歌词删除逻辑
              <q-btn class="col-1" flat icon="arrow_forward" @click="SET_NEW_CURRENT_TIME(lyric.time / 1000)" />
              <q-btn v-if="!lyric.deleted" class="col-1" flat icon="close" @click="deleteLyricLine(index)" />
              <q-btn v-else class="col-1" flat icon="refresh" @click="recoverDeletedLyricLine(index)" />
              -->
            </div>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card-section>

    <!-- <q-card-section class="row justify-between">
      <q-btn color="secondary" @click="setEndTime">设置终止时间</q-btn>
    </q-card-section> -->

    <!--
    <q-dialog v-model="openEditor">
      <q-card style="width: 80vw; ">
        <q-card-section class="row items-center justify-between">
          {{ editLyricLineNumber }}
          <q-btn flat round icon="close" v-close-popup />
        </q-card-section>
        <q-card-section v-if="lyricLines && lyricLines.length > 0">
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
    -->

    <q-dialog v-model="openLyricFileSelection">
      <q-card style="width: 80vw; ">
        <q-card-section class="row items-center justify-between">
          <div class="text-h5">选择其他歌词文件</div>
          <q-btn flat round icon="close" v-close-popup />
        </q-card-section>

        <q-card-section>
          <q-list separator class="scroll">
            <q-item clickable v-ripple v-for="(lyricOption, index) in lyricOptionList" :key="index"
              @click="selectLyricOption(lyricOption)">
              <q-item-section>
                <q-item-label>{{ lyricOption.title }}</q-item-label>
                <q-item-label caption lines="2">{{ lyricOption.subtitle }}</q-item-label>
              </q-item-section>
              <q-item-section avatar v-if="lyricOption.isAI">
                <q-chip color="primary">AI</q-chip>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
      </q-card>
    </q-dialog>
  </q-card>
</template>

<script>
import { mapState, mapGetters, mapMutations } from 'vuex'
import { deepCopy, formatSeconds, idNumberToCode, ServerApi } from '../utils'
import NotifyMixin from '../mixins/Notification.js'

export default {
  mixins: [NotifyMixin],
  name: 'LyricSelection',
  data() {
    return {
      openPanel: true,
      autoTrackCurrentLine: true,

      openEditor: false,
      editLyricLineNumber: 0,
      editLyricText: "",

      openLyricFileSelection: false,
      lyricOptionList: [],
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
      'SET_HAS_LYRIC',
      'SET_LYRIC_LINES',
      'SET_CURRENT_LYRIC',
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

      const parentFolder = this.currentPlayingFile.subtitle 
      ? (this.currentPlayingFile.subtitle + "/") 
      : "";

      const writePath = parentFolder + this.currentPlayingFile.title + ".vtt";

      this.$q.dialog({
        title: '保存歌词文件',
        message: '请输入保存文件路径，路径以.vtt结束，相对于当前作品的根文件夹：',
        prompt: {
          model: writePath,
          isValid: val => val.endsWith(".vtt"), // << here is the magic
          type: 'text' // optional
        },
        cancel: true,
        persistent: true
      }).onOk(async (writePath) => {
        const data = await ServerApi.saveLyric(this.playWorkId, writePath, this.lyricLines);
        if (data.result) {
          this.showToast('保存歌词成功（由于文件变动，如果播放历史无法正常播放以往记录，需要删除当前作品的历史播放记录来恢复）', 8000);
        }
      });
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

    // 获取其他歌词文件
    async fetchOtherLyricFiles() {
      const list = await ServerApi.queryLyric(this.currentPlayingFile.hash);
      const negativeList = list.filter(l => l.matchLevel < 0);
      const positiveList = list.filter(l => l.matchLevel >= 0);

      const matchedFirstList = [
        ...positiveList,
        ...negativeList,
      ];
      console.log("other lyrics: ", matchedFirstList);
      this.lyricOptionList = matchedFirstList;
      this.openLyricFileSelection = true;
    },

    async selectLyricOption(lyricOption) {
      const lyricLines = await ServerApi.fetchLyric(
        lyricOption.isAI ? `${this.playWorkId}/${lyricOption.hash}/1` : `${lyricOption.hash}/0`
      );

      this.SET_HAS_LYRIC(true);
      this.SET_LYRIC_LINES(lyricLines);
      this.openLyricFileSelection = false;
    },

    async closeLyric() {
      this.SET_HAS_LYRIC(false);
      this.SET_CURRENT_LYRIC('');
      this.SET_LYRIC_LINES([]);
    }
  }
}
</script>
<style lang="scss" scoped>
.deleteText {
  text-decoration: line-through;
  color: red;
}
</style>