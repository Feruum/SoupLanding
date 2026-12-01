import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryResidency, toggleLayer } from './memory-stream.ts'

const steps = Array.from({ length: 5 }, (_, index) => ({
  label: String(index + 1).padStart(2, '0'),
  detail: 'Illustrated weights',
}))

test('initial residency keeps all layers in RAM and the reusable slot empty', () => {
  const state = memoryResidency(steps, null)
  assert.equal(state.ram.length, 5)
  assert.equal(state.vram, undefined)
  assert.equal(
    state.ram.every((layer) => !layer.resident),
    true,
  )
})

test('switching layers transfers exactly one layer, returning the previous one', () => {
  let selected = toggleLayer(steps, null, 'layer-2')
  assert.equal(memoryResidency(steps, selected).vram.id, 'layer-2')
  selected = toggleLayer(steps, selected, 'layer-4')
  const state = memoryResidency(steps, selected)
  assert.equal(state.vram.id, 'layer-4')
  assert.equal(state.ram.filter((layer) => layer.resident).length, 1)
  assert.equal(toggleLayer(steps, selected, 'layer-4'), null)
})

test('unknown layers cannot occupy the slot', () => {
  assert.equal(toggleLayer(steps, null, 'missing'), null)
  assert.equal(memoryResidency(steps, 'missing').vram, undefined)
})
