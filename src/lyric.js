// const { formatTimeLabel, getNow, noop, parseExtendedLyric, tagRegMap, timeExp, timeFieldExp, timeoutTools } = require('./utils.js')

// helper tools

const timeFieldExp = /^(?:\[[\d:.]+\])+/g
const timeExp = /\d{1,3}(:\d{1,3}){0,2}(?:\.\d{1,3})/g

const tagRegMap = {
  title: 'ti',
  artist: 'ar',
  album: 'al',
  offset: 'offset',
  by: 'by',
}

const getNow = typeof performance == 'object' && performance.now ? performance.now.bind(performance) : Date.now.bind(Date)

const noop = function() {}
const timeoutTools = {
  invokeTime: 0,
  animationFrameId: null,
  timeoutId: null,
  callback: null,
  thresholdTime: 200,

  run() {
    this.animationFrameId = window.requestAnimationFrame(() => {
      this.animationFrameId = null
      let diff = this.invokeTime - getNow()
      // console.log('diff', diff)
      if (diff > 0) {
        if (diff < this.thresholdTime) {
          this.run()
          return
        }
        return this.timeoutId = setTimeout(() => {
          this.timeoutId = null
          this.run()
        }, diff - this.thresholdTime)
      }

      // console.log('diff', diff)
      this.callback(diff)
    })
  },
  start(callback = noop, timeout = 0) {
    // console.log(timeout)
    this.callback = callback
    this.invokeTime = getNow() + timeout

    this.run()
  },
  clear() {
    if (this.animationFrameId) {
      window.cancelAnimationFrame(this.animationFrameId)
      this.animationFrameId = null
    }
    if (this.timeoutId) {
      window.clearTimeout(this.timeoutId)
      this.timeoutId = null
    }
    this.callback = null
  },
}

const t_rxp_1 = /^0+(\d+)/
const t_rxp_2 = /:0+(\d+)/g
const t_rxp_3 = /\.0+(\d+)/
const formatTimeLabel = (label) => {
  return label.replace(t_rxp_1, '$1')
    .replace(t_rxp_2, ':$1')
    .replace(t_rxp_3, '.$1')
}

const parseExtendedLyric = (lrcLinesMap, extendedLyric) => {
  const extendedLines = extendedLyric.split(/\r\n|\n|\r/)
  for (let i = 0; i < extendedLines.length; i++) {
    const line = extendedLines[i].trim()
    let result = timeFieldExp.exec(line)
    if (result) {
      const timeField = result[0]
      const text = line.replace(timeFieldExp, '').trim()
      if (text) {
        const times = timeField.match(timeExp)
        if (times == null) continue
        for (let time of times) {
          const timeStr = formatTimeLabel(time)
          const targetLine = lrcLinesMap[timeStr]
          if (targetLine) targetLine.extendedLyrics.push(text)
        }
      }
    }
  }
}

// Lyric defination

const tags = {
  title: '',
  artist: '',
  album: '',
  offset: 0,
  by: '',
}

class Lyric {
  constructor(
    onSetLyricLines = noop,
    onPlay = noop,
    lyric = '',
    extendedLyrics = [],
    // offset = 150,
    offset = 0, 
    playbackRate = 1,
    isRemoveBlankLine = true,
  ) {
    this.lyric = lyric
    this.extendedLyrics = extendedLyrics
    this.tags = { ...tags }
    this.lines = []
    this.onPlay = onPlay
    this.onSetLyricLines = onSetLyricLines
    this.isPlay = false
    this.curLineNum = 0
    this.maxLine = 0
    this.offset = offset
    this.isRemoveBlankLine = isRemoveBlankLine
    this._playbackRate = playbackRate
    this._performanceTime = 0
    this._startTime = 0
    this._precomputed_offset = 0 // 计算构造函数中的offset和lyric文本中offset累加之后的值

    this._init()
  }

  _initTimeStates() {
    // 新的歌词状态逻辑
    this.currentSeconds = -1 // 当前播放时间
    this.currentLineNumber = 0 // 当前显示的歌词行数，从0开始
    this.minBoundSeconds = Infinity // 当前歌词的时间范围，最小值，秒
    this.maxBoundSeconds = -Infinity // 当前歌词的时间范围，最大值，秒
  }

  _init() {
    this._initTimeStates();

    if (this.lyric == null) this.lyric = ''
    if (this.extendedLyrics == null) this.extendedLyrics = []
    this._initTag()
    this._initLines()
    this.onSetLyricLines(this.lines)
    // this.updateTime(0)
  }

