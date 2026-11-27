<script setup lang="ts" generic="T extends string">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { PhCaretDown, PhCheck } from '@phosphor-icons/vue';

/**
 * Mint-styled listbox: a glass trigger and a dense, floating option sheet
 * (replaces the OS-native <select>, whose popup ignores the site's styling).
 */
const props = defineProps<{
  modelValue: T;
  options: { id: T; label: string; hint?: string }[];
  label?: string;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: T] }>();

const open = ref(false);
const root = ref<HTMLElement | null>(null);
const listRef = ref<HTMLElement | null>(null);
const highlighted = ref(0);
const listId = `glass-select-${Math.random().toString(36).slice(2, 9)}`;

const selected = computed(
  () => props.options.find((o) => o.id === props.modelValue) ?? props.options[0],
);

async function openList(): Promise<void> {
  open.value = true;
  highlighted.value = Math.max(0, props.options.findIndex((o) => o.id === props.modelValue));
  await nextTick();
  listRef.value?.focus();
}

function close(): void {
  open.value = false;
}

function choose(id: T): void {
  emit('update:modelValue', id);
  close();
}

function onListKey(e: KeyboardEvent): void {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    highlighted.value = (highlighted.value + 1) % props.options.length;
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    highlighted.value = (highlighted.value - 1 + props.options.length) % props.options.length;
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    const opt = props.options[highlighted.value];
    if (opt) choose(opt.id);
  } else if (e.key === 'Escape' || e.key === 'Tab') {
    close();
  }
}

function onDocPointer(e: PointerEvent): void {
  if (!open.value) return;
  if (root.value && e.target instanceof Node && !root.value.contains(e.target)) close();
}

onMounted(() => document.addEventListener('pointerdown', onDocPointer));
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocPointer));
</script>

<template>
  <div ref="root" class="glass-select relative">
    <button
      type="button"
      class="glass-select__trigger"
      :class="{ 'is-open': open }"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="listId"
      :aria-label="label"
      @click="open ? close() : openList()"
      @keydown.down.prevent="openList()"
    >
      <span class="truncate">{{ selected?.label }}</span>
      <PhCaretDown :size="13" weight="bold" class="glass-select__caret" />
    </button>

    <Transition name="glass-select-pop">
      <ul
        v-if="open"
        :id="listId"
        ref="listRef"
        role="listbox"
        tabindex="-1"
        class="glass-select__list"
        :aria-activedescendant="`${listId}-${highlighted}`"
        @keydown="onListKey"
      >
        <li
          v-for="(opt, i) in options"
          :id="`${listId}-${i}`"
          :key="opt.id"
          role="option"
          :aria-selected="opt.id === modelValue"
          class="glass-select__option"
          :class="{ 'is-highlighted': i === highlighted, 'is-selected': opt.id === modelValue }"
          @pointerenter="highlighted = i"
          @click="choose(opt.id)"
        >
          <span class="min-w-0 flex-1 truncate">{{ opt.label }}</span>
          <span v-if="opt.hint" class="glass-select__hint">{{ opt.hint }}</span>
          <PhCheck v-if="opt.id === modelValue" :size="13" weight="bold" class="shrink-0" />
        </li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped>
.glass-select__trigger {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 36px;
  padding: 0 12px 0 14px;
  border: none;
  border-radius: 12px;
  background: rgb(255 255 255 / 9%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 14%);
  color: #f5f5f7;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 160ms ease;
}

.glass-select__trigger:hover,
.glass-select__trigger.is-open {
  background: rgb(255 255 255 / 15%);
}

.glass-select__trigger:focus-visible {
  outline: 2px solid rgb(255 255 255 / 55%);
  outline-offset: 2px;
}

.glass-select__caret {
  flex-shrink: 0;
  opacity: 0.7;
  transition: transform 220ms cubic-bezier(0.32, 0.72, 0, 1);
}

.is-open .glass-select__caret {
  transform: rotate(180deg);
}

.glass-select__list {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(100% + 8px);
  z-index: 40;
  margin: 0;
  padding: 5px;
  list-style: none;
  border-radius: 16px;
  background: rgb(22 22 28 / 94%);
  box-shadow:
    0 24px 56px -12px rgb(0 0 0 / 70%),
    inset 0 1px 0 rgb(255 255 255 / 12%),
    inset 0 0 0 1px rgb(255 255 255 / 6%);
  outline: none;
  transform-origin: bottom center;
}

.glass-select__option {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 34px;
  padding: 0 11px;
  border-radius: 10px;
  color: rgb(245 245 247 / 78%);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background 100ms ease, color 100ms ease;
}

.glass-select__option.is-highlighted {
  background: rgb(255 255 255 / 9%);
  color: #fff;
}

.glass-select__option.is-selected {
  color: #fff;
  font-weight: 600;
}

.glass-select__hint {
  font-family: var(--font-mono);
  font-size: 10px;
  color: rgb(245 245 247 / 45%);
}

.glass-select-pop-enter-active,
.glass-select-pop-leave-active {
  transition:
    opacity 180ms cubic-bezier(0.32, 0.72, 0, 1),
    transform 220ms cubic-bezier(0.32, 0.72, 0, 1);
}

.glass-select-pop-enter-from,
.glass-select-pop-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.97);
}
</style>
