<template>
  <div>
    <div v-if="worksWithoutSelf.length > 1" class="q-mt-sm q-px-sm" >
      <q-list bordered separator>
        <q-item-label header>关联作品</q-item-label>
        <q-item
          v-for="rw in worksWithoutSelf"
          :key="rw.id"
          :to="`/work/${rw.id}`"
          :disable="rw.id == metadata.id"
        >
          <q-item-section>
            <q-item-label>
            {{idNumberToCode(rw.id)}}
            </q-item-label>
            <q-item-label caption>{{rw.name}}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </div>
  </div>
</template>

<script>

import {idNumberToCode} from '../utils'

export default {
  name: 'RelatedWorks',
  props: {
    metadata: { // for identify different scrollable by the name
      type: Object,
      required: true,
    }
  },
  data() {
    return {
      idNumberToCode,
    }
  },
  computed: {
    worksWithoutSelf() {
      if (!this.metadata.relatedWorks) return []
      return this.metadata.relatedWorks;
    }
  },
  mounted() {
  },
  methods: {
  }
}
</script>
<style>
</style>