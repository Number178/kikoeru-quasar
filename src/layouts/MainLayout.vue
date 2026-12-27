<template>
  <q-layout view="hHh Lpr lFf" class="">
    <q-header reveal :reveal-offset="100" @reveal="onHeaderRevealChange" class="shadow-4">
      <q-toolbar class="row justify-between">
        <q-btn flat dense round @click="drawerOpen = !drawerOpen" icon="menu" aria-label="Menu" />

        <q-btn flat size="md" icon="arrow_back_ios" @click="back()" v-if="isNotAtHomePage"/>

        <q-toolbar-title class="gt-xs">
          <router-link :to="'/'" class="text-white">
            Kikoeru
          </router-link>
        </q-toolbar-title>

        <q-input v-if="$route.name !== 'advance search'" dark dense rounded standout v-model="keyword" debounce="500" input-class="text-right" class="q-mr-sm">
          <template v-slot:before>
            <q-btn round dense flat icon="manage_search" to="/search">
              <q-tooltip>点此进入聚合搜索，支持多关键字搜索</q-tooltip>
            </q-btn>
          </template>
          <template v-slot:append>
            <q-icon v-if="keyword === ''" name="search" />
            <q-icon v-else name="clear" class="cursor-pointer" @click="keyword = ''" />
          </template>
        </q-input>

      </q-toolbar>
    </q-header>

    <q-drawer
      v-model="drawerOpen"
      show-if-above
      :mini="miniState"
      @mouseover="miniState = false"
      @mouseout="miniState = true"
      mini-to-overlay

      :width="230"
      :breakpoint="500"
      bordered
      content-class=""
    >
      <q-scroll-area class="fit padding-bottom-play-bar">
        <q-list>
          <q-item
            clickable
            v-ripple
            exact
            :to="link.path"
            active-class="text-deep-purple text-weight-medium"
            v-for="(link, index) in getLinks()"
            :key="index"
            @click="miniState = true"
          >
            <q-item-section avatar>
              <q-icon :name="link.icon" />
            </q-item-section>

            <q-item-section>
              <q-item-label class="text-subtitle1">
                {{link.title}}
              </q-item-label>
            </q-item-section>
          </q-item>

          <q-item
            clickable
            v-ripple
            exact
            active-class="text-deep-purple text-weight-medium"
            @click="randomPlay"
          >
            <q-item-section avatar>
              <q-icon name="shuffle" />
            </q-item-section>

            <q-item-section>
              <q-item-label class="text-subtitle1">
                随心听
              </q-item-label>
            </q-item-section>
          </q-item>

          <q-item
            clickable
            v-ripple
            exact
            active-class="text-deep-purple text-weight-medium"
            @click="showTimer = true"
          >
            <q-item-section avatar>
              <q-icon name="timer" />
            </q-item-section>

            <q-item-section>
              <q-item-label class="text-subtitle1">
                睡眠定时
              </q-item-label>
            </q-item-section>
          </q-item>


          <q-item
            clickable
            v-ripple
            exact
            active-class="text-deep-purple text-weight-medium"
            @click="toggleDarkMode"
          >
            <q-item-section avatar>
              <q-icon :name="currentDarkModeIconName" />
            </q-item-section>

            <q-item-section>
              <q-item-label class="text-subtitle1">
                {{ currentDarkModeName }}
              </q-item-label>
              <q-tooltip>
                深色、浅色模式设置
              </q-tooltip>
            </q-item-section>
          </q-item>
        </q-list>

        <q-list>
          <q-item
            clickable
            v-ripple
            exact
            to="/about"
            active-class="text-deep-purple text-weight-medium"
          >
            <q-item-section avatar>
              <q-icon name="info" />
            </q-item-section>

            <q-item-section>
              <q-item-label class="text-subtitle1">
                关于
              </q-item-label>
            </q-item-section>
          </q-item>

          <q-item
            clickable
            v-ripple
            exact
            active-class="text-deep-purple text-weight-medium"
            @click="showFileWriteDialog = true"
            v-if="authEnabled"
          >
            <q-item-section avatar>
              <q-icon name="edit" />
            </q-item-section>

            <q-item-section>
              <q-item-label class="text-subtitle1">
                文件写入
              </q-item-label>
              <q-item-label caption>{{ allowFileWrite ? '已开启' : '已关闭' }}</q-item-label>
            </q-item-section>
          </q-item>

          <q-item
            clickable
            v-ripple
            exact
            active-class="text-deep-purple text-weight-medium"
            @click="confirm = true"
            v-if="authEnabled"
          >
            <q-item-section avatar>
              <q-icon name="exit_to_app" />
            </q-item-section>

            <q-item-section>
              <q-item-label class="text-subtitle1">
                登出
              </q-item-label>
              <q-item-label caption lines="2">{{ userName }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </q-scroll-area>
    </q-drawer>

    <q-dialog v-model="showFileWriteDialog">
      <q-card style="min-width: 320px; max-width: 420px;">
        <q-card-section class="row items-center q-pb-none">
          <div class="text-h6">作品文件写入权限</div>
          <q-space />
          <q-btn icon="close" flat round dense v-close-popup />
        </q-card-section>

        <q-card-section class="q-gutter-y-sm">
          <div class="text-body2">
            当前账号：<strong>{{ userName }}</strong>（{{ userGroup }}）
          </div>
          <q-toggle
            :value="allowFileWrite"
            :disable="updatingSelfFileWrite"
            color="primary"
            label="允许修改/上传作品文件"
            @input="toggleSelfFileWrite"
          />
          <div class="text-caption text-grey">
            控制当前账号是否可调用作品文件写入接口（上传、重命名、新建目录、移动、复制、删除、GBK 修复）。管理员默认开启，其他账号默认关闭，修改后立即生效。
          </div>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="关闭" color="primary" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="confirm" persistent>
      <q-card>
        <q-card-section class="row items-center">
          <q-avatar icon="power_settings_new" color="primary" text-color="white" />
          <span class="q-ml-sm">是否退出登录？（若未开启用户验证，则操作无效）</span>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="取消" color="primary" v-close-popup />
          <q-btn flat label="退出" color="primary" @click="logout()" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    
    <SleepMode v-if="oldSleepTimerUIStyle" v-model="showTimer" />
    <CountDownSleepMode v-else v-model="showTimer" />

    <AddToPlaylistDialog />

    <q-page-container :class="{'page-container-style': isFullScreenPage, 'padding-bottom-play-bar': !isFullScreenPage}">
      <!-- <q-page padding> -->
        <keep-alive include="Works">
          <router-view />
        </keep-alive>
      <!-- </q-page> -->
        <q-page-scroller v-if="!isFullScreenPage" position="bottom-right" :scroll-offset="150" :offset="[18, 90]" class="scroller" :class="{'scroller-hide': !showScroller, 'scroller-show': showScroller}">
          <q-btn dense fab icon="keyboard_arrow_up" color="accent" padding="sm" />
        </q-page-scroller>
    </q-page-container>

    <div :style="{'z-index': miniState ? 3001 : 0}" style="position: fixed; bottom: 0;"> <!-- z-index must be greater than header z-index -->
      <PlayerBar />
      <AudioPlayer />
      <LyricsBar v-if="! enablePIPLyrics"/>
      <PIPLyrics />
    </div>
    <q-footer class="q-pa-none">
      <!--<PIPLyrics v-if="enablePIPLyrics && !isQueueEmpty" />-->
    </q-footer>
  </q-layout>
</template>

<script>
import PlayerBar from 'components/PlayerBar'
import AudioPlayer from 'components/AudioPlayer'
import LyricsBar from 'components/LyricsBar'
import PIPLyrics from 'src/components/PIPLyrics'
import SleepMode from 'components/SleepMode'
import CountDownSleepMode from 'components/CountDownSleepMode'
import AddToPlaylistDialog from 'components/AddToPlaylistDialog'
import NotifyMixin from '../mixins/Notification.js'
import { mapMutations, mapState, mapGetters } from 'vuex'
import { Dark } from 'quasar'
import { truncate } from 'fs'

export default {
  name: 'MainLayout',

  mixins: [NotifyMixin],

  components: {
    PlayerBar,
    AudioPlayer,
    LyricsBar,
    SleepMode,
    CountDownSleepMode,
    PIPLyrics,
    AddToPlaylistDialog,
},

  data () {
    return {
      keyword: '',
      drawerOpen: false,
      miniState: true,
      confirm: false,
      showFileWriteDialog: false,
      updatingSelfFileWrite: false,
      randId: null,
      showTimer: false,
      showScroller: false,
      links: [
        {
          title: '媒体库',
          icon: 'widgets',
          path: '/'
        },
        {
          title: '聚合搜索',
          icon: 'manage_search',
          path: '/search'
        },
        {
          title: '大图模式',
          icon: 'play_circle',
          path: '/fullScreenPlayer'
        },
        {
          title: '我的收藏',
          icon: 'favorite',
          path: '/favourites'
        },
        {
          title: '社团',
          icon: 'group',
          path: '/circles'
        },
        {
          title: '标签',
          icon: 'label',
          path: '/tags'
        },
        {
          title: '声优',
          icon: 'mic',
          path: '/vas'
        },
        {
          title: '翻译任务',
          icon: 'subtitles',
          path: '/ai_lyric'

        },
        {
          title: '设定',
          icon: 'tune',
          path: '/admin'
        },
      ],
      sharedConfig: {}
    }
  },

  watch: {
    keyword () {
      this.$router.push(this.keyword ? `/works?keyword=${this.keyword}` : `/works`)
    },

    randId () {
      this.$router.push(`/work/${this.randId}`)
    },
    sharedConfig (config) {
      this.SET_REWIND_SEEK_TIME(config.rewindSeekTime);
      this.SET_FORWARD_SEEK_TIME(config.forwardSeekTime);
    },
  },

  mounted () {
    this.initUser();
    this.checkUpdate();
    this.readSharedConfig();
    this.checkPlaylistSupport();
  },

  computed: {
    isNotAtHomePage () {
      const path = this.$route.path
      return path && path !=='/' && path !=='/works' && path !== '/favourites';
    },

    isFullScreenPage() {
      const path = this.$route.path
      return path && path.startsWith('/fullScreenPlayer');
    },

    currentDarkModeName() {
      switch(this.darkMode) {
        case true: return "深色模式";
        case false: return "浅色模式";
        case "auto": return "跟随系统";
        default : return "Error"
      }
    },

    currentDarkModeIconName() {
      switch(this.darkMode) {
        case true: return "dark_mode";
        case false: return "light_mode";
        case "auto": return "brightness_6";
        default : return "brightness_alert"
      }
    },

    ...mapState('User', {
      userName: 'name',
      userGroup: 'group',
      authEnabled: 'auth',
      allowFileWrite: 'allowFileWrite'
    }),
    
    ...mapState('AudioPlayer', [
      'playWorkId',
      'enablePIPLyrics',
      'darkMode',
      'oldSleepTimerUIStyle',
    ]),

    ...mapGetters('AudioPlayer', [
      'isQueueEmpty',
    ])
  },

  methods: {
    ...mapMutations('AudioPlayer', [
      'SET_REWIND_SEEK_TIME',
      'SET_FORWARD_SEEK_TIME',
      'SET_AI_SERVER_URL',
      'TOGGLE_DARK_MODE',
    ]),
    checkPlaylistSupport () {
      this.$axios.get('/api/caniuse?apiName=playlists')
        .then((res) => {
          const results = (res.data && res.data.results) || []
          const item = results.find((r) => String(r.apiName).toLowerCase() === 'playlists')
          this.$store.commit('Playlist/SET_SUPPORTED', !!(item && item.supported))
        })
        .catch(() => {
          this.$store.commit('Playlist/SET_SUPPORTED', false)
        })
    },

    initUser () {
      this.$axios.get('/api/auth/me')
        .then((res) => {
          this.$store.commit('User/INIT', res.data.user)
          this.$store.commit('User/SET_AUTH', res.data.auth)
        })
        .catch((error) => {
          if (error.response) {
            // 请求已发出，但服务器响应的状态码不在 2xx 范围内
            if (error.response.status === 401) {
              // this.showWarnNotif(error.response.data.error)
              // 验证失败，跳转到登录页面
              const path = this.$router.currentRoute.path
              if (path !=='/login') {
                this.$router.push('/login');
              }
            } else {
              this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
            }
          } else {
            this.showErrNotif(error.message || error)
          }
        })
    },

    checkUpdate () {
      this.$axios.get('/api/version')
        .then((res) => {
          if (res.data.update_available && res.data.notifyUser) {
            this.$q.notify({
              message: 'GitHub上有新版本',
              color: 'primary',
              textColor: 'white',
              icon: 'cloud_download',
              timeout: 5000,
              actions: [
                { label: '好', color: 'white' },
                { label: '查看', color: 'white', handler: () => {
                    Object.assign(document.createElement('a'), {
                      target: '_blank',
                      href: 'https://github.com/umonaca/kikoeru-express/releases',
                    }).click();
                  }
                }
              ],
            })
          }

          if (res.data.lockFileExists) {
            this.$q.notify ({
              message: res.data.lockReason,
              type: 'warning',
              timeout: 60000,
              actions: [
                { label: '以后提醒我', color: 'black' },
                { label: '前往扫描页', color: 'black', handler: () => this.$router.push('/admin/scanner')}
              ],
            })
          }
        })
        .catch((error) => {
          console.error(error);
        })
    },

    readSharedConfig(){
      this.$axios.get('/api/config/shared')
        .then((response) => {
           this.sharedConfig = response.data.sharedConfig;
        })
        .catch((error) => {
          if (error.response) {
            // 请求已发出，但服务器响应的状态码不在 2xx 范围内
            if (error.response.status === 401) {
              // this.showWarnNotif(error.response.data.error)
              // 验证失败，跳转到登录页面
              const path = this.$router.currentRoute.path
              if (path !=='/login') {
                this.$router.push('/login');
              }
            } else {
              this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
            }
          } else {
            this.showErrNotif(error.message || error)
          }
        })
    },

    randomPlay() {
      this.requestRandomWork();
    },

    requestRandomWork () {
      const params = {
        order: 'betterRandom'
      }
      this.$axios.get('/api/works', { params })
        .then((response) => {
          const works = response.data.works
          this.randId = works.length ? works[0].id : null;
        })
        .catch((error) => {
          if (error.response) {
            // 请求已发出，但服务器响应的状态码不在 2xx 范围内
            if (error.response.status !== 401) {
              this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
            }
          } else {
            this.showErrNotif(error.message || error)
          }
        })
    },

    logout () {
      this.$q.localStorage.set('jwt-token', '')
      this.$router.push('/login')
    },

    toggleSelfFileWrite (val) {
      this.updatingSelfFileWrite = true
      this.$axios.put('/api/credentials/user/file-write', {
        allowFileWrite: val
      })
        .then((res) => {
          this.$store.commit('User/SET_ALLOW_FILE_WRITE', val)
          this.showSuccNotif(res.data.message || '文件写入权限已更新.')
        })
        .catch((error) => {
          if (error.response) {
            if (error.response.status === 403) {
              this.showWarnNotif(error.response.data.error)
            } else {
              this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
            }
          } else {
            this.showErrNotif(error.message || error)
          }
        })
        .finally(() => {
          this.updatingSelfFileWrite = false
        })
    },

    back () {
      this.$router.go(-1)
    },

    toggleDarkMode() {
      // console.log("toggleDarkMode called")
      // Dark.toggle();
      this.TOGGLE_DARK_MODE()
    },

    getLinks() {
      return this.links.filter(link => {
        // 尚未播放时，不要显示fullScreenPlayer这个页面
        if (link.path === '/fullScreenPlayer' && this.playWorkId == 0)
          return false;
        return true;
      }).map(link => {
        if (link.path === '/fullScreenPlayer') {
          // fullScreenPlayer这个时候肯定有在播放作品，将playerWorkId添加到url中，方便刷新后依然能够找到对应的作品
          link = {...link}; // copy
          link.path += `/${this.playWorkId}`;
        }
        return link;
      });

    },
    
    onHeaderRevealChange(isReveal) {
      this.showScroller = isReveal;
    }
  },
}
</script>


<style lang="scss">
// 侧边栏底部按钮
  aside.q-drawer div.q-scrollarea > div.scroll > div {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 100%;
  }

// 中心主要页面的尺寸样式
.page-container-style {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  top: 0;
  /* overflow-y: auto; */
}

// 为了避开底部的play bar设置的padding
.padding-bottom-play-bar {
  padding-bottom: 80px !important 
}

.scroller {
  transition: 0.3s;
}

.scroller-show {
  opacity: 1.0;
  visibility: visible;
}

.scroller-hide {
  opacity: 0;
  visibility: collapse;
}
</style>
