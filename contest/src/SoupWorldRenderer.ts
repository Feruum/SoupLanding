import { PIXEL_ICONS } from '../../src/soup/PixelIcon'
import { OYU_GLYPH } from '../../src/soup/glyphs'
import {
  SIZE,
  HEIGHT,
  BLOCK,
  getBlock,
  hash,
  lookDirection,
  cameraEye,
} from './footer-sandbox'
import type { World, Player, Vec3, RayHit } from './footer-sandbox'

export const BLOCK_INFO = [
  { name: 'Air', color: '#000000' },
  { name: 'Steppe grass', color: '#9ca75b' },
  { name: 'Steppe soil', color: '#8f6d49' },
  { name: 'Mountain slate', color: '#838c91' },
  { name: 'CLI', color: '#d77748', icon: 'terminal' },
  { name: 'Stream', color: '#4baaa5', icon: 'layers' },
  { name: 'Wall', color: '#c7a565', icon: 'shield' },
  { name: 'Zero', color: '#9881ce', icon: 'monitor' },
  { name: 'Steppe wood', color: '#846345' },
  { name: 'Leaves', color: '#527746' },
  { name: 'Foundation', color: '#39373d' },
  { name: 'Yurt felt', color: '#ded6bf' },
  { name: 'Qoshqar muiz', color: '#3b99ab' },
  { name: 'Mountain snow', color: '#dae8ec' },
] as const
const TILE = 16
const textures = [...BLOCK_INFO, { name: 'Steppe edge', color: '#8f6d49' }]
const grassSide = BLOCK_INFO.length
const faces: { normal: Vec3; corners: Vec3[]; shade: number }[] = [
  {
    normal: [1, 0, 0],
    corners: [
      [1, 0, 0],
      [1, 0, 1],
      [1, 1, 1],
      [1, 1, 0],
    ],
    shade: 0.78,
  },
  {
    normal: [-1, 0, 0],
    corners: [
      [0, 0, 1],
      [0, 0, 0],
      [0, 1, 0],
      [0, 1, 1],
    ],
    shade: 0.71,
  },
  {
    normal: [0, 1, 0],
    corners: [
      [0, 1, 0],
      [1, 1, 0],
      [1, 1, 1],
      [0, 1, 1],
    ],
    shade: 1.05,
  },
  {
    normal: [0, -1, 0],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 0, 0],
      [0, 0, 0],
    ],
    shade: 0.54,
  },
  {
    normal: [0, 0, 1],
    corners: [
      [1, 0, 1],
      [0, 0, 1],
      [0, 1, 1],
      [1, 1, 1],
    ],
    shade: 0.9,
  },
  {
    normal: [0, 0, -1],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
    shade: 0.82,
  },
]
const uv = [
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ],
  order = [0, 1, 2, 0, 2, 3]
