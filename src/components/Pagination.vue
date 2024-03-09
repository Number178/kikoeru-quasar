<template>
  <div>
    <div class="row">
      <q-btn outline size="md" padding="none" class="q-mx-xs jump-unit" icon="chevron_left"
        @click="gotoIndex(value - 1)" :disable="value - 1 < min">
        <q-tooltip>上一页</q-tooltip>
      </q-btn>

      <span v-for="i in leadingItems" :key="i">
        <q-btn outline size="md" padding="none" class="q-mx-xs jump-unit" :disable="i === null" @click="gotoIndex(i)">
          {{ i == null ? "..." : i }}
        </q-btn>
      </span>

      <span v-for="i in centerItems" :key="i">
        <q-btn outline size="md" padding="none" class="q-mx-xs jump-unit" :color="i == value ? 'primary' : ''"
          @click="gotoIndex(i)" :disable="value === i">
          {{ i }}
        </q-btn>
      </span>

      <span v-for="i in trailingItems" :key="i">
        <q-btn outline size="md" padding="none" class="q-mx-xs jump-unit" :disable="i === null" @click="gotoIndex(i)">
          {{ i == null ? "..." : i }}
        </q-btn>
      </span>

      <q-btn outline size="md" padding="none" class="q-mx-xs jump-unit" icon="chevron_right"
        @click="gotoIndex(value + 1)" :disable="value + 1 > max">
        <q-tooltip>下一页</q-tooltip>
      </q-btn>

      <q-input v-model="jump" dense outlined class="super-small" placeholder="跳转到" @keyup.enter="jumpText"/>
    </div>
  </div>

</template>

<script>

const centerRange = 2; // 从中心向两边显示另外两个跳转按钮

export default {
  name: 'Pagination',

  props: {
    value: {
      type: Number,
      required: true
    },

    max: {
      type: Number,
      required: true
    },

    min: {
      type: Number,
      default: 1,
    }
  },

  computed: {
    leadingItems() {
      const dist = this.value - this.min;
      // 1 2 3 4 5
      // ^       ^  dist = 4
      if (dist <= centerRange) {
        return []
      } else if (dist >= centerRange + 2) {
        return [this.min, null] // null for ...
      } else {
        return [this.min]
      }
    },

    centerItems() {
      const items = [];
      for (
        let i = Math.max(this.min, this.value - centerRange);
        i <= Math.min(this.max, this.value + centerRange);
        ++i
      ) {
        items.push(i)
      }
      return items
    },

    trailingItems() {
      const dist = this.max - this.value;
      // 1 2 3 4 5
      // ^       ^  dist = 4
      if (dist <= centerRange) {
        return []
      } else if (dist >= centerRange + 2) {
        return [null, this.max] // null for ...
      } else {
        return [this.max]
      }
    }
  },

  data() {
    return {
      jump: "",
    }
  },

  methods: {
    gotoNext() {
      this.$emit("goto", this.value + 1);
    },
    gotoIndex(i) {
      this.$emit("goto", Math.max(this.min, Math.min(this.max, i)));
    },
    jumpText() {
      const i = parseInt(this.jump);
      if (i) {
        this.gotoIndex(i);
      }
    }
  }
}
</script>

<style lang="scss">

.jump-unit {
  min-width: 1.5rem;
  height: 1.5rem;
  padding: 0 4px;
}

.super-small.q-field--dense {
  .q-field__inner {
    height: 1.5rem !important;
    width: 4rem;
    padding-top: 0px !important;
  }

  .q-field__control {
    height: 1.5rem !important;
    min-height: 1.5rem !important;
  }

  .q-field__marginal {
    height: 1.5rem !important;
  }

  .q-field__label {
    top: 0px !important;
  }

  input,input::placeholder {
    font-size: 0.75rem;
  }
}

</style>