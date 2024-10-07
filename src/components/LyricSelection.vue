<template>
  <q-card class="current-play-list">
    <q-card-section>
      <div class="text-h6">歌词跳转</div>
    </q-card-section>

    <q-separator />

    <!-- 音频文件列表 -->
    <q-list style="max-height: 450px" class="scroll">
      <q-item clickable v-ripple v-for="(lyric, index) in lyricLines" :key="index" style="padding: 0px 10px;"
        @click="onClickLyricSeek(lyric)">
        <q-item-section side>
          <q-item-label>{{ formatSeconds(lyric.time / 1000) }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label>{{ lyric.text }}</q-item-label>
        </q-item-section>
      </q-item>
    </q-list>
  </q-card>
</template>

<script>
import { formatSeconds } from 'src/utils';
import { mapState, mapMutations } from 'vuex'

export default {
  name: 'LyricSelection',

  data() {
    return {
    }
  },

  computed: {
    ...mapState('AudioPlayer', [
      'hasLyric',
      'lyricOffsetSeconds',
      'lyricLines',
    ]),
  },

  methods: {
    formatSeconds,

    onClickLyricSeek (lyric) {
      console.log("click lyric seek: ", lyric)
      this.SET_NEW_CURRENT_TIME(lyric.time / 1000 - this.lyricOffsetSeconds) // 跳转歌词时需要考虑到歌词偏移量
    },

    ...mapMutations('AudioPlayer', [
      'SET_NEW_CURRENT_TIME',
    ]),
  }
}
</script>

<style lang="scss" scoped>


.current-play-list {
  max-height: 500px;

  // 宽度 > $breakpoint-xs-max
  @media (min-width: $breakpoint-xs-max) {
    width: 450px;
  }

  // 宽度 < $breakpoint-xs-max (599px)
  @media (max-width: $breakpoint-xs-max) {
    min-width: 280px;
  }
}

</style>