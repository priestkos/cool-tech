<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import type { Tool } from '@open-pencil/core'
import type { SceneNode } from '@open-pencil/scene-graph'
import { provideEditor } from '@open-pencil/vue'
import { CanvasRoot, CanvasSurface } from '@open-pencil/vue/canvas'
import { LayerTreeItem, LayerTreeRoot } from '@open-pencil/vue/primitives/LayerTree'
import { LayoutControlsRoot } from '@open-pencil/vue/primitives/LayoutControls'
import { PositionControlsRoot } from '@open-pencil/vue/primitives/PositionControls'
import { ToolbarItem, ToolbarRoot } from '@open-pencil/vue/primitives/Toolbar'

import { exportDesignMarkdown } from '@/lib/design-md'
import { exportFigDocument, importFigFile } from '@/lib/fig-io'
import { importHtmlSnippet } from '@/lib/html-import'
import { HTML_SNIPPETS } from '@/lib/html-snippets'
import { applyPlannerAction, PLANNER_ACTIONS } from '@/lib/layout-planner'
import { pageTreeJson, patchNodeFromTreeObject } from '@/lib/node-tree'
import { loadPreset, type PresetId } from '@/lib/presets'
import { createStudioEditor } from '@/lib/studio-editor'
import { fitPageInView } from '@/lib/viewport-fit'

const editor = createStudioEditor()
provideEditor(editor)

if (typeof window !== 'undefined') {
  ;(window as Window & { __studioFitViewport?: () => void }).__studioFitViewport = () =>
    fitPageInView(editor)
}

const activeTab = ref<'presets' | 'html' | 'plan' | 'variables'>('presets')
const designMd = ref('---\n# Load design-system preset to preview tokens\n---\n')
const treeText = ref('')
const treeDirty = ref(false)
const treeBaselineJson = ref('')
const treeError = ref('')
const canvasReady = ref(false)
const busy = ref(false)
const status = ref('CanvasKit loading…')
let designMdGeneration = 0

const canUndo = computed(() => editor.undo.canUndo)
const canRedo = computed(() => editor.undo.canRedo)

const TOOLS: Tool[] = ['SELECT', 'FRAME', 'RECTANGLE', 'ELLIPSE', 'TEXT', 'HAND']
const POSITION_FIELDS = ['x', 'y', 'width', 'height'] as const
type PositionField = (typeof POSITION_FIELDS)[number]
const FIELD_LABELS: Record<PositionField, string> = { x: 'X', y: 'Y', width: 'W', height: 'H' }
type FieldValue = number | symbol

interface PositionSlot {
  xValue: FieldValue
  yValue: FieldValue
  wValue: FieldValue
  hValue: FieldValue
  actions: {
    updateProp: (key: PositionField, value: number) => void
    commitProp: (key: PositionField, value: number, previous: number) => void
  }
}

function shownValue(position: PositionSlot, field: PositionField): number | '' {
  const values = {
    x: position.xValue,
    y: position.yValue,
    width: position.wValue,
    height: position.hValue,
  }
  const value = values[field]
  return typeof value === 'number' ? value : ''
}

function currentValue(position: PositionSlot, field: PositionField): FieldValue {
  const values = {
    x: position.xValue,
    y: position.yValue,
    width: position.wValue,
    height: position.hValue,
  }
  return values[field]
}

function setField(position: PositionSlot, field: PositionField, event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  const previous = currentValue(position, field)
  position.actions.updateProp(field, value)
  position.actions.commitProp(
    field,
    value,
    typeof previous === 'number' ? previous : value,
  )
}

function refreshTree() {
  treeText.value = pageTreeJson(editor.graph, editor.state.currentPageId)
  treeDirty.value = false
  treeBaselineJson.value = ''
}

async function refreshDesignMd() {
  const generation = ++designMdGeneration
  try {
    const md = await exportDesignMarkdown(editor.graph)
    if (generation !== designMdGeneration) return
    designMd.value = md
  } catch {
    if (generation !== designMdGeneration) return
    designMd.value = '---\n# Token export unavailable for this document\n---\n'
  }
}

