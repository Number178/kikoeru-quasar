<template>
    <q-dialog v-bind:value="value" v-on:input="$emit('input')" persistent position="bottom">
      <q-card class="q-pb-xl">
        <q-card-section>
          <div class="row items-center no-wrap">
            <div class="col">睡眠倒计时</div>
            <div class="col-auto">
              <q-btn flat label="关闭窗口" color="primary" v-close-popup />
            </div>
          </div>
        </q-card-section>
        <div class="q-pa-md">
          <q-input filled v-model="mannulMinutes" dense type="number" :rules="[val => val >= 0]">
            <template v-slot:prepend>
              <span class="text-subtitle2">设置</span>
            </template>
            <template v-slot:append>
              <span class="text-subtitle2">分钟后停止播放</span>
            </template>
          </q-input>

          <q-slider
            v-model="countDownValue"
            color="primary"
            markers
            snap
            :min="0"
            :max="10"
          />
        </div>

        <div class="row justify-center" v-if="showCountTimer">
          <div class="text-subtitle2">
            倒计时中，还剩<span class="text-warning">{{ countTimerRemainMinutes }}分钟{{ countTimerRemainSeconds }}秒</span>停止播放
          </div>
        </div>

        <div class="row justify-between">
          <q-card-actions>
            <q-btn v-if="sleepMode" flat label="取消倒计时" color="primary" @click="clearSleepTimer" :disable="!sleepMode" v-close-popup />
          </q-card-actions>

          <q-card-actions align="right">
            <q-btn flat :label="sleepMode ? '重新倒计时' : '开始倒计时'" color="primary" @click="setSleepTimer" v-close-popup />
          </q-card-actions>
        </div>

      </q-card>
    </q-dialog>
</template> 

<script>
import { mapState, mapMutations } from 'vuex'
import { date } from 'quasar';

export default {
  name: 'CountDownSleepMode',

  // v-model: showTimer from MainLayout
  props: ['value'],

  data() {
    return {
      countDownValue: 0, // 1分 3分 5分 10分 20分 30分 45分 60分 90分 120分
      mannulMinutes: 0,

      showCountTimer: false,
      countTimerRemainMills: 0,
      countTimerIntervalId: 0,
    }
  },

  computed: {
    ...mapState('AudioPlayer', [
      'sleepTime',
      'sleepMode'
    ]),

    isDarkModeOn() {
      return this.$q.dark.isActive;
    },
    
    hour() {
      return parseInt(this.time.split(":")[0])
    },

    minute() {
      return parseInt(this.time.split(":")[1])
    },
    
    countDownMinutes() {
      if (this.countDownValue < 0) return 0;
      return [0, 1, 3, 5, 10, 20, 30, 45, 60, 90, 120][this.countDownValue];
    },

    countTimerRemainMinutes() {
      return Math.floor(this.countTimerRemainMills / 1000 / 60)
    },

    countTimerRemainSeconds() {
      return Math.floor(this.countTimerRemainMills / 1000) % 60
    },
  },

  mounted() {
    try {
      if (this.$q.sessionStorage.getItem('sleepMode')) {
        this.SET_SLEEP_TIMER(this.$q.sessionStorage.getItem('sleepTime'));
      }
    } catch {
      console.log('Web Storage API error');
    }
  },

  watch: {
    // v-model: showTimer from MainLayout
    value(visible) {
      this.setCountDownTimer(visible && this.sleepMode);
      if (visible) {
        if (!this.sleepMode) {
          const currentTime = new Date();
          this.time = currentTime.getHours().toString().padStart(2, '0') + ':' + currentTime.getMinutes().toString().padStart(2, '0');          
        } else {
          const d = new Date(this.sleepTime);
          this.time = date.formatDate(d, "HH:mm")
        }
      }
    },

    countDownValue() {
      this.mannulMinutes = this.countDownMinutes;
    },

    mannulMinutes(v) {
      if (v < 0) {
        this.$nextTick(() => {
          this.mannulMinutes = 0;
        })
      }
    },
  },

  methods: {
    ...mapMutations('AudioPlayer', [
      'SET_SLEEP_TIMER',
      'CLEAR_SLEEP_MODE'
    ]),

    fnMarkerLabel(value) {
      return `${value}m`
    },

    setSleepTimer() {
      if (this.mannulMinutes <= 0) {
        this.$q.notify({
          message: "倒计时失败，时长不能小于0",
          color: 'negative',
          icon: 'bedtime',
          timeout: 2000
        })
      }
      const pauseDate = date.addToDate(new Date(), { seconds: this.mannulMinutes * 60 })
      const pauseTimestamp = pauseDate.getTime();
      this.SET_SLEEP_TIMER(pauseTimestamp); // 用时间戳作为停止播放的标准，避免各种日期字符串操作

      // Persist sleep timer
      try {
        this.$q.sessionStorage.set('sleepTime', pauseTimestamp);
        this.$q.sessionStorage.set('sleepMode', true);
      } catch {
        console.log('Web Storage API error');
      }
      this.showSuccNotif(`${this.mannulMinutes}分钟后，于${date.formatDate(pauseDate, 'HH:mm:ss')}停止播放`);
      this.setCountDownTimer(true);
    },

    clearSleepTimer() {
      this.CLEAR_SLEEP_MODE();
      try {
        this.$q.sessionStorage.set('sleepTime', null);
        this.$q.sessionStorage.set('sleepMode', false);
      } catch {
        console.log('Web Storage API error');
      }
      this.showSuccNotif('已关闭睡眠模式');
      this.setCountDownTimer(false);
    },

    showSuccNotif (message) {
      this.$q.notify({
        message,
        color: 'primary',
        icon: 'bedtime',
        timeout: 2000
      })
    },

    // 只是用来显示倒计时剩余时间，和真正的倒计时无关
    updateCountDownTimer() {
      // console.warn("timer tick")
      this.countTimerRemainMills = this.sleepTime - Date.now();
    },

    // 显示倒计时时钟
    setCountDownTimer(enable) {
      if (!enable) {
        this.showCountTimer = false;
        clearInterval(this.countTimerIntervalId);
        return;
      }

      this.updateCountDownTimer();

      this.showCountTimer = true;
      this.countTimerIntervalId = setInterval(() => {
        this.updateCountDownTimer();
      }, 1000);
    }
  }
}
</script>