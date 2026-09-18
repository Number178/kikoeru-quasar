<template>
  <div>
    <div class="text-h2">同步</div>
    <div class="q-pa-lg">
      <q-select
        v-model="selectRootFolder"
        label="存储库目录"
        :options="rootFolders"
        :option-value="opt => Object(opt) === opt && 'name' in opt ? opt.name : null"
        :option-label="opt => Object(opt) === opt && 'name' in opt ? `${opt.name}: ${opt.path}` : '- Null -'"
        :option-disable="opt => Object(opt) === opt ? opt.inactive === true : true"
      >
        <template v-slot:hint>
          保存路径：{{ selectRootFolder ? selectRootFolder.path : '-' }}
        </template>
    </q-select>

      <q-banner v-if="remoteRootFolderCount > 0" dense class="bg-blue-1 text-blue-10 q-mt-sm">
        <template v-slot:avatar>
          <q-icon name="info" />
        </template>
        当前有 {{ remoteRootFolderCount }} 个远程媒体库（OpenList）未出现在上方列表中：远程库为只读，不支持作为同步写入的目标。
      </q-banner>

      <q-input v-model="host" label="服务器地址" hint="服务器地址，http://xxxxx，末尾不要有斜杠" :rules="[val => !!val || 'require host']" />
      <q-input v-model="metaApi" label="meta请求模板" >
        <template v-slot:prepend>
          <q-btn round dense flat icon="refresh" @click="metaApi = defaultMetaApi"/>
        </template>
      </q-input>
      <q-input v-model="trackApi" label="track请求模板" >
        <template v-slot:prepend>
          <q-btn round dense flat icon="refresh" @click="trackApi = defaultTrackApi"/>
        </template>
      </q-input>

      <q-input
        v-model="filter"
        label="番号"
        hint="RJxxxxxxxx"
        @change="onFilterSubmit"
        :rules="[val => filterValidateRegex.test(val) || 'require code like RJxxxxxxxx or VJxxxxxx']" 
      >
        <template v-slot:append>
          <q-btn round dense flat icon="search" @click="onFilterSubmit"/>
        </template>
      </q-input>
    </div>

    <q-dialog v-model="showTrackList" seamless>
      <SyncTrackListEditor :tracks="tracks" @confirmSync="onConfirmSync" />
    </q-dialog>

    <SyncTaskListStatus />
  </div>
</template>

<script>
import { ServerApi } from 'src/utils.js';
import NotifyMixin from '../../mixins/Notification.js'
import SyncTaskListStatus from 'src/components/SyncTaskListStatus';
import SyncTrackListEditor from 'src/components/SyncTrackListEditor';

const STORAGE_SYNC_ROOT_NAME_KEY = "syncRootFolderName";
const STORAGE_SYNC_META_API_KEY = "syncMetaApi";
const STORAGE_SYNC_TRACK_API_KEY = "syncTrackApi";
const STORAGE_SYNC_HOST_KEY = "syncHost";

export default {
  name: 'Syncer',

  components: {
    SyncTaskListStatus,
    SyncTrackListEditor,
  },

  mixins: [NotifyMixin],

  data () {
    return {
      host: "",
      metaApi: "",
      trackApi: "",

      // for reset
      defaultMetaApi: "/api/workInfo/{code_for_the_work}",
      defaultTrackApi: "/api/tracks/{code_for_the_work}",

      filter: "",
      filterValidateRegex: /^[A-Za-z]{2}((\d{6})|(\d{8}))$/,

      selectRootFolder: null,
      remoteRootFolderCount: 0,
      rootFolders: [
        // {
        //   name: "someName",
        //   path: "/directory/to/root/path"
        // }
      ],
      showTrackList: false,
      tracks: [],

    }
  },

  methods: {
    async onFilterSubmit() {
      try {
        const tracks = await ServerApi.getSyncInfo(this.host, this.metaApi, this.trackApi, this.filter.toUpperCase());
        console.log("syncer track list: ", tracks);
        this.tracks = tracks;
        this.showTrackList = true;
      } catch (e) {
        this.showErrNotif(`get info failed: ${e.message}`);
      }
    },

    async onConfirmSync(tracks) {
      console.log("confim sync: ", tracks);
      const taskId = await ServerApi.newSyncTask(
        this.host,
        this.filter.toUpperCase(),
        this.selectRootFolder.name,
        true, // always overwrite
        tracks,
      );
      console.log("sync task id: ", taskId);
    }
  },

  watch: {
    selectRootFolder(folderObj) {
      if (folderObj && folderObj.name) {
        this.$q.localStorage.set(STORAGE_SYNC_ROOT_NAME_KEY, folderObj.name);
      }
    },

    host(v) {
      if (v.endsWith("/")) {
        this.host = v.substring(0, v.length - 1);
      }
      this.$q.localStorage.set(STORAGE_SYNC_HOST_KEY, v);
    },
    
    metaApi(v) {
      this.$q.localStorage.set(STORAGE_SYNC_META_API_KEY, v);
    },

    trackApi(v) {
      this.$q.localStorage.set(STORAGE_SYNC_TRACK_API_KEY, v);
    }
  },

  async mounted() {
    const config = await ServerApi.getServerConfig();
    console.log("rootFolders: ", config.rootFolders);

    // 同步是写入行为，只能以本地媒体库为目标：远程只读库（openlist）不出现在候选列表里
    const localRootFolders = (config.rootFolders || []).filter(rf => (rf.type || 'local') === 'local');
    this.remoteRootFolderCount = (config.rootFolders || []).length - localRootFolders.length;
    this.rootFolders = localRootFolders;

    // 尝试配置一个默认的rootFolder
    let tryRootObj = null;
    if (this.$q.localStorage.has(STORAGE_SYNC_ROOT_NAME_KEY)) {
      const name = this.$q.localStorage.getItem(STORAGE_SYNC_ROOT_NAME_KEY)
      tryRootObj = localRootFolders.filter(x => x.name == name)[0];
    }
    if (tryRootObj) {
      this.selectRootFolder = tryRootObj;
    } else {
      this.selectRootFolder = localRootFolders[0];
    }

    // 配置
    if (this.$q.localStorage.has(STORAGE_SYNC_HOST_KEY)) {
      this.host = this.$q.localStorage.getItem(STORAGE_SYNC_HOST_KEY);
    }
    if (this.$q.localStorage.has(STORAGE_SYNC_META_API_KEY)) {
      this.metaApi = this.$q.localStorage.getItem(STORAGE_SYNC_META_API_KEY);
    } else {
      this.metaApi = this.defaultMetaApi;
    }
    if (this.$q.localStorage.has(STORAGE_SYNC_TRACK_API_KEY)) {
      this.trackApi = this.$q.localStorage.getItem(STORAGE_SYNC_TRACK_API_KEY);
    } else {
      this.trackApi = this.defaultTrackApi;
    }
  },

  created () {

  }
}
</script>