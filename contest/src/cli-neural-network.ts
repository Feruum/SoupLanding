type Phase = 'pending' | 'active' | 'complete'
type Chapter = 'install' | 'configure' | 'data' | 'train' | 'check' | 'adapter'

type Node = {
  id: string
  layer: number
  x: number
  y: number
}

type Signal = {
  nodes: readonly Node[]
  direction: 'forward' | 'backward'
  delay: number
}

type Stage = {
  mode: Chapter
  phases: readonly Phase[]
  routes: readonly Signal[]
}

const centerY = 165
export const neuralSignalCycle = 1900
const signalTravel = neuralSignalCycle * 0.7

export const neuralLayers = [4, 6, 8, 6, 4].map((count, layer) => ({
  x: 92 + layer * 103,
  nodes: Array.from({ length: count }, (_, index): Node => ({
    id: `${layer}-${index}`,
    layer,
    x: 92 + layer * 103,
    y: centerY + (index - (count - 1) / 2) * (layer === 2 ? 31 : 35),
  })),
}))

const handleRatio = 0.46

function neuralConnection(from: Node, to: Node) {
  const bend = (to.x - from.x) * handleRatio
  return `C${from.x + bend} ${from.y} ${to.x - bend} ${to.y} ${to.x} ${to.y}`
}

export function neuralPath(nodes: readonly Node[]) {
  return `M${nodes[0].x} ${nodes[0].y}${nodes
    .slice(1)
    .map((node, index) => neuralConnection(nodes[index], node))
    .join('')}`
}

function connectionLength(from: Node, to: Node) {
  let length = 0
  let previousX = from.x
  let previousY = from.y
  for (let sample = 1; sample <= 8; sample++) {
    const t = sample / 8
    const u = 1 - t
    const x =
      from.x +
      (to.x - from.x) *
        (3 * handleRatio * u * u * t +
          3 * (1 - handleRatio) * u * t * t +
          t ** 3)
    const y = from.y + (to.y - from.y) * t * t * (3 - 2 * t)
    length += Math.hypot(x - previousX, y - previousY)
    previousX = x
    previousY = y
  }
  return length
}

/** Match activation to distance along the same curves the packet travels. */
export function neuralArrivals({ nodes, delay }: Signal) {
  const distances = [0]
  for (let i = 1; i < nodes.length; i++) {
    distances.push(distances[i - 1] + connectionLength(nodes[i - 1], nodes[i]))
  }
  const total = distances[nodes.length - 1]
  return nodes.map((node, index) => ({
    node,
    time: Math.round(delay + (distances[index] / total) * signalTravel),
  }))
}

export const neuralEdges = neuralLayers
  .slice(0, -1)
  .flatMap(({ nodes }, layer) =>
    nodes.flatMap((from) =>
      neuralLayers[layer + 1].nodes.map((to) => ({
        from,
        to,
        path: neuralPath([from, to]),
      })),
    ),
  )

const inputs = neuralLayers[0].nodes.map((node): Node => ({
  id: `input-${node.id}`,
  layer: -1,
  x: 35,
  y: node.y,
}))

export const neuralAdapter: Node = { id: 'adapter', layer: 5, x: 560, y: 165 }

const chain = (...indices: number[]) =>
  indices.map((index, layer) => neuralLayers[layer].nodes[index])

function forward(nodes: readonly Node[], delay = 0): Signal {
  return { nodes, direction: 'forward', delay }
}

const stages: Record<Chapter, Omit<Stage, 'mode'>> = {
  install: {
    phases: ['active', 'pending', 'pending', 'pending', 'pending'],
    routes: [1, 2].map((index) =>
      forward([inputs[index], neuralLayers[0].nodes[index]], index * 150),
    ),
  },
  configure: {
    phases: ['complete', 'active', 'pending', 'pending', 'pending'],
    routes: [forward(chain(1, 1)), forward(chain(2, 4), 220)],
  },
  data: {
    phases: ['active', 'active', 'complete', 'pending', 'pending'],
    routes: [
      forward([inputs[0], ...chain(0, 1, 2)]),
      forward([inputs[2], ...chain(2, 3, 4)], 190),
      forward([inputs[3], ...chain(3, 4, 6)], 390),
    ],
  },
  train: {
    phases: ['complete', 'active', 'active', 'active', 'complete'],
    routes: [
      forward(chain(0, 1, 4, 3, 2)),
      forward(chain(3, 4, 2, 1, 0), 170),
      {
        nodes: chain(2, 3, 5, 4, 3).reverse(),
        direction: 'backward',
        delay: 1350,
      },
    ],
  },
  check: {
    phases: ['complete', 'complete', 'complete', 'complete', 'active'],
    routes: [forward(chain(1, 2, 3, 2, 1)), forward(chain(3, 4, 5, 4, 2), 250)],
  },
  adapter: {
    phases: ['complete', 'complete', 'complete', 'complete', 'active'],
    routes: [
      forward([...chain(1, 1, 2, 2, 1), neuralAdapter]),
      forward([...chain(2, 4, 5, 3, 2), neuralAdapter], 230),
    ],
  },
}

export function neuralStage(id: string): Stage {
  const mode = Object.hasOwn(stages, id) ? (id as Chapter) : 'install'
  return { mode, ...stages[mode] }
}
