<template>
  <q-card>
    <q-card-section class="q-pb-sm">
      <div class="text-body1">修改作品信息</div>
    </q-card-section>

    <q-card-section class="q-pt-none">
      <div style="min-width: 300px">
        <q-input v-model="editTitle" filled label="编辑标题" />
      </div>
    </q-card-section>

    <q-card-section class="q-pt-none">
      <q-chip size="md" class="shadow-4" color="primary">
        {{ editCircle.name }}
      </q-chip>
      <q-btn round color="deep-orange" icon="swap_horiz" size="sm" class="q-ml-lg" @click="changeCircle"></q-btn>
    </q-card-section>

    <q-card-section class="q-pt-none">
      <!-- 标签 -->
      <div class="q-px-none q-py-sm">
        <q-chip 
          v-for="tag, index in editTags" 
          :key=tag.name 
          size="md" 
          class="shadow-4" 
          color="secondary"
          removable
          @remove="removeTagAt(index)"
        >
          {{ tag.name }}
        </q-chip>
        <q-btn round color="deep-orange" icon="add" size="sm" class="q-ml-lg" @click="addTag"></q-btn>
      </div>
    </q-card-section>

    <q-card-section class="q-pt-none">
      <!-- 声优 -->
      <div class="q-px-none q-pt-sm q-py-sm">
        <q-chip
          v-for="va, index in editVas"
          :key=va.name
          square
          size="md"
          class="shadow-4"
          color="accent"
          text-color="white"
          icon="mic"
          removable
          @remove="removeVaAt(index)"
          >
          {{ va.name }}
        </q-chip>
        <q-btn round color="deep-orange" icon="add" size="sm" class="q-ml-lg" @click="addVa"></q-btn>
      </div>
    </q-card-section>

    <div class="row justify-end">
      <q-card-actions align="right" class="text-primary">
        <q-btn label="确定" v-close-popup @click="confirmChange()" />
        <q-btn label="取消" text-color="negative" v-close-popup @click="() => { }" />
      </q-card-actions>
    </div>


    <!-- 可选项展示 -->
    <q-dialog v-model="showCandidateDialog">
      <q-card style="width: 70vw; max-height: 60vh;">
        <q-card-section>
          <div class="text-body1">{{ searchTitle }}</div>
          <q-input v-model="searchCandidate" label="搜索">
            <template v-slot:append v-if="fetchCandidates.length == 0">
              <q-btn @click="chooseCandidate({name: searchCandidate, id: 0})">增加自定义</q-btn>
            </template>
          </q-input>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <q-scroll-area style="height: 40vh">
            <q-list dense bordered padding class="rounded-borders">
              <q-item clickable v-ripple v-for="ca in fetchCandidates" :key=ca.id @click="chooseCandidate(ca)">
                <q-item-section>
                  {{ ca.name }}
                </q-item-section>
              </q-item>
            </q-list>
          </q-scroll-area>
        </q-card-section>


        <div class="row justify-end">
          <q-card-actions align="right" class="text-primary">
            <q-btn label="取消" text-color="negative" v-close-popup @click="() => { }" />
          </q-card-actions>
        </div>
      </q-card>
    </q-dialog>
  </q-card>
</template>

<script>
import { deepCopy, ServerApi } from 'src/utils.js';
import NotifyMixin from '../mixins/Notification.js'

const defaultNVA = { id: 0, name: "N/A" }; // 默认没有声优的情况下，也必须插入这一个N/A声优信息
export default {
  name: 'EditMeta',

  mixins: [NotifyMixin],

  props: {
    workid: {
      type: Number,
      required: true
    },
    metadata: {
      type: Object,
      default: null
    }
  },

  async created() {
    const circles = await ServerApi.getCandidates("circle");
    const vas = await ServerApi.getCandidates("va");
    const tags = await ServerApi.getCandidates("tag");

    this.candidate = {
      circles,
      vas,
      tags,
    };
  },

  mounted() {
    this.editTitle = this.metadata.title;
    if (this.metadata.tags && this.metadata.tags.length > 0) {
      this.editTags = deepCopy(this.metadata.tags);
    } else {
      this.editTags = [];
    }

    if (this.metadata.vas && this.metadata.vas.length > 0) {
      this.editVas = deepCopy(this.metadata.vas);
    } else {
      this.editVas = [];
    }
    if (this.editVas.length === 0) {
      this.editVas = [
        defaultNVA
      ];
    }

    this.editCircle = this.metadata.circle;
  },

  data () {
    return {
      defaultNVA,

      showCandidateDialog: false,

      editTitle: "",
      editTags: [],
      editVas: [],
      editCircle: { id: 0, name: ""},

      // 所有可选项
      candidate: {
        tags: [],
        vas: [],
        circles: [],
      },
      showCandidateType: "tags", // 要显示的可选项类型，tags/vas/circles,
      searchTitle: "", // 给用户展示的提示文字
      searchCandidate: "", // 搜索可选项字符串，由用户输入
    }
  },

  computed: {
    // 根据可选类型、可选搜索字符串，返回匹配的可选项
    fetchCandidates() {
      const candidates = this.candidate[this.showCandidateType];
      if (this.searchCandidate === "") {
        return candidates;
      } else {
        return candidates.filter(ca => ca.name.includes(this.searchCandidate));
      }
    }
  },

  methods: {
    async confirmChange() {
      try {
        const result = await ServerApi.saveEditMeta(this.workid, {
          title: this.editTitle,
          tags: this.editTags,
          vas: this.editVas,
          circle: this.editCircle,
        });
        console.log("custom meta success: ", result);
        this.showSuccNotif("自定义meta成功，2秒后刷新页面");
        setTimeout(() => {
          this.$router.go(0);
        }, 2000)
      } catch(err) {
        console.error("custom meta failed: ", err);
        this.showErrNotif("自定义meta失败: " + err.message);
      }
    },

    changeCircle() {
      this.showCandidateType = "circles";
      this.searchTitle = "替换社团";
      this.searchCandidate = "";
      this.showCandidateDialog = true;
    },

    addTag() {
      this.showCandidateType = "tags";
      this.searchTitle = "添加标签";
      this.searchCandidate = "";
      this.showCandidateDialog = true;
    },

    addVa() {
      this.showCandidateType = "vas";
      this.searchTitle = "添加声优";
      this.searchCandidate = "";
      this.showCandidateDialog = true;
    },

    removeVaAt(index) {
      if (this.editVas.length == 1) {
        this.showErrNotif("声优至少得有一个");
        return;
      }
      this.editVas = [
        ...this.editVas.slice(0, index),
        ...this.editVas.slice(index + 1),
      ];
    },

    removeTagAt(index) {
      this.editTags = [
        ...this.editTags.slice(0, index),
        ...this.editTags.slice(index + 1),
      ];
    },

    chooseCandidate(ca) {
      if (this.showCandidateType == "circles") {
        this.editCircle = ca;
      } else if (this.showCandidateType == "vas") {
        if (this.editVas.find((va) => va.name == ca.name)) {
          this.showErrNotif("项目已存在，无需重复添加");
        } else {
          this.editVas.push(ca);
        }
      } else if (this.showCandidateType == "tags") {
        if (this.editTags.find((va) => va.name == ca.name)) {
          this.showErrNotif("项目已存在，无需重复添加");
        } else {
          this.editTags.push(ca);
        }
      }
      this.showCandidateDialog = false;
    },
  }
}
</script>

<style lang="sass" scoped>
.my-custom-toggle
  border: 1px solid #027be3
</style>