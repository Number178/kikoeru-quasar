<!--转码状态实时显示-->
<template>
  <div>
    {{ showMsg }}
  </div>
</template>

<script>
import { ServerApi } from "../utils"
import { mapGetters } from 'vuex'

export default {
  name: 'TranscodingStatus',

  props: {
    trackHash: {
      type: String,
      required: true
    },
  },

  computed: {
    ...mapGetters('AudioPlayer', [
      'transcodeBitRate',
    ]),

    
    isIndeterminate() {
      return !this.serverStatus.ready && !this.serverStatus.progress
    },

    showMsg() {
      if (this.serverStatus.ready) {
        return 'AAC';
      }

      // not ready，and no progress, something wrong
      if (this.serverStatus.progress === null || this.serverStatus.progress === undefined) {
        return '等待转码';
      }

      const percent = this.serverStatus.progress.percent;
      if (typeof(percent) != 'number') {
        return '转码错误';
      }

      return `转码: ${percent.toFixed(0)}%`;
    },

    color() {
      if (this.serverStatus.ready) {
        return 'positive';
      }

      // not ready，and no progress, something wrong
      if (this.serverStatus.progress === null || this.serverStatus.progress === undefined) {
        return 'negative';
      }

      const percent = this.serverStatus.progress.percent;
      if (typeof(percent) != 'number') {
        return 'negative';
      }

      return 'secondary';
    },
    
    value() {
      // not ready，and no progress, something wrong
      if (this.serverStatus.progress === null || this.serverStatus.progress === undefined) {
        return 0;
      }

      const percent = this.serverStatus.progress.percent;
      if (typeof(percent) != 'number') {
        return 0;
      }

      return percent;
    }
  },

  data() {
    return {
      serverStatus: {
        ready: false,
        hash: '',
        progress: null,
        // progress: {
        //   percent: 0, // max 100
        //   // percent: 30, // max 100
        // }, 
      },

      intervalId: 0,
    }
  },

  watch: {
    trackHash() {
      this.resetChecker();
    }
  },

  methods: {
    async checkStatus() {
      const status = await ServerApi.getTranscodingStatus(this.trackHash, this.transcodeBitRate)
      // console.log('transcode status: ', status);
      this.serverStatus = {
        ...status,
        hash: this.trackHash, // 把hash放进去，方便后面确认转码结束的时候，保证是当前hash的转码结束，而不是别的文件转码结束
      };
    },

    resetChecker() {
      this.checkStatus();
      this.intervalId = setInterval(() => {
        if (this.trackHash == this.serverStatus.hash && this.serverStatus.ready) {
          console.log('server transcoding finished, clear interval check', this.intervalId);
          clearInterval(this.intervalId);
          return;
        }
        this.checkStatus();
      }, 1000);
      console.log('start transcoding interval check', this.trackHash, this.intervalId);
    }
  },

  mounted() {
    this.resetChecker();
  },
  
  beforeDestroy() {
    clearInterval(this.intervalId);
    this.intervalId = 0;
  }
}
</script>

<style lang="sass" scoped>

</style>