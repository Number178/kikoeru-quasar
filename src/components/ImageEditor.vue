<template>
  <q-card style="width: 100%; height: 100%;">
    <q-card-section>
      <div class="text-h6">图像编辑器</div>
    </q-card-section>
    <q-card-section style="display: flex; align-items: center; justify-content: center; width: 100%; height: calc(100% - 18rem);">
      <canvas ref="canvas" class="img" style="width: 100%; height: 100%;">
      </canvas>
    </q-card-section>
    <q-card-section align="right">
      <q-btn-toggle
        no-caps
        rounded
        unelevated
        toggle-color="primary"
        text-color="primary"
        class="cover-type-toggle"
        v-model="coverType"
        :options="optionRatio"
      />
    </q-card-section>
    <q-card-actions style="display: flex;">
        <div style="display: inline; flex-grow: 1; padding: 0 2rem 0 2rem">
          <span>调整裁剪区域</span>
          <q-slider v-model="offset" :min="0" :max="maxOffset" :disable="maxOffset < 2"/>
        </div>
        <div style="display: inline;">
          <q-btn color="primary" @click="confirmCrop">确认</q-btn>
          <q-btn color="negative" v-close-popup>取消</q-btn>
        </div>
    </q-card-actions>
  </q-card>
</template>

<script>
import { ServerApi } from 'src/utils';
import NotifyMixin from '../mixins/Notification.js'

const RatioMap = {
  main: 4/3, // 主封面
  sam: 1/1, // 缩略图
};

export default {
  name: 'ImageEditor',
  mixins: [NotifyMixin],

  props: {
    src: String,
    work_id: Number,
  },
  data() {
    return {
      offset: 0,
      maxOffset: 0,
      offsetDirection: "width", // "height"
      destRatio: RatioMap.main, // const dest width/height
      destHeight: 0,
      destWidth: 0,
      image: null,
      ctx: null,
      resizeObserver: null,
      coverType: "main", // "sam"
      optionRatio: [
        {label: "主封面", value: "main"},
        {label: "缩略图", value: "sam"},
      ]
    }
  },
  watch: {
    offset() {
      this.drawCropImg();
    },
    coverType() {
      this.destRatio = RatioMap[this.coverType];
      this.updateImg();
      this.drawCropImg();
    }
  },
  computed: {
    canvas() {
      return this.$refs.canvas;
    }
  },
  methods: {
    drawCropImg() {
      if (!(this.canvas && this.image && this.ctx)) {
        console.warn("canva/image/ctx not ready");
        return
      }
      const canvas = this.canvas;
      if (canvas.width != canvas.clientWidth || canvas.height != canvas.clientHeight) {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
      }
      this.ctx.clearRect(0, 0, canvas.width, canvas.height);

      const canvasRatio = canvas.width / canvas.height;
      let dx = 0, dy = 0, dw = 0, dh = 0;
      if (canvasRatio > this.destRatio) {
        dh = canvas.height;
        dw = this.destRatio * dh;
        dy = 0;
        dx = (canvas.width - dw) / 2;
      } else {
        dw = canvas.width;
        dh = dw / this.destRatio;
        dx = 0;
        dy = (canvas.height - dh) / 2;
      }

      const sx = this.offsetDirection == "width" ? this.offset : 0;
      const sy = this.offsetDirection == "width" ? 0 : this.offset;
      this.ctx.drawImage(this.image, sx, sy, this.destWidth, this.destHeight, dx, dy, dw, dh);
    },

    // 确认裁剪，并上传图像
    async confirmCrop() {
      const newCanvas = document.createElement("canvas");

      if (this.coverType === "main") {
        newCanvas.width = this.destWidth;
        newCanvas.height = this.destHeight;
      } else if (this.coverType === "sam") {
        // 缩略图封面尺寸固定为100x100
        newCanvas.width = 100;
        newCanvas.height = 100;
      }
      const ctx = newCanvas.getContext("2d");

      const sx = this.offsetDirection == "width" ? this.offset : 0;
      const sy = this.offsetDirection == "width" ? 0 : this.offset;
      const dx = 0, dy = 0, dw = newCanvas.width, dh = newCanvas.height;
      ctx.drawImage(this.image, sx, sy, this.destWidth, this.destHeight, dx, dy, dw, dh);
      const quality = 1;
      const newSrc = newCanvas.toDataURL('image/jpeg', quality);
      console.log("newSrc = ", newSrc);

      const data = await ServerApi.saveEditImg(this.work_id, newSrc, this.coverType);

      if (data.success) {
        this.$router.go(0);
      } else {
        this.showErrNotif("更新封面失败：" + data.message);
      }
    },

    // 图像更新、destRatio更新时，更新偏移offset
    updateImg() {
      const img = this.image;
      const imgRatio = img.width / img.height;
      if (imgRatio > this.destRatio) {
        this.destHeight = img.height;
        this.destWidth = img.height * this.destRatio;
        this.offsetDirection = "width";
        this.maxOffset = img.width - this.destWidth;
      } else {
        this.destWidth = img.width;
        this.destHeight = img.width / this.destRatio;
        this.offsetDirection = "height";
        this.maxOffset = img.height - this.destHeight;
      }
    },
  },
  mounted() {
    console.log("edit img for work_id ", this.work_id, this.src);
    const canvas = this.$refs.canvas;
    this.ctx = canvas.getContext('2d');
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;

    const img = new Image();
    img.src = this.src;
    img.onload = () => {
      this.image = img;
      this.updateImg();
      this.drawCropImg();
    };
    img.onerror = () => {
      alert('无法加载图像，请检查URL');
    };

    this.resizeObserver =  new ResizeObserver(() => {
        this.drawCropImg();
    });
    this.resizeObserver.observe(this.canvas);
  },
  destroyed() {
    this.resizeObserver.unobserve(this.canvas);
  },
}
</script>

<style lang="scss" scoped>

.img {
//  border: 1px solid red;
 object-fit: fill;
}
.cover-type-toggle {
  border: 1px solid #027be3
}
</style>