watch(
  () => [editor.state.currentPageId, editor.state.selectedIds, editor.state.renderVersion],
  () => {
    if (!treeDirty.value) refreshTree()
    void refreshDesignMd()
  },
  { deep: true },
)

onMounted(async () => {
  loadPreset(editor, 'mobile-card')
  refreshTree()
  await refreshDesignMd()
})

function onCanvasReady() {
  canvasReady.value = true
  status.value = 'Ready'
  fitPageInView(editor, { settlePasses: 5 })
}

function onCanvasFailed(err: unknown) {
  status.value = `Canvas failed: ${String(err)}`
}

async function runSafe(
  label: string,
  fn: () => Promise<void> | void,
  options?: { fitViewport?: boolean },
) {
  busy.value = true
  status.value = label
  try {
    await fn()
    refreshTree()
    await refreshDesignMd()
    if (options?.fitViewport !== false && canvasReady.value) fitPageInView(editor)
    status.value = 'Ready'
  } catch (e) {
    status.value = `Error: ${String(e)}`
  } finally {
    busy.value = false
  }
}

function findNodeInTree(nodes: unknown, nodeId: string): Record<string, unknown> | null {
  if (!Array.isArray(nodes)) return null
  for (const n of nodes) {
    if (n && typeof n === 'object' && !Array.isArray(n)) {
      const obj = n as Record<string, unknown>
      if (obj.id === nodeId) return obj
      const nested = findNodeInTree(obj.children, nodeId)
      if (nested) return nested
    }
  }
  return null
}

function onTreeInput(event: Event) {
  if (!treeDirty.value) treeBaselineJson.value = treeText.value
  treeText.value = (event.target as HTMLTextAreaElement).value
  treeDirty.value = true
}

function applyTreeEdits() {
  treeError.value = ''
  const selected = [...editor.state.selectedIds][0]
  if (!selected) {
    treeError.value = 'Select a layer to apply JSON edits.'
    return
  }
  try {
    const parsed = JSON.parse(treeText.value) as unknown
    const target = findNodeInTree(parsed, selected)
    if (!target) {
      treeError.value = 'Selected node not found in tree JSON.'
      return
    }
    const node = editor.graph.getNode(selected)
    if (!node) {
      treeError.value = 'Selected layer no longer exists.'
      return
    }
    let patch = patchNodeFromTreeObject(selected, target, node)
    if (treeDirty.value && treeBaselineJson.value) {
      try {
        const baselineRoot = JSON.parse(treeBaselineJson.value) as unknown
        const baseline = findNodeInTree(baselineRoot, selected)
        if (patch && baseline) {
          const filtered: Partial<SceneNode> = {}
          for (const [key, val] of Object.entries(patch)) {
            if (baseline[key] !== target[key]) {
              Object.assign(filtered, { [key]: val })
            }
          }
          patch = Object.keys(filtered).length > 0 ? filtered : null
        }
      } catch {
        /* apply without baseline filter if baseline JSON is invalid */
      }
    }
    if (!patch) {
      treeError.value = 'No editable fields changed.'
      return
    }
    editor.updateNodeWithUndo(selected, patch, 'Tree inspector edit')
    refreshTree()
  } catch {
    treeError.value = 'Invalid JSON.'
  }
}

function onFigInput(event: Event) {
  if (busy.value) return
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  void runSafe('Importing .fig…', async () => {
    await importFigFile(editor, file)
  })
  input.value = ''
}

