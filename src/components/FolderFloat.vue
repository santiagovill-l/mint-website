<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';

export interface FolderFloatItem {
  id: string;
  label: string;
  accentColor?: string;
}

const props = withDefaults(
  defineProps<{
    items: FolderFloatItem[];
    selectedId?: string;
    label?: string;
    sublabel?: string;
    trigger?: 'hover' | 'click';
    defaultOpen?: boolean;
    closeOnSelect?: boolean;
    width?: number;
    height?: number;
    radius?: number;
    lift?: number;
    tilt?: number;
    flapAngle?: number;
    restAngle?: number;
    openDuration?: number;
    stagger?: number;
    bounce?: number;
  }>(),
  {
    selectedId: '',
    label: 'Native Engines',
    sublabel: '',
    trigger: 'hover',
    defaultOpen: false,
    closeOnSelect: false,
    width: 212,
    height: 152,
    radius: 16,
    lift: 28,
    tilt: 7,
    flapAngle: 34,
    restAngle: 16,
    openDuration: 520,
    stagger: 45,
    bounce: 0.3,
  },
);

const emit = defineEmits<{
  select: [item: FolderFloatItem, index: number];
  openChange: [open: boolean];
}>();

const open = ref(props.defaultOpen);
const poppedId = ref<string | null>(null);
let popTimer: number | null = null;
let leaveTimer: number | null = null;

const subText = computed(
  () => props.sublabel || `${props.items.length} ${props.items.length === 1 ? 'platform' : 'platforms'}`,
);

function setOpen(next: boolean): void {
  if (open.value === next) return;
  open.value = next;
  emit('openChange', next);
}

watch(
  () => props.defaultOpen,
  (val) => {
    open.value = val;
  },
);

/**
 * Deterministic 2-row staggered cloud layout mirroring Vue Bits Folder Float:
 * Row 0 (lower, closer to folder): 3 items; Row 1 (upper): remaining items.
 */
const itemPositions = computed(() => {
  const n = props.items.length;
  const bottomCount = n <= 3 ? n : Math.ceil(n / 2);
  const topCount = n - bottomCount;
  const balancedTilts = [-4.5, 0, 4.5, -3.2, 3.2];

  return props.items.map((_, i) => {
    const isTop = i >= bottomCount;
    const rowCount = isTop ? topCount : bottomCount;
    const col = isTop ? i - bottomCount : i;
    const stepX = isTop ? 152 : 140;
    const x = Math.round((col - (rowCount - 1) / 2) * stepX);
    const y = isTop ? -(props.lift + 66) : -(props.lift + 14);
    const r = balancedTilts[i] ?? 0;
    const phase = `${(i * 0.48).toFixed(2)}s`;
    return { x, y, r, phase };
  });
});

const rootStyle = computed<Record<string, string>>(() => ({
  '--ff-w': `${props.width}px`,
  '--ff-h': `${props.height}px`,
  '--ff-r': `${props.radius}px`,
  '--ff-flap': `${props.flapAngle}deg`,
  '--ff-rest': `${props.restAngle}deg`,
  '--ff-open': `${props.openDuration}ms`,
  '--ff-close': `${Math.round(props.openDuration * 0.6)}ms`,
  '--ff-stagger': `${props.stagger}ms`,
  '--ff-spring': `cubic-bezier(0.34, ${(1 + props.bounce * 1.9).toFixed(2)}, 0.64, 1)`,
  '--ff-ease-out': 'cubic-bezier(0.23, 1, 0.32, 1)',
}));

function onPointerEnter(): void {
  if (props.trigger !== 'hover') return;
  if (leaveTimer !== null) {
    window.clearTimeout(leaveTimer);
    leaveTimer = null;
  }
  setOpen(true);
}

function onPointerLeave(): void {
  if (props.trigger !== 'hover') return;
  if (leaveTimer !== null) window.clearTimeout(leaveTimer);
  leaveTimer = window.setTimeout(() => {
    setOpen(false);
  }, 160);
}

function onTriggerClick(): void {
  setOpen(!open.value);
}

function onSelectItem(item: FolderFloatItem, index: number): void {
  poppedId.value = item.id;
  if (popTimer !== null) window.clearTimeout(popTimer);
  popTimer = window.setTimeout(() => {
    poppedId.value = null;
  }, 340);
  emit('select', item, index);
  if (props.closeOnSelect) {
    setOpen(false);
  }
}

function onKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && open.value) {
    setOpen(false);
  }
}

onBeforeUnmount(() => {
  if (popTimer !== null) window.clearTimeout(popTimer);
  if (leaveTimer !== null) window.clearTimeout(leaveTimer);
});
</script>

<template>
  <div
    class="folder-float"
    :data-open="open ? '' : undefined"
    :style="rootStyle"
    @pointerenter="onPointerEnter"
    @pointerleave="onPointerLeave"
    @keydown="onKeyDown"
  >
    <!-- Floating Cloud of Items -->
    <div class="folder-float__items">
      <button
        v-for="(item, i) in items"
        :key="item.id"
        type="button"
        class="folder-float__item"
        :class="{
          'is-selected': selectedId === item.id,
          'is-popped': poppedId === item.id,
        }"
        :style="{
          '--i': String(i),
          '--tx': `${itemPositions[i]?.x ?? 0}px`,
          '--ty': `${itemPositions[i]?.y ?? -32}px`,
          '--r': `${itemPositions[i]?.r ?? 0}deg`,
          '--phase': itemPositions[i]?.phase ?? '0s',
          '--rev-i': String(Math.max(0, items.length - 1 - i)),
        }"
        :aria-pressed="selectedId === item.id"
        @click="onSelectItem(item, i)"
      >
        <span class="folder-float__drift">
          <slot name="item" :item="item" :selected="selectedId === item.id">
            <span
              v-if="item.accentColor"
              class="folder-float__dot"
              :style="{ backgroundColor: item.accentColor }"
              aria-hidden="true"
            />
            <span>{{ item.label }}</span>
          </slot>
        </span>
      </button>
    </div>

    <!-- 3D Hinged Clear Glass Folder -->
    <div class="folder-float__folder">
      <span class="folder-float__back" aria-hidden="true" />
      <span class="folder-float__paper" aria-hidden="true" />
      <span class="folder-float__front" aria-hidden="true">
        <span class="folder-float__label">{{ label }}</span>
        <span class="folder-float__sub">{{ subText }}</span>
      </span>
      <button
        type="button"
        class="folder-float__trigger"
        :aria-expanded="open"
        :aria-label="`${label}, ${subText}`"
        @click="onTriggerClick"
      />
    </div>
  </div>
</template>

<style scoped>
.folder-float {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  padding-top: 14px;
  user-select: none;
}

.folder-float__items {
  position: absolute;
  left: 50%;
  top: 14px;
  width: 0;
  height: 0;
  z-index: 4;
}

/* Invisible hover bridge across the floating cloud */
.folder-float[data-open] .folder-float__items::before {
  content: "";
  position: absolute;
  left: -210px;
  top: -135px;
  width: 420px;
  height: 155px;
  pointer-events: auto;
}

.folder-float__item {
  position: absolute;
  left: 0;
  top: 0;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, 42px) scale(0.62) rotate(0deg);
  transition:
    transform var(--ff-close) var(--ff-ease-out) calc(var(--rev-i) * var(--ff-stagger) * 0.5),
    opacity calc(var(--ff-close) * 0.7) ease calc(var(--rev-i) * var(--ff-stagger) * 0.5);
}

.folder-float[data-open] .folder-float__item {
  opacity: 1;
  pointer-events: auto;
  transform: translate(calc(-50% + var(--tx)), var(--ty)) scale(1) rotate(var(--r));
  transition:
    transform var(--ff-open) var(--ff-spring) calc(var(--i) * var(--ff-stagger)),
    opacity 220ms ease calc(var(--i) * var(--ff-stagger));
}

.folder-float[data-open] .folder-float__item:hover {
  transform: translate(calc(-50% + var(--tx)), calc(var(--ty) - 3px)) scale(1.05) rotate(var(--r));
}

.folder-float__drift {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 14px;
  border-radius: 999px;
  white-space: nowrap;
  font-size: 12.5px;
  font-weight: 500;
  letter-spacing: -0.01em;
  color: #f5f5f7;
  background: rgb(18 19 24 / 82%);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 20%),
    0 10px 26px rgb(0 0 0 / 36%);
  backdrop-filter: saturate(160%) blur(18px);
  -webkit-backdrop-filter: saturate(160%) blur(18px);
  transition:
    background-color 180ms ease,
    color 180ms ease,
    box-shadow 180ms ease;
}

