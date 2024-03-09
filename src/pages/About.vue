<template>
  <div class="q-pa-lg">

    <h2>GitHub</h2>
    <div class="tab">
      <a href="https://github.com/Number178/kikoeru-express">
        <q-btn outline label="后端仓库" push color="primary" />
      </a>
      <p>如果你发现了任何bug或者体验上的任何问题，欢迎在这个仓库里提交issue反馈。</p>
      <br />
      

      <a href="https://github.com/Number178/kikoeru-quasar">
        <q-btn outline label="前端仓库" push color="primary" class="q-mt-lg" />
      </a>
      <br />

      <a href="https://github.com/Number178/kikoeru-translate">
        <q-btn outline label="AI翻译仓库" push color="primary" class="q-mt-lg" />
      </a>
    </div>

    <h2>发布</h2>
    <div class="tab">
      <a href="https://hub.docker.com/r/number17/kikoeru">
        <q-btn outline label="Docker镜像地址" push color="secondary" />
      </a>
      <br />
      <p>Docker Hub主页中会有每一次更新的功能说明，以及AI翻译工具的使用说明文档、录屏、权重等。</p>
      <br />

      <a href="https://github.com/Number178/kikoeru-express/releases">
        <q-btn outline label="Windows本地运行包" push color="secondary" class="q-mt-lg" />
      </a>
      <p>Windows包和Docker镜像同步发布，功能一致。</p>
      <br />
    </div>

    <h2>iOS客户端</h2>
    <div class="tab">
      <a href="https://testflight.apple.com/join/Zh9mreFq">
        <q-btn outline label="加入test flight测试" push color="warning" />
      </a>
      <p>解决iOS17.3以上系统，后台无法连播的bug，持续更新功能中。</p>
      <br />

      <a href="https://number17.online/docs/kikoeru-app/">
        <q-btn outline label="iOS客户端使用说明" push color="warning" class="q-mt-lg" />
      </a>
    </div>
  </div>
</template>

<script>

export default {
  name: "About",
  data() {
    return {
      name: '',
      password: '',
    }
  },

  methods: {
  }
}
</script>

<style scoped>
.tab {
  padding-left: 2rem;
}
</style>