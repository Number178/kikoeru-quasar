<template>
  <q-form @submit="onSubmit" class="settings-page">
    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>网页偏好设置（每个浏览器之间，此部分配置相互独立）</q-toolbar-title>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>音频转码设置</q-item-label>
            <q-item-label>是否开启转码，以及转码的质量</q-item-label>
            <q-item-label caption class="text-blue-10">
              提示：远程媒体库（OpenList）中的音轨首次转码时，服务器需要从网盘完整下载音频，耗时较长且会消耗带宽
            </q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-btn-toggle v-model="transcodeOptionTemp" no-caps rounded unelevated toggle-color="primary"
              text-color="primary" :options="transcodeOptionOptions" />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>音频文件扩展名过滤</q-item-label>
            <q-item-label>只有这些扩展名的文件才会开启转码（忽略大小写），都不选的话，相当于关闭转码</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <div class="q-gutter-sm">
              <q-checkbox dense v-model="transcodeFromTypesDict.wav" label="wav" color="teal" />
              <q-checkbox dense v-model="transcodeFromTypesDict.flac" label="flac" color="orange" />
              <q-checkbox dense v-model="transcodeFromTypesDict.avi" label="avi" color="cyan" />
              <q-checkbox dense v-model="transcodeFromTypesDict.mp4" label="mp4" color="pink" />
            </div>
          </q-item-section>
        </q-item>


        <q-item>
          <q-item-section>
            <q-item-label>强制标签名反和谐</q-item-label>
            <q-item-label>将目前数据库内存储dlsite标签名，反和谐，恢复原始名称</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-btn icon="restart_alt" @click="uncensorTags"/>
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>列表展示形式</q-item-label>
            <q-item-label>可选择分页展示或者瀑布流</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-btn-toggle
              v-model="workListModeTemp"
              no-caps
              rounded
              unelevated
              toggle-color="primary"
              text-color="primary"
              :options="workListModeOptions"
            />
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label>首页显示最近播放作品</q-item-label>
            <q-item-label caption>选择是否在首页显示最近播放作品</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle :value="enableShowRecent" @input="changeEnableShowRecent" dense/>
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>深色模式设置</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-btn-toggle
              v-model="darkModeTemp"
              no-caps
              rounded
              unelevated
              toggle-color="primary"
              text-color="primary"
              :options="[
                { label: '浅色模式', value: false },
                { label: '深色模式', value: true },
                { label: '跟随系统', value: 'auto' },
              ]"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>高级音频模式（音效 / 倍速）</q-item-label>
            <q-item-label caption>支持倍速播放、显示音频特效、左右声道反转等音频功能；浏览器支持时会自动开启，移动端 iOS 因音频节点支持不完整会保持默认关闭</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle :value="enableVisualizer" @input="changeEnableVisualizer" dense/>
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>启用视频源作为播放格式</q-item-label>
            <q-item-label caption>开启此选项后，视频格式(mp4)用于播放音频的同时，也可以看到视频画面(大图模式下)</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle :value="enableVideoSource" @input="changeEnableVideoSource" dense/>
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>切换回旧式作品卡片UI</q-item-label>
            <q-item-label caption>搜索页面展示作品使用旧的卡片样式，旧式卡片可以直接显示所有标签</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle :value="oldWorkCardUIStyle" @input="changeOldWorkCardUIStyle" dense/>
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>睡眠时钟设置模式</q-item-label>
            <q-item-label caption>当前模式：{{ oldSleepTimerUIStyle ? "设定停止播放的时间点" : "按照分钟开始倒计时" }}</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle :value="oldSleepTimerUIStyle" @input="changeOldSleepTimerUIStyle" dense/>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>
    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>播放器设置</q-toolbar-title>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>后退按钮跳跃秒数</q-item-label>
            <q-item-label caption>播放时后退按钮跳跃秒数</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <div class="q-gutter-sm">
              <q-radio dense v-model="rewindSeekTime" val=5 label="5 秒" />
              <q-radio dense v-model="rewindSeekTime" val=10 label="10 秒" />
              <q-radio dense v-model="rewindSeekTime" val=30 label="30 秒" />
            </div>
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>前进按钮跳跃秒数</q-item-label>
            <q-item-label caption>播放时前进按钮跳跃秒数</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <div class="q-gutter-sm">
              <q-radio dense v-model="forwardSeekTime" val="5" label="5 秒" />
              <q-radio dense v-model="forwardSeekTime" val="10" label="10 秒" />
              <q-radio dense v-model="forwardSeekTime" val="30" label="30 秒" />
            </div>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>爬虫相关设置</q-toolbar-title>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>标签语言</q-item-label>
            <q-item-label caption>从 DLSite 爬取的标签元数据的语言</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <div class="q-gutter-sm">
              <q-radio dense v-model="config.tagLanguage" val="zh-cn" label="简" />
              <q-radio dense v-model="config.tagLanguage" val="zh-tw" label="繁" />
              <q-radio dense v-model="config.tagLanguage" val="ja-jp" label="日" />
              <q-radio dense v-model="config.tagLanguage" val="en-us" label="Eng" />
              <q-btn
                dense
                color="primary"
                label="刷新标签名称"
                :loading="refreshTagsLoading"
                @click="refreshTagNames"
              >
                <q-tooltip>
                  按照标签语言，强制刷新数据库内标签名为选定的语言（先保存），用于修复此前的标签语言名称异常问题
                </q-tooltip>
              </q-btn>
            </div>
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>DLsite 超时时间</q-item-label>
            <q-item-label caption>默认 10000 毫秒</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-input
              v-model.number="config.dlsiteTimeout"
              type="number"
              input-class="text-right"
              style="max-width: 100px;"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>HVDB 超时时间</q-item-label>
            <q-item-label caption>默认 10000 毫秒</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-input
              v-model.number="config.hvdbTimeout"
              type="number"
              input-class="text-right"
              style="max-width: 100px;"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>重新请求间隔时间</q-item-label>
            <q-item-label caption>默认 2000 毫秒</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-input
              v-model.number="config.retryDelay"
              type="number"
              input-class="text-right"
              style="max-width: 100px;"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>请求最大尝试次数</q-item-label>
            <q-item-label caption>默认 5</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-input
              v-model.number="config.retry"
              type="number"
              input-class="text-right"
              style="max-width: 100px;"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>爬虫并行任务数量</q-item-label>
            <q-item-label caption>默认 16</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-input
              v-model.number="config.maxParallelism"
              type="number"
              input-class="text-right"
              style="max-width: 100px;"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>HTTP 代理服务主机 IP</q-item-label>
            <q-item-label caption>此项为空时默认为本机</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-input
              v-model="config.httpProxyHost"
              input-class="text-right"
              style="max-width: 100px;"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>HTTP 代理服务端口号 </q-item-label>
            <q-item-label caption>此项为 0 时默认不使用代理</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-input
              v-model.number="config.httpProxyPort"
              type="number"
              input-class="text-right"
              style="max-width: 100px;"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>文件夹扫描相关设置</q-toolbar-title>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>重点文件展示配置</q-item-label>
            <q-item-label caption>配置哪些是重点文件，作品详情首次展示时，自动跳转到这些文件数量最多，或者统计时长最长的文件夹</q-item-label>
          </q-item-section>

          <q-item-section>
            <div>
                  <q-btn
                    padding="none sm"
                    color="primary"
                    size="sm"
                    class="q-ma-sm"
                    @click="config.importantWorkTreeOption = 'off'"
                  >关闭</q-btn>
                  <q-btn
                    padding="none sm"
                    color="primary"
                    size="sm"
                    class="q-ma-sm"
                    @click="config.importantWorkTreeOption = 'count:mp3$'"
                  >mp3数量最多</q-btn>
                  <q-btn
                    padding="none sm"
                    color="primary"
                    size="sm"
                    class="q-ma-sm"
                    @click="config.importantWorkTreeOption = 'count:(mp3|wav)$'"
                  >mp3或wav数量最多</q-btn>
                  <q-btn
                    padding="none sm"
                    color="primary"
                    size="sm"
                    class="q-ma-sm"
                    @click="config.importantWorkTreeOption = 'time:(mp3|wav)$'"
                  >mp3或wav总计时长最长</q-btn>
                  <q-btn
                    padding="none sm"
                    color="primary"
                    size="sm"
                    class="q-ma-sm"
                    @click="config.importantWorkTreeOption = 'time:(mp3|wav|mp4)$'"
                  >mp3、wav、mp4总计时长最长</q-btn>
                </div>
          </q-item-section>


          <q-item-section avatar>
            <q-input
              v-model.number="config.importantWorkTreeOption"
              type="text"
              input-class="text-right"
              :error="!isImportantWorkTreeOptionValid"
              :error-message="importantWorkTreeOptionErrorMsg"
            >
              <template v-slot:before>
                
              </template>
            </q-input>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label>最大递归扫描深度</q-item-label>
            <q-item-label caption>默认 2</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-input
              v-model.number="config.scannerMaxRecursionDepth"
              type="number"
              input-class="text-right"
              style="max-width: 100px;"
            />
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label>启用文件监听（需重启服务器）</q-item-label>
            <q-item-label caption>启用后，监听文件夹变化，自动将新作品加入数据库（实验性功能）</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-toggle v-model="config.enableFileWatcher" dense />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>Web 服务器相关设置</q-toolbar-title>
        <div class="q-pr-xs">更改此设置需要重启程序</div>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>用户验证</q-item-label>
            <q-item-label caption>是否启用用户验证（生产环境下无法修改此设置）</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle v-model="config.auth" dense :disable="config.production" />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>启用Gzip</q-item-label>
            <q-item-label caption>对网络传输启用Gzip压缩</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle v-model="config.enableGzip" dense/>
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>设置端口号</q-item-label>
            <q-item-label caption>服务器监听端口号</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-input
              v-model.number="config.listenPort"
              type="number"
              input-class="text-right"
              style="max-width: 100px;"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>屏蔽远程连接</q-item-label>
            <q-item-label caption>只允许本地访问，默认为false。更改此设置需要重启程序</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle v-model="config.blockRemoteConnection" dense/>
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>token 过期时间</q-item-label>
            <q-item-label caption>默认 2592000 秒</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-input
              v-model.number="config.expiresIn"
              type="number"
              input-class="text-right"
              style="max-width: 100px;"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>每页显示的音声数量</q-item-label>
            <q-item-label caption>默认 12</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-input
              v-model.number="config.pageSize"
              type="number"
              input-class="text-right"
              style="max-width: 100px;"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>Kikoeta 歌词回写</q-toolbar-title>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>允许外部客户端回写 AI 歌词</q-item-label>
            <q-item-label caption>
              开启后，授权客户端可把 AI 翻译歌词写成与音轨同名的 &lt;音轨名&gt;.kikoeta.lrc 文件，播放时会自动匹配
            </q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle v-model="kikoetaWriteback.enabled" dense />
          </q-item-section>
        </q-item>

        <q-item v-if="kikoetaWriteback.enabled">
          <q-item-section>
            <q-item-label>回写验证方式</q-item-label>
            <q-item-label caption>
              {{ config.auth ? '选择「账号 + 密钥」时，回写需要管理员账号并携带写回密钥' : '站点未开启用户验证，任何能访问服务器的客户端都可以回写' }}
            </q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-btn-toggle
              v-model="kikoetaWriteback.authMode"
              no-caps
              rounded
              unelevated
              toggle-color="primary"
              text-color="primary"
              :options="[
                { label: '站点账号', value: 'account' },
                { label: '账号 + 密钥', value: 'account_and_key' },
              ]"
            />
          </q-item-section>
        </q-item>

        <q-item v-if="kikoetaWriteback.enabled && kikoetaWriteback.authMode === 'account_and_key'">
          <q-item-section>
            <q-item-label>回写密钥</q-item-label>
            <q-item-label caption>
              16 位英文字母或数字，服务端只保存哈希；{{ kikoetaWriteback.hasKey ? '已设置密钥，留空表示不修改' : '尚未设置密钥' }}
            </q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <div class="row items-center no-wrap">
              <q-input
                v-model="kikoetaWritebackKey"
                :type="showWritebackKey ? 'text' : 'password'"
                maxlength="16"
                style="max-width: 220px;"
                :placeholder="kikoetaWriteback.hasKey ? '留空不修改' : '16 位密钥'"
                :rules="[val => !val || /^[A-Za-z0-9]{16}$/.test(val) || '密钥必须是 16 位英文字母或数字']"
              >
                <template v-slot:append>
                  <q-icon
                    :name="showWritebackKey ? 'visibility_off' : 'visibility'"
                    class="cursor-pointer"
                    @click="showWritebackKey = !showWritebackKey"
                  />
                </template>
              </q-input>
              <q-btn
                dense
                flat
                no-caps
                color="primary"
                label="随机生成"
                class="q-ml-sm"
                @click="generateWritebackKey"
              >
                <q-tooltip>生成随机的 16 位密钥并显示明文</q-tooltip>
              </q-btn>
            </div>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>安全设置</q-toolbar-title>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>生产环境</q-item-label>
            <q-item-label caption>此设置无法在网页端修改，详情请查阅GitHub Wiki中关于配置文件的说明</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle v-model="config.production" dense disable />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>其它设置</q-toolbar-title>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>检查更新</q-item-label>
            <q-item-label caption>打开网页时是否检查更新</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle v-model="config.checkUpdate" dense />
          </q-item-section>
        </q-item>

        <q-item v-if="config.checkUpdate">
          <q-item-section>
            <q-item-label>检查测试版更新</q-item-label>
            <q-item-label caption>是否检查测试版更新</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle v-model="config.checkBetaUpdate" dense />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>数据库使用默认路径</q-item-label>
            <q-item-label caption>使用程序所在位置下的sqlite文件夹，并忽略databaseFolderDir设置（如无必要请勿修改，更改此设置需要重启程序）</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle v-model="config.dbUseDefaultPath" dense />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>封面使用默认路径</q-item-label>
            <q-item-label caption>使用程序所在位置下的covers文件夹，并忽略封面文件夹路径设置</q-item-label>
          </q-item-section>

          <q-item-section avatar>
            <q-toggle v-model="config.coverUseDefaultPath" dense />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <div class="save-btn-container">
      <q-btn :loading="loading" label="保存" type="submit" color="primary" size="md" />
    </div>
  </q-form>
