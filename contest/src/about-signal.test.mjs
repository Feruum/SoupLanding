import { test } from 'node:test'
import assert from 'node:assert/strict'
import { missionTraces, tracePath, traceAsciiField } from './about-signal.ts'

test('the desktop and mobile mission traces are continuous, bounded paths', () => {
  for (const trace of Object.values(missionTraces)) {
    assert.equal(trace.points[0][1], 0)
    assert.equal(trace.points.at(-1)[1], trace.height)
    assert.ok(
      trace.points.every(
        ([x, y]) => x >= 0 && x <= trace.width && y >= 0 && y <= trace.height,
      ),
    )
    assert.ok(
      trace.points
        .slice(1)
        .every(
          (point, i) =>
            point[0] !== trace.points[i][0] || point[1] !== trace.points[i][1],
        ),
    )
    assert.match(tracePath(trace), /^M[\d. ]+ L/)
    assert.equal(
      (tracePath(trace).match(/ L/g) ?? []).length,
      trace.points.length - 1,
    )
  }
})

test('the ASCII artwork is deterministic and bounded for both layouts', () => {
  for (const trace of Object.values(missionTraces)) {
    const field = traceAsciiField(trace)
    assert.ok(field.length > 500)
    assert.ok(field.length < 60000)
    assert.equal(field, traceAsciiField(trace))
    assert.match(field, /M\d/)
  }
})
