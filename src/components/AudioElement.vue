<template>

  <!--在进度条周围监听mouseup、mousedown事件，辅助进度条状态切换-->
  <div class="q-px-md"
      @mousedown.capture="onPanSlider('start')"
      @mouseup.capture="onPanSlider('end')"
  >
    <q-slider v-model="changeCurrentTime"
      @change="onChangeSlider"
      @pan="onPanSlider"
      :min="0" :max="duration" :step="0.01"
      label
      :label-value="formatSeconds(displayCurrentTime)"
      />
    <vue-plyr 
      ref="plyr"
      :hideControls="false"
      class="vue-plyr"
      :emit="['canplay', 'timeupdate', 'ended', 'seeked', 'playing', 'waiting', 'pause']" @canplay="onCanplay()"
      @timeupdate="onTimeupdate()"
      @ended="onEnded()"
      @seeked="onSeeked()"
      @playing="onPlaying()"
      @waiting="onWaiting()"
      @pause="onPause()"
    >
      <!--使用video组件来播放音频和视频文件，同时隐藏原生的vue-plyr组件，这里的组件只会留下一个进度条的功能
      之所以用video，是因为video可以设置mp3等音频文件，也可以播放mp4等视频文件，在播放视频的时候，还能够用该video元素作为canvas绘制来源，
      反之，audio虽然可以播放video的音频，但是将其作为canvas的绘制源，因此倾向于使用video来播放所有媒体元素-->
      <!--注意，这里video设置了一个id，因为需要被其他组件通过document.querySelector方式进行查找引用-->
      <video v-if="enableVideoSource" class="hide-in-global-page-for-pip" id="mediaVideo" crossorigin="anonymous" playsinline controls="controls" style="display: inline;">
        <source v-if="source" :src="source" />
      </video>
      <audio v-else crossorigin="anonymous">
        <source v-if="source" :src="source" />
      </audio>
    </vue-plyr>
  </div>
</template>

<script>
// import Lyric from 'lrc-file-parser'
import Lyric from '../lyric.js'
import { mapState, mapGetters, mapMutations } from 'vuex'
import NotifyMixin from '../mixins/Notification.js'
import { formatSeconds, basenameWithoutExt, audioLyricNameMatch, ServerApi, AILyricTaskStatus, TranscodeOption, extnameWithoutDot } from '../utils'
import { debounce } from 'quasar';

function convert_srt_vtt_to_lrc(text) {
  let lines = text.split("\n").map(l => l.trim())
  let isVtt = lines[0] == 'WEBVTT';
  if (isVtt) {
    lines = lines.slice(1)
  }

  const timeParseRe = /(\d*):(\d*):(\d*)(\.|,)(\d*)\s*-->\s*[\d:.]*/

  const parsingUnit = []; // [([minute, seconds, millseconds], '文字\n文字'), (), ..., ()]
  let i = 0;
  while(i < lines.length) {

    // 注意 srt 和 vtt 字幕的毫秒区分符号一个是`,'另一个是`.
    // audio.srt be like
    // 1
    // 00:01:22,343 --> 00:03:22,344
    // 字幕，字幕
    // 
    // 2
    // ...

    // audio.vtt be like
    // WEBVTT
    // 
    // 1
    // 00:01:22.343 --> 00:03:22.344
    // 字幕，字幕
    // 
    // 2
    // ...

    if (/^\d*$/.test(lines[i++])) { /* parse 序号 */
      if (timeParseRe.test(lines[i])) { /* parse 时间戳 */
        const [_/* whole string */ , h, m, s, _mill_sep /* ignore */, ms] = timeParseRe.exec(lines[i]).map(x => parseInt(x));
        let texts = [];
        i++;
        while(i < lines.length && lines[i] != "") { /* parse 文字，直到空行 */
          texts.push(lines[i++]);
        }
        parsingUnit.push([
          [h, m, s, ms],
          texts.join(' '),
        ]);
      }
    }
  } // parse srt vtt 完成

  function padding(n, len) {
    n = Math.ceil(n);
    let s = `${n}`;
    let pad = len - s.length;
    if (pad > 0) {
      for (let i = 0; i < pad; ++i) {
        s = "0" + s;
      }
    }
    return s;
  }

  function formatLrcTime([h, m, s, ms]) {
    return padding(h * m, 2) + ":" + padding(m, 2) + ":" + padding(s, 2) + "." + padding(ms, 3);
  }

  const lrcContent = parsingUnit.map(([time, text]) => `[${formatLrcTime(time)}] ${text}`).join("\n");
  return lrcContent;
}