</template>

<script>
import { WorkListMode, TranscodeOption, InitTranscodeFromTypesDict, deepCopy } from 'src/utils.js';
import NotifyMixin from '../../mixins/Notification.js'
import { mapState } from 'vuex'

export default {
  name: 'Advanced',

  mixins: [NotifyMixin],

  data () {
    return {
      config: {},
      loading: false,
      refreshTagsLoading: false,
      kikoetaWriteback: { enabled: false, authMode: 'account', hasKey: false },
      kikoetaWritebackKey: '',
      showWritebackKey: false,
      rewindSeekTime: '5',
      forwardSeekTime: '30',
      darkModeTemp: 'auto',

      workListModeTemp: WorkListMode.WATERFALL,
      workListModeOptions: [
        { label: '瀑布流', value: WorkListMode.WATERFALL },
        { label: '分页', value: WorkListMode.PAGINATION },
      ],

      transcodeOptionTemp: TranscodeOption.OFF,
      transcodeOptionOptions: [
        { label: '禁用转码', value: TranscodeOption.OFF },
        { label: '转码AAC(128k) 体积小，音质较低', value: TranscodeOption.AAC_128 },
        { label: '转码AAC(320k) 体积较大，音质高', value: TranscodeOption.AAC_320 },
      ],

      transcodeFromTypesDict: deepCopy(InitTranscodeFromTypesDict),

      isImportantWorkTreeOptionValid: true,
      importantWorkTreeOptionErrorMsg: "",
    }
  },

  watch: {
    darkModeTemp(newValue) {
      this.$store.commit('AudioPlayer/SET_DARK_MODE', newValue);
    },

    workListModeTemp(newValue) {
      this.$store.commit('AudioPlayer/SET_WORK_LIST_MODE', newValue);
    },

    transcodeOptionTemp(newValue) {
      this.$store.commit('AudioPlayer/SET_TRANSCODE_OPTION', newValue);
    },

    transcodeFromTypesDict: {
      handler(newValue, oldValue) {
        this.$store.commit('AudioPlayer/SET_TRANSCODE_FROM_TYPES', this.transcodeFromTypesTemp);
      },
      deep: true,
    },
    
    'config.importantWorkTreeOption'() {
      this.isImportantWorkTreeOptionValid = this.checkImportantWorkTreeOptionValid();
    }
  },

  computed: {
    ...mapState('AudioPlayer', [
      'oldWorkCardUIStyle',
      'enableVideoSource',
      'enableVisualizer',
      'darkMode',
      'workListMode',
      'enableShowRecent',
      'oldSleepTimerUIStyle',
      'transcodeOption',
      'transcodeFromTypes',
    ]),

    transcodeFromTypesTemp() {
      // 过滤处理为true的key，然后组装成类似wav,flac的形式
      return Object.keys(this.transcodeFromTypesDict).filter((extWithoutDot) => this.transcodeFromTypesDict[extWithoutDot]).join(',');
    }
  },

  methods: {
    requestConfig () {
      this.$axios.get('/api/config/admin')
        .then((response) => {
          this.config = response.data.config;
          // Integer => String
          this.rewindSeekTime = this.config.rewindSeekTime.toString()
          this.forwardSeekTime = this.config.forwardSeekTime.toString()
          // 开启用户验证前保存的回写设置（服务端只返回 enabled/hasKey/authMode）
          this.kikoetaWriteback = response.data.kikoetaWriteback || { enabled: false, authMode: 'account', hasKey: false }
          this.kikoetaWritebackKey = ''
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

    onSubmit () {
      // String => Integer
      this.config.rewindSeekTime = parseInt(this.rewindSeekTime)
      this.config.forwardSeekTime = parseInt(this.forwardSeekTime)

      this.loading = true
      this.$axios.put('/api/config/admin', {
        config: this.config,
        kikoetaWriteback: {
          enabled: this.kikoetaWriteback.enabled,
          authMode: this.kikoetaWriteback.authMode,
          // 留空表示沿用服务端已保存的密钥
          key: (this.kikoetaWritebackKey || '').trim()
        }
      })
        .then((response) => {
          this.loading = false
          if (response.data.kikoetaWriteback) {
            this.kikoetaWriteback = response.data.kikoetaWriteback
            this.kikoetaWritebackKey = ''
          }
          this.showSuccNotif(response.data.message)
        })
        .catch((error) => {
          this.loading = false
          if (error.response) {
            // 请求已发出，但服务器响应的状态码不在 2xx 范围内
            this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
          } else {
            this.showErrNotif(error.message || error)
          }
        })
    },

    changeOldWorkCardUIStyle(value) {
      this.$store.commit('AudioPlayer/SET_OLD_WORK_CARD_UI_STYLE', value);
    },

    changeOldSleepTimerUIStyle(value) {
      this.$store.commit('AudioPlayer/SET_OLD_SLEEP_TIMER_UI_STYLE', value);
    },

    changeEnableVideoSource(value) {
      this.$store.commit('AudioPlayer/SET_ENABLE_VIDEO_SOURCE', value);
    },

    changeEnableVisualizer(value) {
      this.$store.commit('AudioPlayer/SET_ENABLE_VISUALIZER', value);
    },

    changeEnableShowRecent(value) {
      this.$store.commit('AudioPlayer/SET_ENABLE_SHOW_RECENT', value);
    },

    generateWritebackKey() {
      // 16 位安全随机密钥；浏览器不支持 crypto 时退回 Math.random
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
      const values = new Uint32Array(16)
      if (window.crypto && window.crypto.getRandomValues) {
        window.crypto.getRandomValues(values)
      } else {
        for (let i = 0; i < values.length; i++) values[i] = Math.floor(Math.random() * 0xffffffff)
      }
      this.kikoetaWritebackKey = Array.from(values, (value) => chars[value % chars.length]).join('')
      this.showWritebackKey = true
    },

    async uncensorTags() {
      this.$q.dialog({
        title: '注意',
        message: '此操作无法回滚，确定要将标签名反和谐吗？',
        cancel: "取消",
        ok: "确定"
      }).onOk(async () => {
        this.$axios.post('/api/uncensor/tags')
          .then((_) => {
            this.$q.notify("修改成功")
          })
          .catch((err) => {
            this.$q.notify("修改失败", err.message)
            console.error(err)
          })
      })
    },

    refreshTagNames() {
      this.refreshTagsLoading = true
      this.$axios.post('/api/config/admin/refresh-tags')
        .then((response) => {
          this.$q.notify(response.data.message)
        })
        .catch((err) => {
          this.$q.notify("刷新失败", err.message)
          console.error(err)
        })
        .finally(() => {
          this.refreshTagsLoading = false
        })
    },

    // 检查重要文件夹配置是否正确
    checkImportantWorkTreeOptionValid() {
      const option = this.config.importantWorkTreeOption;
      if (option == 'off') {
        // option is off, just return empty
        this.importantWorkTreeOptionErrorMsg = "";
        return true;
      }

      const arr = option.split(':', 2);
      if (arr.length != 2) {
        this.importantWorkTreeOptionErrorMsg = "重要文件夹配置项无效，配置不全";
        return false;
      }

      const mode = arr[0]; // time or count
      if (!['time', 'count'].includes(mode)) {
        this.importantWorkTreeOptionErrorMsg = "重要文件夹配置项模式异常，请以 time: 或者 count: 开头"
        return false;
      }

      try {
        RegExp(arr[1], 'i'); // 忽略大小写
      } catch(e) {
        console.error(option, e);
        this.importantWorkTreeOptionErrorMsg = "重要文件夹配置正则匹配创建失败，请在冒号后面输入正确的正则表达式";
        return false;
      }

      this.importantWorkTreeOptionErrorMsg = "";
      return true;
    }
  },

  mounted() {
    this.darkModeTemp = this.darkMode;
    this.workListModeTemp = this.workListMode;
    this.transcodeOptionTemp = this.transcodeOption;
    
    // 把本地存储的 'wav,flac,avi'形式的字符串，
    // 设置到对应 transcodeFromTypes.wav = true/false 
    // 默认为false，存在的话就设置true

    const initTranscodeFromTypesDict = deepCopy(InitTranscodeFromTypesDict);
    this.transcodeFromTypes.split(',').forEach((extWithoutDot) => {
      if (initTranscodeFromTypesDict[extWithoutDot] !== undefined) {
        initTranscodeFromTypesDict[extWithoutDot] = true;
      }
    });
    this.transcodeFromTypesDict = initTranscodeFromTypesDict;
  },

  created () {
    this.requestConfig()

  }
}
</script>

<style scoped>
.settings-page ::v-deep .q-item {
  height: auto;
  min-height: 70px;
  padding-top: 10px;
  padding-bottom: 10px;
}

.settings-page ::v-deep .q-item__section--main {
  min-width: 0;
}

.settings-page ::v-deep .q-item__section--avatar {
  min-width: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.settings-page ::v-deep .q-item__section--avatar .q-btn-toggle {
  max-width: 100%;
  flex-wrap: wrap;
}

.save-btn-container {
  display: flex;
  justify-content: flex-end;
  padding: 0 24px 32px;
}

.save-btn-container .q-btn {
  min-width: 120px;
}

@media (max-width: 900px) {
  .settings-page ::v-deep .q-item {
    flex-wrap: wrap;
  }

  .settings-page ::v-deep .q-item__section--main {
    flex: 1 1 100%;
  }

  .settings-page ::v-deep .q-item__section--avatar {
    flex: 1 1 100%;
    justify-content: flex-start;
    padding-left: 0;
    padding-top: 8px;
  }
}

@media (max-width: 600px) {
  .save-btn-container {
    padding: 0 16px 24px;
  }

  .save-btn-container .q-btn {
    width: 100%;
  }
}
</style>