function downloadFig() {
  void runSafe(
    'Exporting .fig…',
    async () => {
    const bytes = await exportFigDocument(editor)
    const blob = new Blob([Uint8Array.from(bytes)], { type: 'application/octet-stream' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'openpencil-studio.fig'
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
    },
    { fitViewport: false },
  )
}

type LayoutSlot = {
  node: SceneNode | null
  editor: typeof editor
  actions: {
    updateProp: (key: 'itemSpacing', value: number) => void
    commitProp: (key: 'itemSpacing', value: number, previous: number) => void
  }
}

function setLayoutFlow(layout: LayoutSlot, event: Event) {
  if (!layout.node) return
  const mode = (event.target as HTMLSelectElement).value as 'HORIZONTAL' | 'VERTICAL'
  layout.editor.setLayoutMode(layout.node.id, mode)
}

function setLayoutGap(layout: LayoutSlot, event: Event) {
  if (!layout.node) return
  const value = Number((event.target as HTMLInputElement).value)
  const previous = layout.node.itemSpacing
  layout.actions.updateProp('itemSpacing', value)
  layout.actions.commitProp('itemSpacing', value, previous)
}

function tuneVariable(delta: number) {
  const collections = [...editor.graph.variableCollections.values()]
  const theme = collections.find((c) => c.name === 'Theme')
  if (!theme) return
  const spacing = editor.graph.getVariablesForCollection(theme.id).find((v) => v.name.includes('spacing'))
  if (!spacing || spacing.type !== 'FLOAT') return
  const current = editor.graph.resolveNumberVariable(spacing.id) ?? 16
  editor.updateVariableValue(spacing.id, theme.defaultModeId, Math.max(4, current + delta))
  void refreshDesignMd()
}
</script>

<template>
  <div class="studio" data-testid="studio-root">
    <header class="top">
      <div>
        <h1>OpenPencil Node Studio</h1>
        <p class="sub">CanvasKit + Taffy · @open-pencil/core 0.19.0-beta.2</p>
      </div>
      <div class="history">
        <button type="button" data-testid="undo-btn" :disabled="!canUndo" @click="editor.undo.undo()">
          Undo
        </button>
        <button type="button" data-testid="redo-btn" :disabled="!canRedo" @click="editor.undo.redo()">
          Redo
        </button>
        <span class="status">{{ status }}</span>
      </div>
    </header>

    <ToolbarRoot>
      <div class="toolbar">
        <ToolbarItem v-for="tool in TOOLS" :key="tool" v-slot="{ active, actions }" :tool="tool">
          <button type="button" :class="{ active }" @click="actions.select">{{ tool }}</button>
        </ToolbarItem>
      </div>
    </ToolbarRoot>

    <div class="main">
      <aside class="panel left">
        <div class="tabs">
          <button
            type="button"
            :class="{ on: activeTab === 'presets' }"
            @click="activeTab = 'presets'"
          >
            Presets
          </button>
          <button type="button" :class="{ on: activeTab === 'html' }" @click="activeTab = 'html'">
            HTML
          </button>
          <button type="button" :class="{ on: activeTab === 'plan' }" @click="activeTab = 'plan'">
            Plan
          </button>
          <button
            type="button"
            :class="{ on: activeTab === 'variables' }"
            @click="activeTab = 'variables'"
          >
            Tokens
          </button>
        </div>

        <div v-if="activeTab === 'presets'" class="section">
          <h3>Built-in presets</h3>
          <button
            v-for="id in ['mobile-card', 'saas-header', 'pricing-grid', 'design-system'] as PresetId[]"
            :key="id"
            type="button"
            class="row-btn"
            data-testid="preset-btn"
            :disabled="busy"
            @click="runSafe(`Loading ${id}…`, () => loadPreset(editor, id))"
          >
            {{ id }}
          </button>
          <h3>.fig import / export</h3>
          <label class="file">
            Import .fig
            <input
              type="file"
              accept=".fig"
              data-testid="fig-input"
              :disabled="busy"
              @change="onFigInput"
            />
          </label>
          <button type="button" class="row-btn" :disabled="busy" @click="downloadFig">
            Export .fig
          </button>
        </div>

        <div v-else-if="activeTab === 'html'" class="section">
          <h3>HTML/CSS → layers</h3>
          <button
            v-for="snippet in HTML_SNIPPETS"
            :key="snippet.id"
            type="button"
            class="row-btn"
            data-testid="html-snippet"
            :disabled="busy"
            @click="runSafe(`HTML ${snippet.label}…`, () => importHtmlSnippet(editor, snippet))"
          >
            {{ snippet.label }}
          </button>
        </div>

        <div v-else-if="activeTab === 'plan'" class="section">
          <h3>Offline layout planner</h3>
          <button
            v-for="action in PLANNER_ACTIONS"
            :key="action.id"
            type="button"
            class="row-btn"
            data-testid="plan-action"
            :disabled="busy"
            @click="runSafe(action.label, () => applyPlannerAction(editor, action.id))"
          >
            {{ action.label }}
          </button>
          <p class="hint">{{ PLANNER_ACTIONS[0]?.detail }}</p>
        </div>

        <div v-else class="section">
          <h3>Design variables</h3>
          <p class="hint">Load the design-system preset, then nudge spacing tokens.</p>
          <button type="button" class="row-btn" @click="tuneVariable(-4)">Spacing −4</button>
          <button type="button" class="row-btn" @click="tuneVariable(4)">Spacing +4</button>
        </div>
      </aside>

      <div class="center" data-testid="canvas-panel">
        <CanvasRoot @ready="onCanvasReady" @failed="onCanvasFailed">
          <CanvasSurface class="canvas-area" />
        </CanvasRoot>
        <p v-if="!canvasReady" class="canvas-hint">Initializing Skia WASM…</p>
      </div>

      <aside class="panel right">
        <LayerTreeRoot v-slot="{ visibleRows }">
          <div class="section">
            <h3>Layers</h3>
            <LayerTreeItem
              v-for="row in visibleRows"
              :key="row.node.id"
              v-slot="{ node, isSelected, padLeft, actions }"
              :node="row.node"
              :level="row.level"
              :has-children="row.hasChildren"
            >
              <div
                :class="{ active: isSelected }"
                :style="{ paddingLeft: `calc(${padLeft} + 8px)` }"
                class="list-item"
                @click="actions.select($event.shiftKey)"
              >
                <span v-if="row.hasChildren" class="toggle" @click.stop="actions.toggleExpand">▸</span>
                {{ node.name }}
              </div>
            </LayerTreeItem>
          </div>
        </LayerTreeRoot>

        <PositionControlsRoot v-slot="position">
          <div v-if="position.active" class="section">
            <h3>Position</h3>
            <label v-for="field in POSITION_FIELDS" :key="field">
              {{ FIELD_LABELS[field] }}
              <input
                type="number"
                :value="shownValue(position, field)"
                @change="setField(position, field, $event)"
              />
            </label>
          </div>
        </PositionControlsRoot>

        <LayoutControlsRoot v-slot="layout">
          <div v-if="layout.node && layout.node.layoutMode !== 'NONE'" class="section">
            <h3>Auto layout</h3>
            <template v-if="layout.isFlex">
              <label>
                Flow
                <select :value="layout.node.layoutMode" @change="setLayoutFlow(layout, $event)">
                  <option value="VERTICAL">Vertical</option>
                  <option value="HORIZONTAL">Horizontal</option>
                </select>
              </label>
            </template>
            <p v-else-if="layout.isGrid" class="hint">
              Grid layout — use the canvas to change grid structure.
            </p>
            <label>
              Gap
              <input
                type="number"
                :value="layout.node.itemSpacing"
                @change="setLayoutGap(layout, $event)"
              />
            </label>
          </div>
        </LayoutControlsRoot>

        <div class="section">
          <h3>Node tree JSON</h3>
          <textarea
            :value="treeText"
            data-testid="tree-json"
            class="code"
            spellcheck="false"
            rows="10"
            @input="onTreeInput"
          />
          <button type="button" class="row-btn" data-testid="apply-tree" @click="applyTreeEdits">
            Apply to selection
          </button>
          <p v-if="treeError" class="error">{{ treeError }}</p>
        </div>

        <div class="section">
          <h3>DESIGN.md preview</h3>
          <pre class="design-md" data-testid="design-md">{{ designMd }}</pre>
        </div>
      </aside>
    </div>
  </div>
</template>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
body {
  font-family: 'Inter', system-ui, sans-serif;
  background: #12141a;
  color: #e8ecf4;
}
.studio {
  display: flex;
  flex-direction: column;
  height: 100vh;
}
.top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
  border-bottom: 1px solid #2a3140;
  background: #0e1016;
}
.top h1 {
  font-size: 15px;
  font-weight: 650;
}
.sub {
  font-size: 12px;
  color: #8b97ad;
  margin-top: 2px;
}
.history {
  display: flex;
  gap: 8px;
  align-items: center;
}
.history button {
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid #2f3848;
  background: #1a2030;
  color: #e8ecf4;
  cursor: pointer;
}
.history button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.status {
  font-size: 12px;
  color: #9fb0c8;
  min-width: 140px;
}
.toolbar {
  display: flex;
  gap: 4px;
  padding: 6px 12px;
  background: #161b25;
  border-bottom: 1px solid #2a3140;
}
.toolbar button {
  padding: 4px 10px;
  font-size: 11px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: #c8d2e4;
  cursor: pointer;
}
.toolbar button.active {
  background: #2f6fdb;
  color: white;
}
.main {
  display: flex;
  flex: 1;
  min-height: 0;
}
.panel {
  width: 280px;
  background: #141923;
  border-color: #2a3140;
  overflow: auto;
}
.panel.left {
  border-right: 1px solid #2a3140;
}
.panel.right {
  border-left: 1px solid #2a3140;
  width: 320px;
}
.center {
  flex: 1;
  min-width: 0;
  position: relative;
  background: #0b0d12;
}
.canvas-area {
  width: 100%;
  height: 100%;
  display: block;
}
.canvas-hint {
  position: absolute;
  left: 16px;
  bottom: 12px;
  font-size: 12px;
  color: #8b97ad;
}
.section {
  padding: 10px 12px;
  border-bottom: 1px solid #222a38;
}
.section h3 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #7f8ca3;
  margin-bottom: 8px;
}
.tabs {
  display: flex;
  gap: 4px;
  padding: 8px;
  border-bottom: 1px solid #222a38;
}
.tabs button {
  flex: 1;
  font-size: 11px;
  padding: 6px 4px;
  border-radius: 6px;
  border: 0;
  background: #1a2030;
  color: #b6c2d8;
  cursor: pointer;
}
.tabs button.on {
  background: #2f6fdb;
  color: white;
}
.row-btn {
  width: 100%;
  text-align: left;
  margin-bottom: 6px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid #2a3448;
  background: #1a2030;
  color: #e8ecf4;
  cursor: pointer;
  font-size: 12px;
}
.row-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.list-item {
  padding: 4px 8px;
  font-size: 12px;
  border-radius: 4px;
  cursor: pointer;
}
.list-item:hover {
  background: #222a38;
}
.list-item.active {
  background: #2f6fdb;
}
.toggle {
  display: inline-block;
  width: 14px;
  margin-right: 4px;
}
.code {
  width: 100%;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  background: #0b0f16;
  color: #d6e0f5;
  border: 1px solid #2a3448;
  border-radius: 8px;
  padding: 8px;
}
.design-md {
  font-family: ui-monospace, monospace;
  font-size: 10px;
  line-height: 1.45;
  max-height: 180px;
  overflow: auto;
  white-space: pre-wrap;
  background: #0b0f16;
  border: 1px solid #2a3448;
  border-radius: 8px;
  padding: 8px;
}
.hint {
  font-size: 11px;
  color: #7f8ca3;
  margin-top: 6px;
}
.error {
  color: #f87171;
  font-size: 11px;
  margin-top: 6px;
}
.file input {
  display: block;
  margin-top: 6px;
  font-size: 11px;
}
label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 6px;
}
label input {
  flex: 1;
  background: #0b0f16;
  border: 1px solid #2a3448;
  color: #e8ecf4;
  border-radius: 6px;
  padding: 4px 6px;
}
</style>