export default {
  name: 'AudioElement',

  mixins: [NotifyMixin],

  data() {
    return {
      lrcObj: null,

      // 音频播放器进度条实现有些trick，普通的slider不能直接用，
      // 因为time的更新源有两个【audio播放】【用户输入】，
      // 两个更新源回导致进度条跳转出错，需要在【用户输入时】关闭【audio播放】发出的time更新（slider上）
      isChangingCurrentTime: false,
      changeCurrentTime: 0,
    }
  },

  computed: {
    player () {
      return this.$refs.plyr.player
    },

    source () {
      // 从 LocalStorage 中读取 token
      const token = this.$q.localStorage.getItem('jwt-token') || ''
      if (this.currentPlayingFile.hash && this.checkCurrentPlayingFileShouldUseTranscoding()) {
        // 开启转码
        const bitRate = this.transcodeBitRate;
        return `/api/media/transcode/${this.currentPlayingFile.hash}?token=${token}&bitRate=${bitRate}`
      }
      else if (this.currentPlayingFile.mediaStreamUrl) {
        // New API
        return `${this.currentPlayingFile.mediaStreamUrl}?token=${token}`
      } else if (this.currentPlayingFile.hash) {
        // Fallback to be compatible with old backend
        return `/api/media/stream/${this.currentPlayingFile.hash}?token=${token}`
      } else {
        return ""
      }
    },

    ...mapState('AudioPlayer', [
      'playing',
      'queue',
      'queueIndex',
      'playMode',
      'muted',
      'volume',
      'sleepTime',
      'sleepMode',
      'rewindSeekTime',
      'forwardSeekTime',
      'rewindSeekMode',
      'forwardSeekMode',
      'enableVisualizer',
      'playbackRate',
      'resumeHistroySeconds',
      'playWorkId',
      'visualPlayerCoverUrl',
      'duration',
      'currentTime',
      'newCurrentTime',
      'enableVideoSource',
      'lyricOffsetSeconds',
      'enablePIPLyrics',
      'lyricLines',
      'hasLyric',
      'transcodeOption', // 是否转码、转码质量
      'transcodeFromTypes' // 转码文件类型过滤，例如 'wav,flac' 之一的文件才允许转码
    ]),

    ...mapGetters('AudioPlayer', [
      'currentPlayingFile',
      'resumeHistroyDone',
      'transcodeBitRate',
    ]),

    displayCurrentTime() {
      if (this.isChangingCurrentTime) return this.changeCurrentTime;
      else return this.currentTime;
    }
  },

  watch: {
    playing (flag) {
      if (this.player.duration) {
        // 缓冲至可播放状态
        flag ? this.player.play() : this.player.pause()
      }
      // this.playLrc(flag);
    },

    // watch source -> media.load() -> canPlay -> player.play()
    source (url) {
      if (url) {
        // 加载新音频/视频文件
        this.player.media.load();
        this.loadLrcFile();
        this.updateMediaSessionMetadata();
        this.SET_PLAYING_TRANSCODE(this.checkCurrentPlayingFileShouldUseTranscoding());
      }
    },

    muted (flag) {
      // 切换静音状态
      this.player.muted = flag
    },

    volume (val) {
      // 屏蔽非法数值
      if (val < 0 || val > 1) {
        return
      }

      // 调节音量
      this.player.volume = val
    },
    rewindSeekMode(rewind) {
      if (rewind) {
        this.player.rewind(this.rewindSeekTime);
        this.SET_REWIND_SEEK_MODE(false);
      }
    },
    forwardSeekMode(forward) {
      if (forward) {
        this.player.forward(this.forwardSeekTime);
        this.SET_FORWARD_SEEK_MODE(false);
      }
    },
    currentTime(v) {
      if (this.isChangingCurrentTime) return;
      else this.changeCurrentTime = this.currentTime;
    },
    newCurrentTime(v) {
      if (v < 0) return;
      this.player.currentTime = v;
      this.SET_NEW_CURRENT_TIME(-1); // 标记时间已经更新到media上了
    },
    lyricOffsetSeconds() {
      this.updateLyric() // 强制更新一下歌词时间
    },
    lyricLines(lines) {
      this.lrcObj.setLyricObject(lines);
    },
    playbackRate() {
      this.applyPlaybackRate()
    },
    enableVisualizer(flag) {
      // 无论开关状态如何，都先停止等待首次点击，避免关闭后仍创建音频节点
      document.removeEventListener('click', this.onFirstUserGesture)
      if (flag) {
        // 开关的点击本身就是一次用户手势，可以直接初始化音频节点，无需刷新页面
        this.initAudioAnalyser()
      }
      // 开启时恢复用户选择的倍速，关闭时恢复原速
      this.applyPlaybackRate()
    },
  },

  created() {
    this.updateLyric = debounce(this.updateLyric, 100, true /* 首次更改应当立即生效，对后续更改防抖动 */); // 防抖动
  },

  methods: {
    formatSeconds,

    /**
     * 当 外部暂停（线控暂停、软件切换）、用户控制暂停、seek 时会触发本事件
     */
    onPause() {
      // console.log('onPause')
      this.updateLyric()
      this.PAUSE()
    },
    /**
     * 当播放器真正开始播放时会触发本事件
     */
    onPlaying() {
      // console.log('playing')
      this.updateLyric()
      this.PLAY()

      const memoSource = this.source; // 记住转码的source，到达时间前，如果source发生变化，则取消转码音轨，延后到下一次
      setTimeout(() => {
        if (this.source === memoSource) {
          this.checkNextPlayingFileShouldUseTranscodingAndPreTranscode();
        } else {
          console.log('source changed, cancel this pre transcoding request');
        }
      }, 30 * 1000);
    },
    /**
     * 当播放器缓冲区空，被迫暂停加载时会触发本事件
     */
    onWaiting() {
      // console.log('waiting')
      this.updateLyric()
      this.PLAY()
    },
    ...mapMutations('AudioPlayer', [
      'SET_DURATION',
      'SET_CURRENT_TIME',
      'PAUSE',
      'PLAY',
      'SET_TRACK',
      'NEXT_TRACK',
      'PREVIOUS_TRACK',
      'SET_CURRENT_LYRIC',
      'SET_CURRENT_LYRIC_LINE_NUMBER',
      'SET_LYRIC_LINES',
      'SET_VOLUME',
      'CLEAR_SLEEP_MODE',
      'SET_REWIND_SEEK_MODE',
      'SET_FORWARD_SEEK_MODE',
      'SET_AUDIO_ANALYSER',
      'RESUME_HISTROY_SECONDS_DONE',
      'SET_HAS_LYRIC',
      'SET_NEW_CURRENT_TIME',
      'SET_PLAYING_TRANSCODE',
    ]),

    onCanplay () {
      // 缓冲至可播放状态时触发 (只有缓冲至可播放状态, 才能获取媒体文件的播放时长)
      this.SET_DURATION(this.player.duration)

      // 部分浏览器在切换媒体源后会把 media.playbackRate 重置，这里重新应用倍速
      this.applyPlaybackRate()

      // 播放
      if (this.playing && this.player.currentTime !== this.player.duration) {
        this.player.play()
      }

      // 当音频文件在网页中加载完毕，可以播放时
      // 检查此前是否有需要恢复的历史进度，如果尚未恢复
      // 则设置currentTime到指定的时间点，然后标记已经恢复历史播放记录
      if (!this.resumeHistroyDone) {
        this.player.currentTime = this.resumeHistroySeconds;
        this.RESUME_HISTROY_SECONDS_DONE()
        this.$q.notify({message: "已恢复播放历史", timeout: 1000})
      }
    },

    // 应用倍速播放。倍速属于高级音频模式的一部分，未开启时强制原速。
    // 通过 media.preservesPitch 保持音调不变，避免人声变调。
    applyPlaybackRate() {
      if (!this.$refs.plyr || !this.$refs.plyr.player) return
      const media = this.$refs.plyr.player.media
      if (!media) return

      const rate = this.enableVisualizer ? this.playbackRate : 1.0
      media.defaultPlaybackRate = rate
      media.playbackRate = rate

      const preservesPitchKeys = ['preservesPitch', 'webkitPreservesPitch', 'mozPreservesPitch']
      preservesPitchKeys.forEach((key) => {
        if (key in media) media[key] = true
      })
    },

    // 初始化高级音频模式所需的音频节点（analyser/声道拆分合并/增益）
    initAudioAnalyser() {
      if (this.audioAnalyser) {
        return this.audioAnalyser
      }
      let audioCtx = null
      let audioSrc = null
      let graphConnected = false
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext
        if (!AudioContextClass) return null

        audioCtx = new AudioContextClass()
        const analyser = {
          left: audioCtx.createAnalyser(),
          right: audioCtx.createAnalyser(),
          audioCtx,
          splitter: audioCtx.createChannelSplitter(2),
          merger: audioCtx.createChannelMerger(2),
          audioSrc: null,
          gain: audioCtx.createGain(),
        }

        // 先创建好所有节点，最后再接管 media 的输出，避免中途异常导致声音丢失
        audioSrc = audioCtx.createMediaElementSource(this.player.media)
        analyser.audioSrc = audioSrc
        audioSrc.connect(analyser.splitter);
        analyser.splitter.connect(analyser.left, 0);
        analyser.splitter.connect(analyser.right, 1);
        audioSrc.connect(analyser.gain); // 默认直连
        analyser.gain.connect(audioCtx.destination);
        graphConnected = true

        // 某些浏览器中 AudioContext 可能以 suspended 状态启动，这里尝试恢复
        if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
          audioCtx.resume()
        }

        this.SET_AUDIO_ANALYSER(analyser)
        return analyser
      } catch (error) {
        // 音频源节点一旦创建，媒体输出就被接管了；若后续连接失败，这里补一条直达链路避免静音
        if (audioSrc && audioCtx && !graphConnected) {
          try {
            audioSrc.connect(audioCtx.destination)
          } catch (fallbackError) {
            console.warn('connect audio fallback failed: ', fallbackError)
          }
        }
        console.error('init audio analyser failed: ', error)
        this.$q.notify({
          message: `高级音频模式初始化失败：${error.message || error}`,
          color: 'negative',
          timeout: 3000,
        })
        return null
      }
    },

    // 首次用户点击时初始化音频节点，满足浏览器的自动播放策略
    onFirstUserGesture() {
      document.removeEventListener('click', this.onFirstUserGesture)
      if (!this.enableVisualizer) return
      this.initAudioAnalyser()
    },

    // AudioElement 重建后（例如切换布局），旧音频节点绑定的 media 已经失效，需要丢弃
    cleanupStaleAudioAnalyser() {
      const analyser = this.audioAnalyser
      if (!analyser || !analyser.audioSrc) return
      const sourceMedia = analyser.audioSrc.mediaElement
      if (sourceMedia && sourceMedia !== this.player.media) {
        try {
          analyser.audioCtx.close()
        } catch (error) {
          console.warn('close stale audio context failed: ', error)
        }
        this.SET_AUDIO_ANALYSER(null)
      }
    },

    updateLyric() {
      const currentTime = this.player.currentTime + this.lyricOffsetSeconds;
      if (this.lrcObj.updateTime(currentTime)) {
        // need update lyric text
        this.SET_CURRENT_LYRIC(this.lrcObj.getCurrentLyric(currentTime));
        this.SET_CURRENT_LYRIC_LINE_NUMBER(this.lrcObj.currentLineNumber);
      }
    },

    onTimeupdate () {
      // 当目前的播放位置已更改时触发
      this.SET_CURRENT_TIME(this.player.currentTime)
      // if (this.enablePIPLyrics) this.debouncedPlayLrc(false) // 开启桌面歌词后，用视频的time更新事件驱动歌词更新，false表示禁用掉LrcObject本身的事件更新

      if (this.hasLyric) {
        this.updateLyric();
      }
      if (this.sleepMode && this.sleepTime && Date.now() > this.sleepTime) {
        // Persist sleep mode settings
        this.$q.sessionStorage.set('sleepTime', null)
        this.$q.sessionStorage.set('sleepMode', false)
        this.PAUSE()
        this.CLEAR_SLEEP_MODE()
      }
    },

    onEnded () {
      // 当前文件播放结束时触发
      switch (this.playMode.name) {
        case "all repeat":
          // 循环播放
          if (this.queueIndex === this.queue.length - 1) {
            this.SET_TRACK(0)
          } else {
            this.NEXT_TRACK()
          }
          break
        case "repeat once":
          // 单曲循环
          this.player.currentTime = 0
          this.player.play()
          this.PLAY()
          break
        case "shuffle": {
          // 随机播放
          const index = Math.floor(Math.random()*this.queue.length)
          this.SET_TRACK(index)
          if (index === this.queueIndex) {
            this.player.currentTime = 0
          }
          break
        }
        default:
          // 顺序播放
          if (this.queueIndex === this.queue.length - 1) {
            this.PAUSE()
          } else {
            this.NEXT_TRACK()
          }
      }
    },

    onSeeked() {
      this.updateLyric();
    },

    createLrcObj () {
      this.lrcObj = new Lyric()
    },

    async loadLrcFile () {
      const token = this.$q.localStorage.getItem('jwt-token') || '';
      const fileHash = this.queue[this.queueIndex].hash;
      const url = `/api/media/check-lrc/${fileHash}?token=${token}`;

      try {
        // 首先向服务器查询是否有歌词
        const check_response = await this.$axios.get(url)
        if (!check_response.data.result) {
          console.log("无歌词");
          this.resetToNoLyricStatus();
          return;
        }

        // 有lrc歌词文件
        console.log('读入歌词');
        const lyricLines = check_response.data.lrc;
        // this.lrcObj.setLyricObject(lyricLines);
        this.SET_LYRIC_LINES(lyricLines);
        this.$nextTick(() => {
          this.updateLyric();
          this.SET_HAS_LYRIC(true);
        })
      } catch(error) {
        if (error.response) {
          // 请求已发出，但服务器响应的状态码不在 2xx 范围内
          if (error.response.status !== 401) {
            console.error(error);
            this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`);
          }
        } else {
          console.error(error)
          this.showErrNotif(error.message || error);
        }
        this.SET_HAS_LYRIC(false);
      }
    },

    resetToNoLyricStatus() {
      // 无歌词文件
      this.lrcObj.setLyric('');
      this.SET_CURRENT_LYRIC('');
      this.SET_LYRIC_LINES([]);
      this.SET_HAS_LYRIC(false);
    },

    updateMediaSessionMetadata() {
      console.log("try update media session")
      try {
        if (this.playWorkId == 0) {
          navigator.mediaSession.metadata = null;
        } else {
          navigator.mediaSession.metadata = new window.MediaMetadata({
            title: this.currentPlayingFile.title,
            artist: "",
            album: this.currentPlayingFile.workTitle,
            // artwork: this.visualPlayerCoverUrl,
            artwork: [
              // {
              //   src: this.genCoverUrl(this.playWorkId, "visualPlayerCover"), // 图像太大，safari上有时会出现加载失败的问题
              //   sizes: "600x600", // 随便写的尺寸
              //   type: "image/jpg",
              // },
              {
                src: this.genCoverUrl(this.playWorkId, "main"),
                sizes: "560x560",
                type: "image/jpeg",
              },
              {
                src: this.genCoverUrl(this.playWorkId, "240x240"),
                sizes: "240x240",
                type: "image/jpeg",
              },
              {
                src: this.genCoverUrl(this.playWorkId, "sam"),
                sizes: "100x100",
                type: "image/jpeg",
              },
            ]
          })
        }
      } catch (e) {
        console.warn("set mediasession failed, because: ", e)
      }
    },

    // type: in 'visualPlayerCover', 'main', 'sam', '240x240', # warning '360x360' is almost not exist in dlsite, do not use 360x360
    // 'visualPlayerCover' 默认是 'main'，如果用户有手动设置过可视化封面的话，则使用用户设置过的那个图片
    genCoverUrl(workId, type) {
      const token = this.$q.localStorage.getItem('jwt-token') || ''

      if (type == "visualPlayerCover") {
        return this.visualPlayerCoverUrl
          ? `${this.visualPlayerCoverUrl}?token=${token}`
          : ""
      } else if (workId != 0) {
        return `/api/cover/${workId}?type=${type}&token=${token}`
      } else {
        return ""
      }
    },

    onChangeSlider(v) {
      console.log("player current time is ", this.player.currentTime)
      console.log("slider change value to ", v)
      console.log("global current time is ", this.currentTime)
      this.player.currentTime = v;
    },
     onPanSlider(phase) {
      console.warn(" pan with phase = ", phase)
      if (phase == 'start') {
        this.isChangingCurrentTime = true;
        this.changeCurrentTime = this.currentTime;
      } else {
        // 延时一下，避免音频状态的值立即被更新到slider上
        setTimeout(() => {
          this.isChangingCurrentTime = false;
        }, 100);
      }
     },

    checkCurrentPlayingFileShouldUseTranscoding() {
      return this.transcodeOption !== TranscodeOption.OFF // 转码开关开启
          && this.transcodeFromTypes.includes(extnameWithoutDot(this.currentPlayingFile.title).toLowerCase()); // 文件类型符合要求
    },

    async checkNextPlayingFileShouldUseTranscodingAndPreTranscode() {
      if (this.transcodeOption === TranscodeOption.OFF) {
        return;
      }

      const nextPlayingFile = this.queue[this.queueIndex + 1];
      if (!nextPlayingFile) {
        return;
      }

      if (this.transcodeFromTypes.includes(extnameWithoutDot(nextPlayingFile.title).toLowerCase())) { // 文件类型符合要求
        // 可以预转码下一首
        console.log('pre transcode next file:', nextPlayingFile.title);
        const result = await ServerApi.askForTranscoding(nextPlayingFile.hash, this.transcodeBitRate);
        console.log('pre transcode request: ', result);
      }
    }
  },

  mounted () {
    // 初始化音量
    this.SET_VOLUME(this.player.volume);

    this.cleanupStaleAudioAnalyser()
    this.applyPlaybackRate()

    if (this.enableVisualizer) {
      // 需要用户手势后才能创建 AudioContext，这里等待首次点击
      document.addEventListener('click', this.onFirstUserGesture);
      if (this.$q.platform.is.safari && this.$q.platform.is.mobile) {
        this.$q.notify({
          message: "监测到safari平台上开启了音频可视化功能，注意移动端safari有bug，如果没有声音的话，请关闭音频可视化功能",
          timeout: 5000
        })
      }
    }

    this.createLrcObj();
    if (this.source) {
      this.loadLrcFile();
    }
  },
}
</script>

<style scoped>
.vue-plyr {
  /* visibility: hidden; */
  /*display: none;*/
  width: 1px;
    height: 1px;
    overflow: hidden;
    top: 0px;
    left: 0px;
    position: absolute;
}

</style>
