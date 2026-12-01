import test from 'node:test'
import assert from 'node:assert/strict'
import { initChartReveal } from './chart-reveal.ts'

class Events {
  listeners = new Map()
  addEventListener(name, listener) {
    if (!this.listeners.has(name)) this.listeners.set(name, new Set())
    this.listeners.get(name).add(listener)
  }
  removeEventListener(name, listener) {
    this.listeners.get(name)?.delete(listener)
  }
  emit(name, event = {}) {
    for (const listener of this.listeners.get(name) ?? []) listener(event)
  }
  get size() {
    return [...this.listeners.values()].reduce((n, group) => n + group.size, 0)
  }
}

function fixture({ reduced = false, unsupported = false } = {}) {
  const doc = new Events(),
    view = new Events(),
    media = new Events(),
    plot = new Events()
  plot.dataset = {}
  doc.defaultView = view
  plot.ownerDocument = doc
  media.matches = reduced
  view.matchMedia = () => media
  const observers = []
  if (!unsupported)
    view.IntersectionObserver = class {
      constructor(callback) {
        this.callback = callback
        observers.push(this)
      }
      observe(target) {
        this.target = target
      }
      disconnect() {
        this.target = undefined
      }
      enter(ratio = 0.2) {
        this.callback([{ isIntersecting: true, intersectionRatio: ratio }])
      }
    }
  return {
    doc,
    view,
    media,
    plot,
    get observer() {
      return observers.at(-1)
    },
  }
}

test('the chart waits until visible and draws only once', () => {
  const f = fixture()
  const cleanup = initChartReveal(f.plot)
  assert.equal(f.plot.dataset.chartReveal, 'pending')
  f.observer.enter(0.05)
  assert.equal(f.plot.dataset.chartReveal, 'pending')
  f.observer.enter()
  assert.equal(f.plot.dataset.chartReveal, 'running')
  assert.equal(f.observer.target, undefined)
  f.plot.emit('animationend', { animationName: 'download-chart-reveal' })
  assert.equal(f.plot.dataset.chartReveal, 'done')
  f.observer.enter()
  assert.equal(f.plot.dataset.chartReveal, 'done')
  cleanup()
  assert.equal(f.plot.dataset.chartReveal, undefined)
  assert.equal(f.doc.size + f.plot.size + f.media.size, 0)
})

test('reduced motion and unsupported observation leave the chart fully visible', () => {
  for (const options of [{ reduced: true }, { unsupported: true }]) {
    const f = fixture(options)
    initChartReveal(f.plot)()
    assert.equal(f.plot.dataset.chartReveal, undefined)
    assert.equal(f.plot.size + f.doc.size + f.media.size, 0)
  }
})

test('interacting or changing reduced-motion finishes immediately, even before scrolling', () => {
  for (const event of ['pointermove', 'focusin', 'preference', 'visibility']) {
    const f = fixture()
    const cleanup = initChartReveal(f.plot)
    if (event === 'visibility') {
      f.observer.enter()
      f.doc.hidden = true
      f.doc.emit('visibilitychange')
    } else if (event === 'preference') {
      f.media.matches = true
      f.media.emit('change')
    } else {
      f.plot.emit(event)
    }
    assert.equal(f.plot.dataset.chartReveal, 'done')
    f.observer.enter()
    assert.equal(f.plot.dataset.chartReveal, 'done')
    cleanup()
  }
})
