<template>
  <q-card class="edit-meta-card">
    <q-card-section class="row items-center q-pb-sm">
      <div class="text-h6">修改作品信息</div>
      <q-space />
      <q-btn flat round dense icon="close" v-close-popup />
    </q-card-section>

    <q-separator />

    <q-card-section class="q-pa-none edit-meta-body">
      <div class="edit-meta-columns">
        <div class="edit-meta-edit-col">
          <q-scroll-area style="height: 100%;">
            <div class="q-pa-md">
              <!-- 左：当前作品信息 -->
              <div>
            <div class="text-subtitle1 q-mb-sm">当前作品信息</div>

            <q-input
              v-model="edit.title"
              filled
              label="标题"
              :disable="useRemote.title"
              class="q-mb-sm"
            />

            <div class="row items-center q-mb-md">
              <q-chip color="primary" text-color="white" class="q-ml-none">
                {{ edit.circle && edit.circle.name ? edit.circle.name : '（未设置社团）' }}
              </q-chip>
              <q-btn
                round
                color="deep-orange"
                icon="swap_horiz"
                size="sm"
                class="q-ml-sm"
                :disable="useRemote.circle"
                @click="changeCircle"
              >
                <q-tooltip>替换社团</q-tooltip>
              </q-btn>
            </div>

            <div class="text-caption text-grey q-mb-xs">标签</div>
            <div class="q-mb-md">
              <q-chip
                v-for="(tag, index) in edit.tags"
                :key="'tag-' + tag.id + '-' + tag.name"
                size="md"
                class="shadow-4"
                color="secondary"
                text-color="white"
                removable
                @remove="removeTagAt(index)"
              >
                {{ tag.name }}
              </q-chip>
              <q-btn round color="deep-orange" icon="add" size="sm" class="q-ml-sm" @click="addTag">
                <q-tooltip>添加标签</q-tooltip>
              </q-btn>
            </div>

            <div class="text-caption text-grey q-mb-xs">声优</div>
            <div class="q-mb-md">
              <q-chip
                v-for="(va, index) in edit.vas"
                :key="'va-' + va.id + '-' + va.name"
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
              <q-btn round color="deep-orange" icon="add" size="sm" class="q-ml-sm" @click="addVa">
                <q-tooltip>添加声优</q-tooltip>
              </q-btn>
            </div>

            <div class="row q-col-gutter-sm q-mb-sm">
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="edit.release"
                  filled
                  label="发售日"
                  placeholder="YYYY-MM-DD"
                  :disable="useRemote.release"
                />
              </div>
              <div class="col-12 col-sm-6 row items-center">
                <q-toggle
                  v-model="edit.nsfw"
                  label="NSFW（18禁）"
                  color="negative"
                  :disable="useRemote.nsfw"
                />
              </div>
            </div>

            <q-separator class="q-my-md" />
            <div class="text-subtitle2 q-mb-sm">动态数据</div>
            <div class="row q-col-gutter-sm">
              <div v-for="field in numericFields" :key="field.key" class="col-12 col-sm-6">
                <q-input
                  v-model.number="edit[field.key]"
                  type="number"
                  filled
                  :label="field.label"
                  :disable="useRemote[field.key]"
                />
              </div>
            </div>

            <div class="q-mt-sm text-caption text-grey">
              评分明细：{{ (edit.rate_count_detail || []).length }} 条
              <span v-if="useRemote.rate_count_detail" class="text-primary">（已应用 DLsite）</span>
            </div>
            <div class="text-caption text-grey">
              排行榜：{{ rankText(edit.rank) }}
              <span v-if="useRemote.rank" class="text-primary">（已应用 DLsite）</span>
            </div>
              </div>
            </div>
          </q-scroll-area>
        </div>
        <div
          class="edit-meta-dlsite-col"
          :class="{ 'drawer-open': dlsiteDrawerOpen }"
          :aria-hidden="isNarrow && !dlsiteDrawerOpen"
        >
          <q-scroll-area style="height: 100%;">
            <div class="q-pa-md">
              <!-- 右：DLsite 最新数据 -->
              <div>
            <div class="row items-center q-mb-sm">
              <div class="text-subtitle1">DLsite 最新数据</div>
              <q-space />
              <q-btn
                flat
                dense
                color="primary"
                icon="refresh"
                label="重新拉取"
                :loading="remoteLoading"
                @click="loadDlsiteMeta"
              />
            </div>

            <div class="text-caption text-grey q-mb-sm">
              勾选右侧字段会立即覆盖左侧对应值；取消勾选恢复原值。标签/声优可逐个添加。
            </div>

            <q-banner v-if="remoteError" dense class="bg-red-1 text-negative rounded-borders q-mb-sm">
              {{ remoteError }}
            </q-banner>

            <div v-if="remoteLoading" class="text-center q-py-xl">
              <q-spinner-dots color="primary" size="40px" />
              <div class="text-caption text-grey q-mt-sm">正在从 DLsite 拉取最新元数据...</div>
            </div>

            <div v-else-if="remote">
              <div class="text-caption text-grey q-mb-sm">
                {{ remote.code }}
                <span v-if="remoteFetchedAt"> · {{ remoteFetchedAt }}</span>
              </div>

              <div class="row items-center q-mb-xs">
                <q-btn
                  flat
                  dense
                  size="sm"
                  color="primary"
                  label="全部应用"
                  :disable="!hasApplicableScalarFields"
                  @click="applyAllRemote"
                />
                <q-btn
                  flat
                  dense
                  size="sm"
                  color="grey"
                  label="全部还原"
                  :disable="!hasAppliedRemote"
                  @click="resetAllRemote"
                />
              </div>

              <q-list dense separator>
                <q-item
                  v-for="field in remoteScalarFields"
                  :key="'remote-' + field.key"
                  :class="{ 'remote-item-same': isRemoteSameAsEdit(field.key) && !useRemote[field.key] }"
                >
                  <q-item-section>
                    <q-item-label caption>{{ field.label }}</q-item-label>
                    <q-item-label>
                      {{ remoteDisplay(field) }}
                      <span
                        v-if="isRemoteSameAsEdit(field.key) && !useRemote[field.key]"
                        class="text-caption text-grey"
                      >（与当前相同）</span>
                    </q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <q-toggle
                      :value="useRemote[field.key]"
                      color="primary"
                      :disable="isRemoteToggleDisabled(field.key)"
                      @input="toggleRemote(field.key, $event)"
                    />
                  </q-item-section>
                </q-item>
              </q-list>

              <q-separator class="q-my-md" />

              <div class="row items-center">
                <div class="text-subtitle2">标签</div>
                <q-space />
                <q-btn
                  flat
                  dense
                  size="sm"
                  color="primary"
                  label="全部添加"
                  :disable="!missingRemoteTags.length"
                  @click="addAllRemoteTags"
                />
                <q-btn flat dense size="sm" color="grey" label="恢复当前" @click="restoreTags" />
              </div>
              <div class="q-my-sm">
                <q-chip
                  v-for="tag in remoteTags"
                  :key="'remote-tag-' + tag.id + '-' + tag.name"
                  size="sm"
                  :color="isTagInEdit(tag) ? 'grey-3' : 'secondary'"
                  :text-color="isTagInEdit(tag) ? 'grey-8' : 'white'"
                  :style="isTagInEdit(tag) ? 'opacity: 0.5' : ''"
                >
                  {{ tag.name }}
                  <q-icon v-if="isTagInEdit(tag)" name="check" size="14px" class="q-ml-xs" />
                  <q-btn
                    v-else
                    flat
                    round
                    dense
                    size="xs"
                    icon="add"
                    color="white"
                    class="q-ml-xs"
                    @click.stop="addRemoteTag(tag)"
                  >
                    <q-tooltip>添加到左侧标签</q-tooltip>
                  </q-btn>
                </q-chip>
                <div v-if="!remoteTags.length" class="text-caption text-grey">（无标签）</div>
              </div>

              <q-separator class="q-my-md" />

              <div class="row items-center">
                <div class="text-subtitle2">声优</div>
                <q-space />
                <q-btn
                  flat
                  dense
                  size="sm"
                  color="primary"
                  label="全部添加"
                  :disable="!missingRemoteVas.length"
                  @click="addAllRemoteVas"
                />
                <q-btn flat dense size="sm" color="grey" label="恢复当前" @click="restoreVas" />
              </div>
              <div class="q-my-sm">
                <q-chip
                  v-for="va in remoteVas"
                  :key="'remote-va-' + va.id + '-' + va.name"
                  size="sm"
                  square
                  :color="isVaInEdit(va) ? 'grey-3' : 'accent'"
                  :text-color="isVaInEdit(va) ? 'grey-8' : 'white'"
                  :style="isVaInEdit(va) ? 'opacity: 0.5' : ''"
                  icon="mic"
                >
                  {{ va.name }}
                  <q-icon v-if="isVaInEdit(va)" name="check" size="14px" class="q-ml-xs" />
                  <q-btn
                    v-else
                    flat
                    round
                    dense
                    size="xs"
                    icon="add"
                    color="white"
                    class="q-ml-xs"
                    @click.stop="addRemoteVa(va)"
                  >
                    <q-tooltip>添加到左侧声优</q-tooltip>
                  </q-btn>
                </q-chip>
                <div v-if="!remoteVas.length" class="text-caption text-grey">（DLsite 无声优数据）</div>
              </div>
            </div>

            <div v-else class="text-caption text-grey q-py-md">
              暂无 DLsite 数据，可点击「重新拉取」重试；左侧仍可手动编辑。
            </div>
              </div>
            </div>
          </q-scroll-area>
        </div>
      </div>
      <div v-if="isNarrow" v-show="dlsiteDrawerOpen" class="edit-meta-drawer-backdrop" @click="closeDlsiteDrawer"></div>
      <div
        v-if="isNarrow"
        class="edit-meta-drawer-handle"
        :class="{ 'drawer-open': dlsiteDrawerOpen }"
        role="button"
        :aria-label="dlsiteDrawerOpen ? '收起 DLsite 数据' : '展开 DLsite 数据'"
        @click="toggleDlsiteDrawer"
      >
        <q-icon :name="dlsiteDrawerOpen ? 'chevron_right' : 'chevron_left'" />
        <span class="drawer-handle-label">DLsite</span>
      </div>
    </q-card-section>

    <q-separator />
    <q-card-actions align="right" class="q-pa-md">
      <q-btn label="取消" flat color="negative" v-close-popup />
      <q-btn label="确认保存" color="primary" :loading="saving" @click="confirmChange" />
    </q-card-actions>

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
              <q-item clickable v-ripple v-for="ca in fetchCandidates" :key="ca.id" @click="chooseCandidate(ca)">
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

