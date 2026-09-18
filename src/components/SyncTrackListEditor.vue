<!--转码状态实时显示-->
<template>
  <q-card style="width: 90vw; max-width: 90vw; height: 80vh; max-height: 80vh;">
    <q-card-section class="row justify-between items-center full-width">
      <div class="text-h5">同步文件选择</div>
      <div>
        <q-btn color="primary" class="primary q-mr-lg" v-close-popup @click="confirmSync">确认同步</q-btn>
        <q-btn color="red" icon="close" v-close-popup />
      </div>
    </q-card-section>

    <div v-if="selectedSize > 0">已选择 {{ formatBytes(selectedSize, 1) }}</div>

    <q-scroll-area style="height: 70%; max-width: 100%;">
      <q-tree 
        class="q-px-lg"
        :nodes="internalTracks"
        default-expand-all
        node-key="relativePath"
        label-key="title"
        children-key="children"
      >
        <template v-slot:default-header="prop">
          <div class="row items-center justify-between full-width	">
            <div>
              <q-checkbox :value="[false, 'maybe', true][prop.node.selection]" @input="onClickNode(prop.node)" />
              <span>{{ prop.node.title }}</span>
            </div>


            <div class="row iterms-center justify-between col-2">
              <div v-if="prop.node.type !== 'folder'">{{ getExtensionWithoutDot(prop.node.title) }}</div>
              <div v-if="prop.node.size > 0" style="width: 50pt">{{ formatBytes(prop.node.size, 1) }}</div>
            </div>
          </div>
        </template>
      </q-tree>
    </q-scroll-area>


  </q-card>
</template>

<script>

import path from 'path';
import { deepCopy, formatBytes, getExtensionWithoutDot, ServerApi } from 'src/utils';

const Selection = {
  No: 0,
  Some: 1,
  Yes: 2,
};

export default {
  name: 'SyncTrackListEditor',

  props: {
    tracks: {
      type: Array,
      required: true
    },
  },

  data() {
    return {
      internalTracks: [],
      selectedSize: 0,
    }
  },

  watch: {
    tracks(v) {
      this.setupNewTracks(v);
    }
  },

  methods: {
    formatBytes,
    getExtensionWithoutDot,
    onClickNode(node) {
      // 如果当前节点有子节点，则刷新所有子节点
      if (node.selection >= Selection.Some) {
        // 关闭所有子项下载
        this.setSelectionAll(node, Selection.No);
      } else {
        // 允许所有子项下载
        this.setSelectionAll(node, Selection.Yes);
      }
    },

    setSelectionAll(trackNode, selection) {
      trackNode.selection = selection;
      if (trackNode.type === "folder" && trackNode.children) {
        trackNode.children.forEach(childNode => {
          this.setSelectionAll(childNode, selection);
        });
      }

      this.selectedSize = this.refreshTracks(this.internalTracks);
    },

    // track选择改变后，重新刷新整棵树
    // 返回已选择的总大小
    refreshTracks(tracks) {
      // 深度优先遍历
      for (let track of tracks) {
        if (track.type === "folder" && track.children) {
          const selectedSize = this.refreshTracks(track.children);
          track.size = selectedSize;

          if (track.children.every(node => node.selection == 2)) {
            track.selection = Selection.Yes;
          } else if (track.children.every(node => node.selection == 0)) {
            track.selection = Selection.No;
          } else {
            track.selection = Selection.Some;
          }
        }
      }

      return this.sumSelectedSize(tracks);
    },

    // 如果没有size数据，就返回0
    sumSelectedSize(tracks) {
      // 计算子项总大小
      const subSizes = tracks
        .filter(x => x.selection !== Selection.No)
        .map(x => x.size)
        .filter(x => typeof(x) == 'number');

      if (subSizes.length > 0) {
        return subSizes.reduceRight((a,b)=>a+b);
      } else {
        return undefined;
      }
    },

    // 给每一个track下载选择赋状态
    // 原地修改
    assignTrackSelectionStatus(tracks, rootPath = "") {
      tracks.forEach(track => {
        // 0 for not select
        // 1 for some select in children
        // 2 for full selection in children or select current in leaf
        // default select all
        track.selection = Selection.Yes; 
        track.relativePath = path.join(rootPath, track.title);

        if (track.type === "folder" && track.children) {
          this.assignTrackSelectionStatus(track.children, track.relativePath);
        }
      });
    },

    // 确认开始同步
    confirmSync() {
      const confirmTracks = this.cleanSyncOnlyTracks(deepCopy(this.internalTracks));
      this.$emit('confirmSync', confirmTracks);
    },

    // 确认上传时，清理tracks标记，保留需要下载的tracks
    cleanSyncOnlyTracks(tracks) {
      const ret = tracks.filter(x => x.selection !== Selection.No);
      ret.forEach(track => {
        if (track.type === "folder" && track.children) {
          track.children = this.cleanSyncOnlyTracks(track.children);
        }
        delete track.selection;
      });
      return ret;
    },

    setupNewTracks(tracks) {
      const newTracks = deepCopy(tracks);
      this.assignTrackSelectionStatus(newTracks);
      this.selectedSize = this.refreshTracks(newTracks);
      this.internalTracks = newTracks;
    }
  },

  mounted() {
    this.setupNewTracks(this.tracks);
  }
}
</script>

<style lang="sass" scoped>

</style>