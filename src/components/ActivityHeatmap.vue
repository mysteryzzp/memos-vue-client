<script setup lang="ts">
import { computed, ref } from 'vue';
import { toLocalDateKey } from '@/src/utils/format';

const props = defineProps<{
  dateCounts: Record<string, number>;
  selectedDate: string;
}>();

const emit = defineEmits<{
  (e: 'select-date', dateKey: string): void;
}>();

const WEEKS = 14;
const hoverInfo = ref<{ date: string; count: number } | null>(null);

interface DayCell {
  dateKey: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  isFuture: boolean;
  isToday: boolean;
}

const columns = computed<DayCell[][]>(() => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = toLocalDateKey(today);

  // Align end to the Saturday of current week so columns stay neat (Sun..Sat)
  const dayOfWeek = today.getDay(); // 0=Sun..6=Sat
  const end = new Date(today);
  end.setDate(today.getDate() + (6 - dayOfWeek));

  const start = new Date(end);
  start.setDate(end.getDate() - (WEEKS * 7 - 1));

  const grid: DayCell[][] = [];
  const cursor = new Date(start);

  for (let w = 0; w < WEEKS; w++) {
    const col: DayCell[] = [];
    for (let d = 0; d < 7; d++) {
      const dateKey = toLocalDateKey(cursor);
      const isFuture = cursor.getTime() > today.getTime();
      const count = isFuture ? 0 : props.dateCounts[dateKey] ?? 0;
      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (count >= 6) level = 4;
      else if (count >= 4) level = 3;
      else if (count >= 2) level = 2;
      else if (count >= 1) level = 1;

      col.push({
        dateKey,
        count,
        level,
        isFuture,
        isToday: dateKey === todayKey,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    grid.push(col);
  }
  return grid;
});

const monthRangeLabel = computed(() => {
  const firstCol = columns.value[0];
  const lastCol = columns.value[columns.value.length - 1];
  if (!firstCol || !lastCol) return '';
  const startMonth = Number.parseInt(firstCol[0].dateKey.slice(5, 7), 10);
  const endMonth = Number.parseInt(lastCol[6].dateKey.slice(5, 7), 10);
  return `${startMonth}月 – ${endMonth}月`;
});

const totalInRange = computed(() => {
  let sum = 0;
  for (const col of columns.value) {
    for (const cell of col) {
      if (!cell.isFuture) sum += cell.count;
    }
  }
  return sum;
});

function getCellStyle(level: 0 | 1 | 2 | 3 | 4): Record<string, string> {
  return { backgroundColor: `var(--heat-${level})` };
}

function handleCellClick(cell: DayCell) {
  if (cell.isFuture) return;
  emit('select-date', cell.dateKey);
}
</script>

<template>
  <div class="space-y-2.5">
    <div class="flex items-center justify-between gap-2 h-4 text-[12px] leading-4">
      <span class="text-ink-muted font-medium whitespace-nowrap shrink-0">活跃记录</span>
      <span class="flex-1 min-w-0 text-right font-mono text-[11px] leading-4 tabular-nums text-ink-subtle whitespace-nowrap truncate">
        <template v-if="hoverInfo">
          {{ hoverInfo.date }} · {{ hoverInfo.count }}条
        </template>
        <template v-else-if="selectedDate">
          {{ selectedDate }} · {{ dateCounts[selectedDate] ?? 0 }}条
        </template>
        <template v-else>
          {{ monthRangeLabel }} · {{ totalInRange }}条
        </template>
      </span>
    </div>

    <div
      class="grid -m-[1.5px]"
      :style="{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }"
      @mouseleave="hoverInfo = null"
    >
      <div v-for="(col, colIdx) in columns" :key="colIdx" class="flex flex-col">
        <div
          v-for="cell in col"
          :key="cell.dateKey"
          class="p-[1.5px]"
          @mouseenter="hoverInfo = cell.isFuture ? null : { date: cell.dateKey, count: cell.count }"
        >
          <button
            type="button"
            :disabled="cell.isFuture"
            @click="handleCellClick(cell)"
            @focus="hoverInfo = cell.isFuture ? null : { date: cell.dateKey, count: cell.count }"
            @blur="hoverInfo = null"
            :title="cell.isFuture ? '' : `${cell.dateKey}：${cell.count} 条笔记`"
            :aria-label="cell.isFuture ? '未来日期' : `${cell.dateKey} ${cell.count} 条笔记`"
            class="block aspect-square w-full rounded-[2.5px] transition-transform duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent"
            :class="[
              cell.isFuture ? 'opacity-20 cursor-default' : 'cursor-pointer hover:scale-110',
              selectedDate === cell.dateKey ? 'ring-[1.5px] ring-accent ring-offset-1 ring-offset-canvas' : '',
              cell.isToday && selectedDate !== cell.dateKey ? 'ring-1 ring-ink-subtle' : '',
            ]"
            :style="getCellStyle(cell.level)"
          />
        </div>
      </div>
    </div>

    <div class="flex items-center justify-between text-[11px] text-ink-subtle">
      <button
        v-if="selectedDate"
        type="button"
        @click="emit('select-date', selectedDate)"
        class="text-accent hover:underline cursor-pointer"
      >
        清除日期
      </button>
      <span v-else>点击格子筛选当日</span>
    </div>
  </div>
</template>