const NUMERIC_FIELDS = [
  { key: 'dl_count', label: '销量' },
  { key: 'price', label: '价格' },
  { key: 'review_count', label: '评论数' },
  { key: 'rate_count', label: '评价数量' },
  { key: 'rate_average_2dp', label: '平均评分' },
];

const REMOTE_SCALAR_FIELDS = [
  { key: 'title', label: '标题' },
  { key: 'circle', label: '社团' },
  { key: 'release', label: '发售日' },
  { key: 'nsfw', label: 'NSFW' },
  ...NUMERIC_FIELDS,
  { key: 'rate_count_detail', label: '评分明细' },
  { key: 'rank', label: '排行榜' },
];

const NUMERIC_KEYS = NUMERIC_FIELDS.map((field) => field.key);

function emptyEditState() {
  return {
    title: '',
    circle: { id: 0, name: '' },
    tags: [],
    vas: [],
    release: '',
    nsfw: false,
    dl_count: 0,
    price: 0,
    review_count: 0,
    rate_count: 0,
    rate_average_2dp: 0,
    rate_count_detail: [],
    rank: null,
  };
}

function emptyUseRemote() {
  const flags = {};
  REMOTE_SCALAR_FIELDS.forEach((field) => { flags[field.key] = false; });
  return flags;
}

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
    this.initFromMetadata();
    this.loadDlsiteMeta();
  },

  data () {
    return {
      defaultNVA,

      showCandidateDialog: false,

      original: emptyEditState(),
      edit: emptyEditState(),

      // DLsite 预览与“使用 DLsite 值”状态
      remote: null,
      remoteLoading: false,
      remoteError: '',
      remoteFetchedAt: '',
      useRemote: emptyUseRemote(),
      beforeRemote: {},

      saving: false,

      // 窄屏下 DLsite 面板以右侧抽屉形式展示
      dlsiteDrawerOpen: false,

      numericFields: NUMERIC_FIELDS,
      remoteScalarFields: REMOTE_SCALAR_FIELDS,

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

  watch: {
    // 从窄屏切回宽屏时关闭抽屉，避免状态残留
    isNarrow(value) {
      if (!value) this.dlsiteDrawerOpen = false;
    },
  },

  computed: {
    isNarrow() {
      return this.$q.screen.lt.md;
    },

    // 根据可选类型、可选搜索字符串，返回匹配的可选项
    fetchCandidates() {
      const candidates = this.candidate[this.showCandidateType];
      if (this.searchCandidate === "") {
        return candidates;
      } else {
        return candidates.filter(ca => ca.name.includes(this.searchCandidate));
      }
    },

    remoteTags() {
      return this.remote && Array.isArray(this.remote.tags) ? this.remote.tags : [];
    },

    // N/A 是抓取兜底值，不当作 DLsite 的真实声优推荐
    remoteVas() {
      const vas = this.remote && Array.isArray(this.remote.vas) ? this.remote.vas : [];
      return vas.filter((va) => va && va.name !== 'N/A');
    },

    missingRemoteTags() {
      return this.remoteTags.filter((tag) => !this.isTagInEdit(tag));
    },

    missingRemoteVas() {
      return this.remoteVas.filter((va) => !this.isVaInEdit(va));
    },

    // 是否存在“有值且与当前不同”的标量字段，决定“全部应用”是否可用
    hasApplicableScalarFields() {
      return this.remoteScalarFields.some(
        (field) => this.canApplyRemote(field.key) && !this.isRemoteSameAsEdit(field.key),
      );
    },

    hasAppliedRemote() {
      return Object.keys(this.useRemote).some((key) => this.useRemote[key]);
    },
  },

  methods: {
    toggleDlsiteDrawer() {
      this.dlsiteDrawerOpen = !this.dlsiteDrawerOpen;
    },

    closeDlsiteDrawer() {
      this.dlsiteDrawerOpen = false;
    },

    initFromMetadata() {
      if (!this.metadata) return;

      const toNumber = (value) => {
        const num = Number(value);
        return Number.isFinite(num) ? num : 0;
      };

      const vas = this.metadata.vas && this.metadata.vas.length > 0
        ? deepCopy(this.metadata.vas)
        : [deepCopy(defaultNVA)];

      const state = {
        title: this.metadata.title || '',
        circle: deepCopy(this.metadata.circle || { id: 0, name: '' }),
        tags: deepCopy(this.metadata.tags || []),
        vas,
        release: this.metadata.release || '',
        nsfw: Boolean(this.metadata.nsfw),
        dl_count: toNumber(this.metadata.dl_count),
        price: toNumber(this.metadata.price),
        review_count: toNumber(this.metadata.review_count),
        rate_count: toNumber(this.metadata.rate_count),
        rate_average_2dp: toNumber(this.metadata.rate_average_2dp),
        rate_count_detail: deepCopy(this.metadata.rate_count_detail || []),
        rank: this.metadata.rank ? deepCopy(this.metadata.rank) : null,
      };

      this.original = deepCopy(state);
      this.edit = deepCopy(state);
      this.useRemote = emptyUseRemote();
      this.beforeRemote = {};
    },

    async loadDlsiteMeta() {
      // 先撤销已应用的 DLsite 值，避免刷新后开关状态与左侧值不一致
      this.resetAllRemote();
      this.remoteLoading = true;
      this.remoteError = '';
      try {
        const data = await ServerApi.getDlsiteMeta(this.workid);
        this.remote = data;
        this.remoteFetchedAt = this.formatDate(data.fetchedAt);
        this.useRemote = emptyUseRemote();
        this.beforeRemote = {};
      } catch (err) {
        console.error("load dlsite meta failed: ", err);
        this.remote = null;
        this.remoteFetchedAt = '';
        const msg = (err.response && err.response.data && err.response.data.error) || err.message || err;
        this.remoteError = '拉取 DLsite 数据失败：' + msg;
      } finally {
        this.remoteLoading = false;
      }
    },

    formatDate(value) {
      if (!value) return '';
      try {
        return new Date(value).toLocaleString();
      } catch (e) {
        return '';
      }
    },

    canApplyRemote(key) {
      if (!this.remote) return false;
      const value = this.remote[key];
      if (key === 'circle') return !!(value && value.name);
      if (key === 'title' || key === 'release') return typeof value === 'string' && value.trim() !== '';
      if (key === 'nsfw') return typeof value === 'boolean';
      if (key === 'rate_count_detail' || key === 'rank') return Array.isArray(value) && value.length > 0;
      return value !== null && value !== undefined && value !== '';
    },

    /** 右侧值是否与左侧当前值完全相同（相同则不允许再点覆盖） */
    isRemoteSameAsEdit(key) {
      if (!this.remote) return false;
      const remoteValue = this.remote[key];
      const editValue = this.edit[key];
      if (remoteValue === null || remoteValue === undefined || remoteValue === '') return false;

      if (key === 'circle') {
        return !!(remoteValue && editValue)
          && String(remoteValue.id) === String(editValue.id)
          && remoteValue.name === editValue.name;
      }
      if (NUMERIC_KEYS.indexOf(key) !== -1) {
        return Number(remoteValue) === Number(editValue);
      }
      if (key === 'rate_count_detail' || key === 'rank') {
        return JSON.stringify(remoteValue) === JSON.stringify(editValue);
      }
      return remoteValue === editValue;
    },

    /** 已应用时必须允许取消；未应用时，相同或没有可用值都禁用 */
    isRemoteToggleDisabled(key) {
      if (this.useRemote[key]) return false;
      if (!this.canApplyRemote(key)) return true;
      return this.isRemoteSameAsEdit(key);
    },

    remoteDisplay(field) {
      if (!this.remote) return '';
      const value = this.remote[field.key];
      if (field.key === 'circle') return value && value.name ? value.name : '（无数据）';
      if (field.key === 'nsfw') return value ? '是' : '否';
      if (field.key === 'rate_count_detail') {
        return Array.isArray(value) && value.length > 0 ? `${value.length} 条明细` : '（无评分明细）';
      }
      if (field.key === 'rank') return this.rankText(value);
      if (value === null || value === undefined || value === '') return '（无数据）';
      return String(value);
    },

    rankText(rank) {
      if (!Array.isArray(rank) || rank.length === 0) return '（无排行）';
      const parts = rank.slice(0, 3).map((item) => {
        const term = item.term || '';
        const category = item.category ? '/' + item.category : '';
        return `${term}${category}：${item.rank}`;
      });
      return parts.join('，') + (rank.length > 3 ? ' 等' : '');
    },

    toggleRemote(key, checked) {
      if (checked) {
        if (!this.canApplyRemote(key) || this.isRemoteSameAsEdit(key)) return;
        this.beforeRemote[key] = deepCopy(this.edit[key]);
        this.edit[key] = deepCopy(this.remote[key]);
        this.useRemote[key] = true;
      } else {
        const hasBefore = Object.prototype.hasOwnProperty.call(this.beforeRemote, key);
        this.edit[key] = hasBefore ? this.beforeRemote[key] : deepCopy(this.original[key]);
        delete this.beforeRemote[key];
        this.useRemote[key] = false;
      }
    },

    applyAllRemote() {
      this.remoteScalarFields.forEach((field) => {
        if (!this.useRemote[field.key]
          && this.canApplyRemote(field.key)
          && !this.isRemoteSameAsEdit(field.key)) {
          this.toggleRemote(field.key, true);
        }
      });
    },

    resetAllRemote() {
      Object.keys(this.useRemote).forEach((key) => {
        if (this.useRemote[key]) {
          this.toggleRemote(key, false);
        }
      });
    },

    isTagInEdit(tag) {
      return this.edit.tags.some((item) => {
        if (tag.id !== undefined && tag.id !== null && item.id !== undefined && item.id !== null) {
          return String(item.id) === String(tag.id);
        }
        return item.name === tag.name;
      });
    },

    isVaInEdit(va) {
      return this.edit.vas.some((item) => item.name === va.name);
    },

    addRemoteTag(tag) {
      if (this.isTagInEdit(tag)) return;
      this.edit.tags.push(deepCopy(tag));
    },

    addAllRemoteTags() {
      this.missingRemoteTags.forEach((tag) => this.addRemoteTag(tag));
    },

    addRemoteVa(va) {
      if (this.isVaInEdit(va)) return;
      this.edit.vas.push(deepCopy(va));
    },

    addAllRemoteVas() {
      this.missingRemoteVas.forEach((va) => this.addRemoteVa(va));
    },

    restoreTags() {
      this.edit.tags = deepCopy(this.original.tags);
    },

    restoreVas() {
      this.edit.vas = deepCopy(this.original.vas);
    },

    async confirmChange() {
      try {
        const toInteger = (value, label) => {
          const num = Number(value);
          if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
            throw new Error(label + '必须是非负整数');
          }
          return num;
        };
        const toRating = (value) => {
          const num = Number(value);
          if (!Number.isFinite(num) || num < 0 || num > 5) {
            throw new Error('平均评分必须在 0 到 5 之间');
          }
          return num;
        };

        const title = (this.edit.title || '').trim();
        if (!title) throw new Error('标题不能为空');
        if (!this.edit.circle || !this.edit.circle.name) throw new Error('社团不能为空');
        if (!this.edit.vas || this.edit.vas.length === 0) throw new Error('至少需要一个声优');

        const payload = {
          title,
          circle: deepCopy(this.edit.circle),
          tags: deepCopy(this.edit.tags),
          vas: deepCopy(this.edit.vas),
          release: this.edit.release,
          nsfw: Boolean(this.edit.nsfw),
          dl_count: toInteger(this.edit.dl_count, '销量'),
          price: toInteger(this.edit.price, '价格'),
          review_count: toInteger(this.edit.review_count, '评论数'),
          rate_count: toInteger(this.edit.rate_count, '评价数量'),
          rate_average_2dp: toRating(this.edit.rate_average_2dp),
          rate_count_detail: deepCopy(this.edit.rate_count_detail || []),
          rank: this.edit.rank ? deepCopy(this.edit.rank) : null,
        };

        this.saving = true;
        await ServerApi.saveEditMeta(this.workid, payload);
        this.showSuccNotif("作品信息保存成功，2秒后刷新页面");
        setTimeout(() => {
          this.$router.go(0);
        }, 2000);
      } catch (err) {
        console.error("custom meta failed: ", err);
        this.showErrNotif("保存失败：" + (err.message || err));
      } finally {
        this.saving = false;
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
      if (this.edit.vas.length == 1) {
        this.showErrNotif("声优至少得有一个");
        return;
      }
      this.edit.vas = [
        ...this.edit.vas.slice(0, index),
        ...this.edit.vas.slice(index + 1),
      ];
    },

    removeTagAt(index) {
      this.edit.tags = [
        ...this.edit.tags.slice(0, index),
        ...this.edit.tags.slice(index + 1),
      ];
    },

    chooseCandidate(ca) {
      if (this.showCandidateType == "circles") {
        this.edit.circle = deepCopy(ca);
      } else if (this.showCandidateType == "vas") {
        if (this.edit.vas.find((va) => va.name == ca.name)) {
          this.showErrNotif("项目已存在，无需重复添加");
        } else {
          this.edit.vas.push(deepCopy(ca));
        }
      } else if (this.showCandidateType == "tags") {
        if (this.edit.tags.find((tag) => tag.name == ca.name)) {
          this.showErrNotif("项目已存在，无需重复添加");
        } else {
          this.edit.tags.push(deepCopy(ca));
        }
      }
      this.showCandidateDialog = false;
    },
  }
}
</script>

<style lang="sass" scoped>
.edit-meta-card
  width: 92vw
  max-width: 1200px

.edit-meta-body
  position: relative
  height: 72vh
  overflow: hidden

.edit-meta-columns
  display: flex
  height: 100%

.edit-meta-edit-col
  width: 50%
  height: 100%
  min-width: 0

.edit-meta-dlsite-col
  width: 50%
  height: 100%
  min-width: 0
  border-left: 1px solid #e0e0e0

  body.body--dark &
    border-left-color: #333

.edit-meta-drawer-backdrop
  position: absolute
  top: 0
  right: 0
  bottom: 0
  left: 0
  z-index: 9
  background: rgba(0, 0, 0, .35)

.edit-meta-drawer-handle
  position: absolute
  top: 50%
  right: 0
  z-index: 11
  transform: translateY(-50%)
  display: flex
  flex-direction: column
  align-items: center
  padding: 10px 4px
  border-radius: 8px 0 0 8px
  background: var(--q-color-primary)
  color: #fff
  cursor: pointer
  user-select: none
  box-shadow: -2px 0 8px rgba(0, 0, 0, .25)

.drawer-handle-label
  writing-mode: vertical-rl
  font-size: 12px
  letter-spacing: 1px
  margin-top: 4px

@media (max-width: 1023px)
  .edit-meta-body
    height: 66vh

  .edit-meta-columns
    display: block

  .edit-meta-edit-col
    width: 100%

  .edit-meta-dlsite-col
    position: absolute
    top: 0
    right: 0
    bottom: 0
    width: 92%
    max-width: 520px
    height: 100%
    background: #fff
    border-left: none
    box-shadow: -6px 0 20px rgba(0, 0, 0, .28)
    transform: translateX(105%)
    transition: transform .25s ease
    pointer-events: none
    z-index: 10

    body.body--dark &
      background: #1d1d1d

    .q-pa-md
      padding-right: 40px

    &.drawer-open
      transform: translateX(0)
      pointer-events: auto

.remote-item-same
  opacity: 0.45
</style>