  _initTag() {
    this.tags = { ...tags }
    for (let tag of Object.keys(tags)) {
      const matches = this.lyric.match(new RegExp(`\\[${tagRegMap[tag]}:([^\\]]*)]`, 'i'))
      if (matches) {
        // @ts-expect-error
        this.tags[tag] = matches[1]
      }
    }
    if (this.tags.offset) {
      let offset = parseInt(this.tags.offset)
      this.tags.offset = Number.isNaN(offset) ? 0 : offset
    } else {
      this.tags.offset = 0
    }
    this._precomputed_offset = Math.trunc(this.tags.offset + this.offset);
  }

  _initLines() {
    this.lines = []
    const lines = this.lyric.split(/\r\n|\n|\r/)
    const linesMap = {}
    const length = lines.length
    for (let i = 0; i < length; i++) {
      const line = lines[i].trim()
      let result = timeFieldExp.exec(line)
      if (result) {
        const timeField = result[0]
        const text = line.replace(timeFieldExp, '').trim()
        if (text || !this.isRemoveBlankLine) {
          const times = timeField.match(timeExp)
          if (times == null) continue
          for (let time of times) {
            const timeStr = formatTimeLabel(time)
            if (linesMap[timeStr]) {
              linesMap[timeStr].extendedLyrics.push(text)
              continue
            }
            const timeArr = timeStr.split(':')
            if (timeArr.length > 3) continue
            else if (timeArr.length < 3) for (let i = 3 - timeArr.length; i--;) timeArr.unshift('0')
            if (timeArr[2].includes('.')) timeArr.splice(2, 1, ...timeArr[2].split('.'))

            linesMap[timeStr] = {
              time: parseInt(timeArr[0]) * 60 * 60 * 1000 + parseInt(timeArr[1]) * 60 * 1000 + parseInt(timeArr[2]) * 1000 + parseInt(timeArr[3] || '0'),
              text,
              extendedLyrics: [],
            }
          }
        }
      }
    }

    for (const lrc of this.extendedLyrics) parseExtendedLyric(linesMap, lrc)
    this.lines = Object.values(linesMap)
    this.lines.sort((a, b) => {
      return a.time - b.time
    })
    this.maxLine = this.lines.length - 1
  }

  _currentTime() {
    return (getNow() - this._performanceTime) * this._playbackRate + this._startTime
  }

  // line number start from 0
  _findCurLineNum(curTime, startIndex = 0) {
    if (curTime <= 0) return 0
    const length = this.lines.length
    for (let index = startIndex; index < length; index++) if (curTime <= this.lines[index].time) return index === 0 ? 0 : index - 1
    return length - 1
  }

  _handleMaxLine() {
    this.onPlay(this.curLineNum, this.lines[this.curLineNum].text)
    this.pause()
  }

  _refresh() {
    this.curLineNum++
    // console.log('curLineNum time', this.lines[this.curLineNum].time)
    if (this.curLineNum >= this.maxLine) { this._handleMaxLine(); return }

    let curLine = this.lines[this.curLineNum]

    const currentTime = this._currentTime()
    const driftTime = currentTime - curLine.time

    if (driftTime >= 0 || this.curLineNum === 0) {
      let nextLine = this.lines[this.curLineNum + 1]
      const delay = (nextLine.time - curLine.time - driftTime) / this._playbackRate

      if (delay > 0) {
        if (this.isPlay) {
          timeoutTools.start(() => {
            if (!this.isPlay) return
            this._refresh()
          }, delay)
        }
        this.onPlay(this.curLineNum, curLine.text)
      } else {
        let newCurLineNum = this._findCurLineNum(currentTime, this.curLineNum + 1)
        if (newCurLineNum > this.curLineNum) this.curLineNum = newCurLineNum - 1
        this._refresh()
      }
      return
    }

    this.curLineNum = this._findCurLineNum(currentTime, this.curLineNum) - 1
    this._refresh()
  }

  /**
   * Play lyric
   * @param time play time, unit: ms
   */
  play(curTime = 0) {
    if (!this.lines.length) return
    this.pause()
    this.isPlay = true

    this._performanceTime = getNow() - Math.trunc(this.tags.offset + this.offset)
    this._startTime = curTime
    // this._offset = this.tags.offset + this.offset

    this.curLineNum = this._findCurLineNum(this._currentTime()) - 1

    this._refresh()
  }

