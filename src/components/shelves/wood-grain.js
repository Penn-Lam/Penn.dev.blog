/**
 * [INPUT]: 依赖浏览器的 WebGL 与 2D 画布；无第三方库
 * [OUTPUT]: 对外提供 createWoodGrain（渲染一张木纹）、composeWoodTile（把木纹裁进层板所在的条带，拼成按层平铺的背景图）
 * [POS]: components/shelves 书架层板和黑胶柜木板的木纹。木板的颜色和明暗仍由样式表的渐变画；这里只出一张透明底的纹理叠在上面：
 *        深色的年轮条带、浅色的反光条带和顺纹的细丝，都只有很低的不透明度，所以不改木板原来的颜色。
 *        纹路的做法参考 kynd 在 The Book of Shaders 上的 Wood（https://thebookofshaders.com/edit.php?log=161127201157）：
 *        用分形噪声把正弦条带扭弯，再叠两层拉长的噪声当细丝。原作没有标许可证，这里只取思路，着色器是重写的，纹路改成顺着木板横向走。
 *        木纹只渲染一次，截下来后销毁 WebGL 画布；之后按每个架子的层高用 2D 画布拼图，不再用 WebGL。
 *        只由 bookshelf-rows.js 动态加载。浏览器不支持 WebGL 时抛错，调用方不处理，木板保持渐变的平色。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

// 木纹图的像素尺寸。宽度够铺满最宽的层板（按 2 倍屏算），高度够盖住黑胶柜的一整层
const GRAIN = { width: 1600, height: 512 }

// 平铺图里放几层：每层取木纹的不同位置，相邻的层板纹路不一样
const TILE_ROWS = 3

// 平铺图按 2 倍像素出，高分屏上纹理不糊
const PIXEL_RATIO = 2

const VERTEX_SHADER = `
attribute vec2 a_position;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`

const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 u_size;

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float valueNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  vec2 blend = local * local * (3.0 - 2.0 * local);

  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), blend.x),
    blend.y
  );
}

float fractalNoise(vec2 point) {
  float total = 0.0;
  float weight = 0.5;

  for (int octave = 0; octave < 5; octave++) {
    total += weight * valueNoise(point);
    point *= 2.0;
    weight *= 0.5;
  }

  return total;
}

void main() {
  // 以图高为 1：横向是顺纹方向，纵向是跨年轮方向
  vec2 uv = gl_FragCoord.xy / u_size.y;

  // 年轮：纵向的正弦条带，被沿横向缓慢变化的噪声扭弯
  float warp = fractalNoise(vec2(uv.x * 1.4, uv.y * 9.0));
  float rings = sin(uv.y * 46.0 + warp * 9.0);
  float dark = smoothstep(0.15, 1.0, rings);
  float light = smoothstep(0.35, 1.0, -rings);

  // 细丝：两层沿横向拉得很长的噪声相减，得到有深有浅的短线
  float fibre = valueNoise(uv * vec2(18.0, 260.0)) - valueNoise(uv * vec2(70.0, 900.0));

  float shade = dark * 0.17 + max(fibre, 0.0) * 0.14;
  float shine = light * 0.1 + max(-fibre, 0.0) * 0.1;

  // 深色用深棕、浅色用暖白，输出预乘过的透明色
  vec3 colour = vec3(0.29, 0.19, 0.09) * shade + vec3(1.0, 0.96, 0.88) * shine;

  gl_FragColor = vec4(colour, shade + shine);
}
`

function compile(gl, type, source) {
  const shader = gl.createShader(type)

  gl.shaderSource(shader, source)
  gl.compileShader(shader)

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
    throw new Error(`Wood grain shader: ${gl.getShaderInfoLog(shader)}`)

  return shader
}

/**
 * 渲染木纹。返回的画布是 2D 的，内容是透明底的木纹，可以反复取用；WebGL 画布在返回前已经释放。
 * @returns {HTMLCanvasElement}
 */
export function createWoodGrain() {
  const surface = document.createElement('canvas')

  surface.width = GRAIN.width
  surface.height = GRAIN.height

  const gl = surface.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true })

  if (!gl) throw new Error('WebGL unavailable')

  const program = gl.createProgram()

  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER))
  gl.linkProgram(program)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(`Wood grain program: ${gl.getProgramInfoLog(program)}`)

  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  // 一个盖住整个画布的大三角形
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)

  const position = gl.getAttribLocation(program, 'a_position')

  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
  gl.uniform2f(gl.getUniformLocation(program, 'u_size'), GRAIN.width, GRAIN.height)
  gl.viewport(0, 0, GRAIN.width, GRAIN.height)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.drawArrays(gl.TRIANGLES, 0, 3)

  // 拷到 2D 画布上再释放 WebGL：浏览器同时允许的 WebGL 画布数量有限，书脊纸纹也要用
  const grain = document.createElement('canvas')

  grain.width = GRAIN.width
  grain.height = GRAIN.height
  grain.getContext('2d').drawImage(surface, 0, 0)
  gl.getExtension('WEBGL_lose_context')?.loseContext()

  return grain
}

const toBlobUrl = (canvas) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('Empty wood tile'))))
  )

/**
 * 拼一张按层平铺的木纹图：高度是 TILE_ROWS 层，每层只有 band 这一条有木纹，其余透明。
 * @param {HTMLCanvasElement} grain createWoodGrain 的结果
 * @param {{ rowHeight: number, band: { top: number, bottom: number } }} layout 一层的高度和木板在一层里的上下沿，CSS 像素
 * @returns {Promise<{ url: string, rows: number }>} 图片地址，以及它含几层（样式表的 background-size 要用）
 */
export async function composeWoodTile(grain, { rowHeight, band }) {
  const tile = document.createElement('canvas')
  const bandHeight = Math.round((band.bottom - band.top) * PIXEL_RATIO)
  // 每层从木纹的不同高度取：能错开多少取决于木纹比条带高出多少
  const sourceHeight = Math.min(bandHeight, grain.height)
  const stride = Math.floor((grain.height - sourceHeight) / (TILE_ROWS - 1))

  tile.width = grain.width
  tile.height = Math.round(rowHeight * PIXEL_RATIO) * TILE_ROWS

  const context = tile.getContext('2d')

  for (let row = 0; row < TILE_ROWS; row++) {
    const top = Math.round((row * rowHeight + band.top) * PIXEL_RATIO)

    context.save()

    // 隔一层左右翻转，取样位置错不开时纹路也不重复
    if (row % 2 === 1) {
      context.translate(tile.width, 0)
      context.scale(-1, 1)
    }

    context.drawImage(grain, 0, row * stride, grain.width, sourceHeight, 0, top, tile.width, bandHeight)
    context.restore()
  }

  return { url: await toBlobUrl(tile), rows: TILE_ROWS }
}
