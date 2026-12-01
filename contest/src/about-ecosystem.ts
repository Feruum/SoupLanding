export type ModuleKind = 'terminal' | 'layers' | 'shield' | 'workspace'
type Material = 'base' | 'dark' | 'metal' | 'deep' | 'accent' | 'light'
export type Voxel = {
  x: number
  y: number
  z: number
  w: number
  d: number
  h: number
  material: Material
}
export const moduleLayouts = {
  terminal: { x: -46, y: 0, label: 'Train', offsetX: -48, offsetY: -26 },
  layers: { x: 0, y: -46, label: 'Stream', offsetX: 48, offsetY: -26 },
  shield: { x: 0, y: 46, label: 'Protect', offsetX: -48, offsetY: 34 },
  workspace: { x: 46, y: 0, label: 'Run locally', offsetX: 48, offsetY: 34 },
} as const

export const isoPoint = (x: number, y: number, z = 0): [number, number] => [
  430 + (x - y) * 2.55,
  272 + (x + y) * 1.18 - z * 2.45,
]
const points = (coords: [number, number, number][]) =>
  coords
    .map((p) =>
      isoPoint(...p)
        .map((n) => Math.round(n * 10) / 10)
        .join(','),
    )
    .join(' ')

export function voxelFaces(box: Voxel) {
  const { x, y, z, w, d, h } = box
  const top = z + h
  return [
    {
      shade: 'left',
      points: points([
        [x, y + d, z],
        [x + w, y + d, z],
        [x + w, y + d, top],
        [x, y + d, top],
      ]),
    },
    {
      shade: 'right',
      points: points([
        [x + w, y, z],
        [x + w, y + d, z],
        [x + w, y + d, top],
        [x + w, y, top],
      ]),
    },
    {
      shade: 'top',
      points: points([
        [x, y, top],
        [x + w, y, top],
        [x + w, y + d, top],
        [x, y + d, top],
      ]),
    },
  ] as const
}
const box = (
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  material: Material,
): Voxel => ({ x, y, z, w, d, h, material })
const base = (x: number, y: number): Voxel[] => [
  box(x - 17, y - 17, 4, 34, 34, 3, 'metal'),
  box(x - 15, y - 15, 7, 30, 30, 1.5, 'deep'),
]

export function buildModule(kind: ModuleKind): Voxel[] {
  const { x, y } = moduleLayouts[kind]
  const shapes = base(x, y)
  const add = (
    dx: number,
    dy: number,
    z: number,
    w: number,
    d: number,
    h: number,
    material: Material,
  ) => shapes.push(box(x + dx, y + dy, z, w, d, h, material))
  if (kind === 'terminal') {
    // A local training adapter, with an orange cartridge and terminal pixels.
    add(-13, -12, 8.5, 26, 24, 6, 'dark')
    add(-12, -10, 14.5, 24, 20, 13, 'metal')
    add(-11, -9, 27.5, 22, 18, 2, 'accent')
    add(-8, -6, 29.5, 16, 12, 1, 'dark')
    const terminal = ['100000', '010000', '001000', '010000', '100111']
    terminal.forEach((row, py) =>
      [...row].forEach((cell, px) => {
        if (cell === '1')
          add(-6 + px * 2, -5 + py * 2, 30.5, 1.9, 1.9, 0.6, 'light')
      }),
    )
    for (let i = 0; i < 5; i++) add(-10 + i * 4.2, 12, 8.5, 2, 4, 2, 'accent')
  } else if (kind === 'layers') {
    // Four separated memory slabs, with the currently illustrated layer bright.
    for (let i = 0; i < 4; i++) {
      const z = 9 + i * 8.5
      add(-13, -13, z, 26, 26, 3, i === 2 ? 'accent' : 'deep')
      for (let k = 0; k < 4; k++)
        add(-9 + k * 5, 8, z + 3, 3, 3, 0.8, i === 2 ? 'light' : 'accent')
    }
    add(-12, -12, 37.5, 24, 24, 1.5, 'metal')
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++)
        add(-8 + i * 6, -8 + j * 6, 39, 4, 4, 0.7, 'deep')
  } else if (kind === 'shield') {
    // Pixel shield mounted vertically in the front of a secure local module.
    add(-10, -9, 8.5, 20, 18, 4, 'dark')
    add(-4, -3, 12.5, 8, 6, 7, 'metal')
    const mask = [
      '1111111',
      '1111111',
      '1100011',
      '1101011',
      '1101011',
      '0110110',
      '0011100',
    ]
    mask.forEach((row, py) =>
      [...row].forEach((cell, px) => {
        if (cell === '1')
          add(
            -12 + px * 3.4,
            -3,
            38 - py * 3.4,
            3.4,
            5,
            3.4,
            px === 0 || px === 6 ? 'deep' : 'accent',
          )
      }),
    )
    add(-1, 2, 24.4, 3.4, 1, 3.4, 'light')
  } else {
    // Local workbench: monitor, pixel interface, and front keyboard.
    add(-12, -8, 8.5, 24, 16, 3, 'dark')
    add(-2, -5, 11.5, 4, 5, 8, 'metal')
    add(-15, -7, 19.5, 30, 5, 19, 'deep')
    add(-13, -2, 21, 26, 1, 16, 'accent')
    add(-11, -1, 23, 22, 1, 12, 'dark')
    add(-9, 0, 31, 5, 1, 2, 'light')
    add(-9, 0, 27, 13, 1, 1.5, 'accent')
    add(-9, 0, 24, 9, 1, 1.5, 'accent')
    add(-12, 5, 9, 24, 8, 2, 'metal')
    for (let i = 0; i < 7; i++) add(-10 + i * 3, 7, 11, 1.8, 2.7, 0.7, 'accent')
  }
  return shapes
}

export function buildCore(): Voxel[] {
  const shapes: Voxel[] = [
    box(-20, -20, 4, 40, 40, 3, 'metal'),
    box(-17, -17, 7, 34, 34, 4, 'deep'),
    box(-15, -15, 11, 30, 30, 10, 'dark'),
    box(-14, -14, 21, 28, 28, 2, 'accent'),
    box(-11, -11, 23, 22, 22, 1.5, 'deep'),
  ]
  for (let i = 0; i < 9; i++) {
    shapes.push(box(-18 + i * 4, 17, 5, 1.8, 6, 1.8, 'light'))
    shapes.push(box(17, -18 + i * 4, 5, 6, 1.8, 1.8, 'light'))
    shapes.push(box(-18 + i * 4, -23, 5, 1.8, 6, 1.8, 'metal'))
    shapes.push(box(-23, -18 + i * 4, 5, 6, 1.8, 1.8, 'metal'))
  }
  for (let i = 0; i < 7; i++)
    shapes.push(box(-9 + i * 2.5, 7 - i * 2.5, 24.5, 3.1, 3.1, 0.9, 'light'))
  return shapes
}