.folder-float[data-open] .folder-float__item:hover .folder-float__drift {
  background: rgb(28 30 38 / 92%);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 28%),
    0 14px 32px rgb(0 0 0 / 44%);
}

.folder-float__item.is-selected .folder-float__drift {
  background: #ffffff;
  color: #111114;
  font-weight: 600;
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 90%),
    0 14px 32px rgb(0 0 0 / 44%);
}

.folder-float[data-open] .folder-float__item.is-selected:hover .folder-float__drift {
  background: #ffffff;
  color: #111114;
}

.folder-float__item.is-popped .folder-float__drift {
  animation: folder-float-pop 320ms var(--ff-spring);
}

.folder-float[data-open] .folder-float__drift {
  animation: folder-float-drift 3.4s ease-in-out var(--phase) infinite alternate;
}

.folder-float__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.folder-float__folder {
  position: relative;
  width: var(--ff-w);
  height: var(--ff-h);
}

.folder-float__back {
  position: absolute;
  inset: 0;
  border-radius: var(--ff-r);
  background: rgb(18 19 24 / 72%);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 14%),
    0 24px 56px rgb(0 0 0 / 44%);
  backdrop-filter: saturate(160%) blur(22px);
  -webkit-backdrop-filter: saturate(160%) blur(22px);
  transform-origin: 50% 100%;
  transform: perspective(600px) rotateX(8deg);
  z-index: 0;
}

.folder-float__back::before {
  content: "";
  position: absolute;
  left: 0;
  top: -13px;
  width: 44%;
  height: 18px;
  border-radius: 12px 12px 0 0;
  background: rgb(18 19 24 / 78%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 14%);
}

.folder-float__paper {
  position: absolute;
  top: 10%;
  left: 8%;
  right: 8%;
  height: 52%;
  border-radius: 10px;
  background: linear-gradient(180deg, rgb(255 255 255 / 22%), rgb(255 255 255 / 8%));
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 35%),
    0 4px 14px rgb(0 0 0 / 24%);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  z-index: 1;
  opacity: 0;
  transform: translateY(12px);
  transition:
    transform var(--ff-open) var(--ff-ease-out),
    opacity 220ms ease;
}

.folder-float[data-open] .folder-float__paper {
  opacity: 1;
  transform: translateY(0);
}

.folder-float__front {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 76%;
  border-radius: var(--ff-r);
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  text-align: left;
  background: linear-gradient(180deg, rgb(42 44 52 / 78%), rgb(20 21 26 / 88%) 68%);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 24%),
    0 -10px 26px rgb(0 0 0 / 34%);
  backdrop-filter: saturate(175%) blur(24px);
  -webkit-backdrop-filter: saturate(175%) blur(24px);
  z-index: 2;
  transform-origin: 50% 100%;
  transform: perspective(600px) rotateX(calc(var(--ff-rest) * -1));
  transition: transform var(--ff-open) var(--ff-ease-out);
}

.folder-float[data-open] .folder-float__front {
  transform: perspective(600px) rotateX(calc(var(--ff-flap) * -1));
}

.folder-float__label {
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.2;
  color: #f5f5f7;
}

.folder-float__sub {
  margin-top: 3px;
  font-size: 11px;
  color: rgb(245 245 247 / 62%);
}

.folder-float__trigger {
  position: absolute;
  inset: 0;
  z-index: 3;
  border: none;
  border-radius: var(--ff-r);
  background: transparent;
  cursor: pointer;
}

@keyframes folder-float-drift {
  0% {
    transform: translateY(0);
  }
  100% {
    transform: translateY(-4px);
  }
}

@keyframes folder-float-pop {
  0% {
    transform: scale(1);
  }
  35% {
    transform: scale(1.1);
  }
  100% {
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .folder-float__front,
  .folder-float__paper,
  .folder-float__item {
    transition: opacity 200ms ease;
  }
  .folder-float[data-open] .folder-float__front {
    transform: perspective(600px) rotateX(calc(var(--ff-rest) * -1));
  }
  .folder-float[data-open] .folder-float__drift {
    animation: none;
  }
}
</style>