export function worldMesh(world: World) {
  const vertices: number[] = []
  for (let y = 0; y < HEIGHT; y++)
    for (let z = 0; z < SIZE; z++)
      for (let x = 0; x < SIZE; x++) {
        const block = getBlock(world, x, y, z)
        if (!block) continue
        for (const face of faces) {
          const [dx, dy, dz] = face.normal
          if (getBlock(world, x + dx, y + dy, z + dz)) continue
          for (const i of order) {
            const [a, b, c] = face.corners[i]
            vertices.push(
              x + a,
              y + b,
              z + c,
              uv[i][0],
              uv[i][1],
              block === BLOCK.terrain && dy === 0 ? grassSide : block,
              face.shade,
            )
          }
        }
      }
  return new Float32Array(vertices)
}
function atlas() {
  const canvas = document.createElement('canvas')
  canvas.width = textures.length * TILE
  canvas.height = TILE
  const ctx = canvas.getContext('2d')!
  textures.forEach((block, id) => {
    const ink = block.color.slice(1)
    const rgb = [0, 2, 4].map((i) => parseInt(ink.slice(i, i + 2), 16))
    for (let y = 0; y < TILE; y++)
      for (let x = 0; x < TILE; x++) {
        const noise =
          hash(x, id, y) *
            (id === BLOCK.terrain || id === grassSide ? 45 : 32) -
          16
        const edge =
          x === 0 || y === 0 || x === 15 || y === 15
            ? id >= 4 && id <= 7
              ? -13
              : -6
            : 0
        ctx.fillStyle = `rgb(${rgb.map((v) => Math.min(255, Math.max(0, Math.floor(v + noise + edge)))).join(',')})`
        if (id === grassSide && y < 3 + Math.floor(hash(x, 1, 0) * 2))
          ctx.fillStyle = `rgb(${Math.floor(155 + noise)},${Math.floor(169 + noise)},${Math.floor(88 + noise)})`
        ctx.fillRect(id * TILE + x, y, 1, 1)
      }
    if ('icon' in block) {
      ctx.save()
      ctx.translate(id * TILE + 2, 2)
      ctx.scale(0.75, 0.75)
      ctx.fillStyle = 'rgba(24,25,30,.7)'
      ctx.fill(new Path2D(PIXEL_ICONS[block.icon]))
      ctx.restore()
    }
    if (id === BLOCK.ornament) {
      ctx.fillStyle = '#f3cf76'
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 16; x++)
          if (
            OYU_GLYPH.rows[Math.floor((y * OYU_GLYPH.height) / 8)][
              Math.floor((x * OYU_GLYPH.width) / 16)
            ] === '1'
          )
            ctx.fillRect(id * TILE + x, 4 + y, 1, 1)
      ctx.fillRect(id * TILE, 1, 16, 1)
      ctx.fillRect(id * TILE, 14, 16, 1)
    }
    if (id === BLOCK.canopy) {
      ctx.fillStyle = 'rgba(197,227,210,.2)'
      for (let i = 0; i < 5; i++)
        ctx.fillRect(id * TILE + 2 + i * 3, (i * 5) % 13, 2, 2)
    }
  })
  return canvas
}
const cameraShader = `
  uniform vec3 uEye;
  uniform vec3 uRight;
  uniform vec3 uUp;
  uniform vec3 uForward;
  uniform float uAspect;
  vec4 project(vec3 pos){
    vec3 d=pos-uEye;
    float z=dot(d,uForward);
    float near=0.065;
    float far=96.0;
    return vec4(dot(d,uRight)*1.62/uAspect,dot(d,uUp)*1.62,z*(far+near)/(far-near)-2.0*far*near/(far-near),z);
  }
`
const vertex = `attribute vec3 aPosition;attribute vec2 aUV;attribute float aTile;attribute float aShade;${cameraShader} varying vec2 vUV;varying float vShade;varying float vDepth;void main(){gl_Position=project(aPosition);vUV=vec2((aTile*16.0+0.5+aUV.x*15.0)/${textures.length * 16}.0,(0.5+aUV.y*15.0)/16.0);vShade=aShade;vDepth=distance(aPosition,uEye);}`
const fragment = `precision mediump float;uniform sampler2D uAtlas;varying vec2 vUV;varying float vShade;varying float vDepth;void main(){vec3 ink=texture2D(uAtlas,vUV).rgb*vShade;gl_FragColor=vec4(mix(ink,vec3(.66,.77,.80),smoothstep(36.0,90.0,vDepth)),1.0);}`
const lineVertex = `attribute vec3 aPosition;${cameraShader}void main(){gl_Position=project(aPosition);}`
const lineFragment = `precision mediump float;void main(){gl_FragColor=vec4(1.0,.94,.78,1.0);}`
function program(gl: WebGLRenderingContext, vs: string, fs: string) {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(shader)
      gl.deleteShader(shader)
      throw new Error(error || 'Shader compilation failed')
    }
    return shader
  }
  const v = compile(gl.VERTEX_SHADER, vs),
    f = compile(gl.FRAGMENT_SHADER, fs),
    p = gl.createProgram()!
  gl.attachShader(p, v)
  gl.attachShader(p, f)
  gl.linkProgram(p)
  gl.deleteShader(v)
  gl.deleteShader(f)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(p) || 'Shader link failed')
  return p
}
function outline([x, y, z]: Vec3) {
  const q = 0.007
  const corners: Vec3[] = [
    [x - q, y - q, z - q],
    [x + 1 + q, y - q, z - q],
    [x + 1 + q, y + 1 + q, z - q],
    [x - q, y + 1 + q, z - q],
    [x - q, y - q, z + 1 + q],
    [x + 1 + q, y - q, z + 1 + q],
    [x + 1 + q, y + 1 + q, z + 1 + q],
    [x - q, y + 1 + q, z + 1 + q],
  ]
  return new Float32Array(
    [
      0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7,
    ].flatMap((i) => corners[i]),
  )
}
export type WorldRenderer = {
  update: (world: World) => void
  draw: (player: Player, hit: RayHit | null) => void
  dispose: () => void
}
export function createWorldRenderer(
  canvas: HTMLCanvasElement,
  world: World,
): WorldRenderer {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  })
  if (!gl) throw new Error('WebGL is unavailable')
  const meshProgram = program(gl, vertex, fragment),
    lineProgram = program(gl, lineVertex, lineFragment),
    buffer = gl.createBuffer(),
    lineBuffer = gl.createBuffer(),
    texture = gl.createTexture()
  let count = 0
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.enable(gl.DEPTH_TEST)
  gl.disable(gl.CULL_FACE)
  gl.clearColor(0, 0, 0, 0)
  const attribs = ['aPosition', 'aUV', 'aTile', 'aShade'].map((name) =>
    gl.getAttribLocation(meshProgram, name),
  )
  const lineAttrib = gl.getAttribLocation(lineProgram, 'aPosition')
  const cameraUniforms = (p: WebGLProgram) =>
    ['uEye', 'uRight', 'uUp', 'uForward', 'uAspect'].map((name) =>
      gl.getUniformLocation(p, name),
    )
  const meshCamera = cameraUniforms(meshProgram),
    lineCamera = cameraUniforms(lineProgram)
  const atlasUniform = gl.getUniformLocation(meshProgram, 'uAtlas')
  const update = (next: World) => {
    const data = worldMesh(next)
    count = data.length / 7
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  }
  update(world)
  const setCamera = (
    uniforms: (WebGLUniformLocation | null)[],
    player: Player,
  ) => {
    const eye = cameraEye(player),
      forward = lookDirection(player.yaw, player.pitch),
      right = [Math.cos(player.yaw), 0, Math.sin(player.yaw)],
      up = [
        -Math.sin(player.yaw) * Math.sin(player.pitch),
        Math.cos(player.pitch),
        Math.cos(player.yaw) * Math.sin(player.pitch),
      ]
    gl.uniform3fv(uniforms[0], eye)
    gl.uniform3fv(uniforms[1], right)
    gl.uniform3fv(uniforms[2], up)
    gl.uniform3fv(uniforms[3], forward)
    gl.uniform1f(uniforms[4], canvas.width / canvas.height)
  }
  const draw = (player: Player, hit: RayHit | null) => {
    const rect = canvas.getBoundingClientRect(),
      dpr = Math.min(window.devicePixelRatio || 1, 1.5),
      w = Math.max(1, Math.round(rect.width * dpr)),
      h = Math.max(1, Math.round(rect.height * dpr))
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w
      canvas.height = h
    }
    gl.viewport(0, 0, w, h)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(meshProgram)
    setCamera(meshCamera, player)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform1i(atlasUniform, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    attribs.forEach((loc, i) => {
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(
        loc,
        [3, 2, 1, 1][i],
        gl.FLOAT,
        false,
        28,
        [0, 12, 20, 24][i],
      )
    })
    gl.drawArrays(gl.TRIANGLES, 0, count)
    attribs.forEach((loc) => gl.disableVertexAttribArray(loc))
    if (hit) {
      gl.useProgram(lineProgram)
      setCamera(lineCamera, player)
      gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, outline(hit.block), gl.DYNAMIC_DRAW)
      gl.enableVertexAttribArray(lineAttrib)
      gl.vertexAttribPointer(lineAttrib, 3, gl.FLOAT, false, 0, 0)
      gl.drawArrays(gl.LINES, 0, 24)
      gl.disableVertexAttribArray(lineAttrib)
    }
  }
  const dispose = () => {
    gl.deleteBuffer(buffer)
    gl.deleteBuffer(lineBuffer)
    gl.deleteTexture(texture)
    gl.deleteProgram(meshProgram)
    gl.deleteProgram(lineProgram)
  }
  return { update, draw, dispose }
}
