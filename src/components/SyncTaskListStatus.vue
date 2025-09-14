<!--转码状态实时显示-->
<template>
  <div class="q-pa-lg">
    <div class="row">
      <div class="text-h6">任务列表</div>
      <q-btn class="q-mx-lg" color="grey" @click="checkStatus">刷新</q-btn>
    </div>
    <q-list>
      <q-item v-for="task in taskList" :key="task.id">
        <q-item-section>
          <q-item-label>{{ task.code }}</q-item-label>
          <q-item-label caption>{{ task.id }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label>{{ task.status }}</q-item-label>
          <q-item-label caption>finished:{{ task.finished }}</q-item-label>
          <q-item-label caption>error:{{ task.error }}</q-item-label>
          <q-item-label caption>stop:{{ task.stop }}</q-item-label>
        </q-item-section>
        <q-item-section top side>
          <div class="text-grey-8 q-gutter-xs">
            <q-btn v-if="task.finished" color="red" class="gt-xs" size="12px" flat dense round icon="delete" @click="onDeleteTask(task.id)" />
            <q-btn v-if="!task.finished" color="yello" class="gt-xs" size="12px" flat dense round icon="stop"  @click="onStopTask(task.id)"/>
            <q-btn v-if="task.finished" color="grey" class="gt-xs" size="12px" flat dense round icon="refresh"  @click="onRestartTask(task.id)"/>
          </div>
        </q-item-section>
      </q-item>
    </q-list>
  </div>
</template>

<script>
import { ServerApi } from "../utils"
import NotifyMixin from '../mixins/Notification.js'

export default {
  name: 'TranscodingStatus',

  mixins: [NotifyMixin],

  computed: {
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
      taskList: [],
      intervalId: 0,
      refreshIntervalMs: 1000,
    }
  },

  methods: {
    async checkStatus() {
      const list = await ServerApi.getSyncTaskListStatus();
      // console.log('transcode status: ', status);
      this.taskList = list;
    },

    resetChecker() {
      this.checkStatus();
      this.intervalId = setInterval(() => {
        this.checkStatus();
      }, this.refreshIntervalMs);
      console.log('start transcoding interval check', this.trackHash, this.intervalId);
    },

    async onDeleteTask(taskId) {
      try {
        const success = await ServerApi.deleteSyncTask(taskId);
        if (success) {
          this.showSuccNotif("delete task success");
        }
      } catch (e) {
        this.showErrNotif("delete task failed: " + e.message)
      }

      await this.checkStatus();
    },

    async onStopTask(taskId) {
      try {
        const success = await ServerApi.stopSyncTask(taskId);
        if (success) {
          this.showSuccNotif("stop task success");
        }
      } catch (e) {
        this.showErrNotif("stop task failed: " + e.message)
      }
      await this.checkStatus();
    },

    async onRestartTask(taskId) {
      try {
        const success = await ServerApi.restartSyncTask(taskId);
        if (success) {
          this.showSuccNotif("restart task success");
        }
      } catch (e) {
        this.showErrNotif("restart task failed: " + e.message)
      }

      await this.checkStatus();
    },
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