  /**
   * Pause lyric
   */
  pause() {
    if (!this.isPlay) return
    this.isPlay = false
    timeoutTools.clear()
    if (this.curLineNum === this.maxLine) return
    const curLineNum = this._findCurLineNum(this._currentTime())
    if (this.curLineNum !== curLineNum) {
      this.curLineNum = curLineNum
      this.onPlay(curLineNum, this.lines[curLineNum].text)
    }
  }

  /**
   * Set playback rate
   * @param playbackRate playback rate
   */
  setPlaybackRate(playbackRate) {
    this._playbackRate = playbackRate
    if (!this.lines.length) return
    if (!this.isPlay) return
    this.play(this._currentTime())
  }

  /**
   * Set lyric
   * @param lyricStr lyric file text
   * @param extendedLyricStrs extended lyric file text array, for example lyric translations
   */
  setLyric(lyric, extendedLyrics = []) {
    // console.log(extendedLyrics)
    if (this.isPlay) this.pause()
    this.lyric = lyric
    this.extendedLyrics = extendedLyrics
    this._init()
  }

  /**
   * 直接设置形如下面这样的解析好的歌词对象
   * [
        {
            "time": 3040,
            "text": "test2 1",
            "extLrc": []
        },
        {
            "time": 6540,
            "text": "test2 2",
            "extLrc": []
        },
        {
            "time": 9000,
            "text": "test2 3",
            "extLrc": []
        }
    ]
   * @param {object} lyricObject 
   */
  setLyricObject(lyricObject) {
    this._initTimeStates();
    this.tags = { ...tags }; // 先忽略掉这些tags设置
    this._precomputed_offset = Math.trunc(this.tags.offset + this.offset);
    this.lines = lyricObject.slice(0);
  }

  /**
   * update time seconds and return whether the lyric should be changed
   * time in seconds
   */
  updateTime(seconds) {
    if (this.lines.length === 0) return false;
    if (this.minBoundSeconds <= seconds && seconds < this.maxBoundSeconds) {
        return false; // no need to update
    }
    
    const milliseconds = seconds * 1000 + this._precomputed_offset;
    const quickSearchIndex = this.currentLineNumber > 0 && seconds > this.maxBoundSeconds ? this.currentLineNumber : 0;
    const line = this._findCurLineNum(milliseconds, quickSearchIndex);

    const lyric = this.lines[line];

    // | *   <   lyric    >|
    if (milliseconds < lyric.time) {
      this.minBoundSeconds = line == 0 ? 0 : this.lines[line - 1].time / 1000; // 播放时间在当前歌词时间之前的话，则讲区域选择在前一个歌词区间内
      this.maxBoundSeconds = lyric.time / 1000;

    // | *   <   lyric    >|
    } else {
      if (line + 1 < this.lines.length) {
        // 不是最后一条歌词
        if (lyric.timeEnd !== undefined) {
          // 当前歌词有终止时间，需要判断播放时间是否已经超出终止时间
          if (milliseconds < lyric.timeEnd) { // 没有超出
            this.minBoundSeconds = lyric.time / 1000;
            this.maxBoundSeconds = lyric.timeEnd / 1000;
          } else { // 已经超出，当前歌词其实已经结束，下次更新时间时下一条歌词
            this.minBoundSeconds = lyric.timeEnd / 1000;
            this.maxBoundSeconds = this.lines[line + 1].time / 1000;
          }
        } else {
          this.minBoundSeconds = lyric.time / 1000;
          this.maxBoundSeconds = this.lines[line + 1].time / 1000;
        }
      } else {
        // 最后一个歌词，无需继续更新
        this.minBoundSeconds = lyric.time / 1000;
        this.maxBoundSeconds = (lyric.timeEnd || Infinity) / 1000;
      }
    }
    this.currentLineNumber = line;
    return true; // outsider need get new lyric text by call getCurrentLyric()
  }

  /**
   * @param {*} currentTime 秒，可选的当前时间，如果提供，能够在更精准的结束时提前返回无歌词状态
   * @returns current display lyric
   */
  getCurrentLyric(currentTime) {
    const noopLyric = "...";
    if (this.lines.length === 0) return noopLyric;
    if (currentTime) {
      const milliseconds = currentTime * 1000 + this._precomputed_offset;
      const lyric = this.lines[this.currentLineNumber];
      if (lyric.time <= milliseconds && milliseconds <= (lyric.timeEnd || Infinity)) {
        return lyric.text;
      } else {
        return noopLyric;
      }
    } else {
      return this.lines[this.currentLineNumber].text;
    }
  }
}

export default Lyric;
