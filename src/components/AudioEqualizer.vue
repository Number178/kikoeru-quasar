<template>
  <div class="container">
    <div class="text-h5">音频特效</div>
    <q-toggle
      :disable="disable"
      v-model="isFlipLeftRightChannel"
      color="primary"
      :icon="isFlipLeftRightChannel ? 'sync_alt' : 'headphones'"
      label="左右声道交换"
    />

    <template v-if="enableVisualizer">
      <q-separator dark class="q-my-sm" />
      <div class="text-subtitle1">播放速度</div>
      <div class="row q-gutter-xs q-mt-xs">
        <q-btn
          v-for="option in playbackRateOptions"
          :key="option.value"
          :disable="disable"
          dense
          no-caps
          size="sm"
          padding="xs sm"
          color="primary"
          :outline="option.value !== playbackRate"
          :unelevated="option.value === playbackRate"
          :label="option.label"
          @click.stop="setPlaybackRate(option.value)"
        />
      </div>
    </template>
  </div>
</template>

<script>

import { mapState, mapMutations } from 'vuex'
import { PlaybackRateOptions } from '../utils'

export default {
  name: 'AudioEqualizer',

  props: {
    disable: {
      type: Boolean,
      required: true
    },
  },

  data () {
    return {
      isFlipLeftRightChannel: false,
    }
  },

  watch: {
    isFlipLeftRightChannel(v) {
      this.flipLeftRightChannel(v);
    },

    // 关闭高级音频模式时恢复原本的声道，避免音效面板隐藏后仍处于声道交换状态
    enableVisualizer(flag) {
      if (!flag && this.isFlipLeftRightChannel) {
        this.isFlipLeftRightChannel = false;
      }
    }
  },

  computed: {
    playbackRateOptions() {
      return PlaybackRateOptions;
    },

    ...mapState("AudioPlayer", [
      "enableVisualizer",
      "audioAnalyser",
      "playbackRate",
    ])
  },

  methods: {
    ...mapMutations("AudioPlayer", [
      "SET_PLAYBACK_RATE",
    ]),

    setPlaybackRate(value) {
      this.SET_PLAYBACK_RATE(value);
    },

    flipLeftRightChannel(flip) {
      if (!this.audioAnalyser) return;
      const {audioSrc, merger, splitter, left, right, gain} = this.audioAnalyser;
      if (flip) {
        // disconnect direct source
        audioSrc.disconnect(gain);

        // analyser flip
        splitter.disconnect();
        splitter.connect(right, 0); // 0 for output of right
        splitter.connect(left, 1); // 1 for output of left

        // audio flip and merge
        splitter.connect(merger, 0, 1);
        splitter.connect(merger, 1, 0);
        merger.connect(gain);

      } else {
        // disconnect flipped source
        merger.disconnect();

        splitter.disconnect(); // break up analyser and merger

        // reconnect analyser
        splitter.connect(left, 0);
        splitter.connect(right, 1);

        // normal source
        audioSrc.connect(gain);
      }
    }
  }
}
</script>

<style scoped lang="scss">
</style>