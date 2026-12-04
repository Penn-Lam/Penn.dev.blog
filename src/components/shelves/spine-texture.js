/**
 * [INPUT]: 依赖 @paper-design/shaders 的 ShaderMount、paperTextureFragmentShader 及其取色、噪声贴图、空白图工具（Apache-2.0）
 * [OUTPUT]: 对外提供 createSpineTextures、SPINE_TEXTURE_SIZE
 * [POS]: components/shelves 书脊和唱片封套侧脊的纸张质感，两种纸各一组参数：book 是书的装帧纸，sleeve 是唱片封套的卡纸。
 *       用 Paper Shaders 的 Paper Texture 滤镜各渲染一张浅色和一张中灰的纸纹，存成图片地址交给样式表叠在书脊底色上。
 *        书有一百多本，浏览器同时只允许十来个 WebGL 画布，所以不给每条书脊各开一个滤镜：只开一个画布，渲染两次，截成图片后立刻销毁。
 *        浅色那张用正片叠底，白色和浅色书脊靠它显出纸纹；中灰那张用柔光，深色和彩色书脊靠它。两张叠在一起，各种底色都有纹理。
 *        只由 bookshelf-rows.js 动态加载，不进其他页面的包。浏览器不支持 WebGL 时抛错，调用方不处理纹理，书脊保持平色。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import {
  emptyPixel,
  getShaderColorFromString,
  getShaderNoiseTexture,
  paperTextureFragmentShader,
  ShaderFitOptions,
  ShaderMount
} from '@paper-design/shaders'

// 纹理图的边长，CSS 像素。比最高的书脊大，书脊各取其中一块，不会露出接缝
export const SPINE_TEXTURE_SIZE = 256

// 画布按 2 倍像素渲染，高分屏上纹理不糊
const PIXEL_RATIO = 2

// 书的装帧纸：细颗粒排成竖向的条纹，加一点纤维和斑点；不要折痕和褶皱，书脊是平的
const PAPER = {
  u_isImage: false,
  u_blending: 1,
  u_distortion: 0,
  u_clip: false,
  u_angle: 90,
  u_seed: 4,
  u_roughness: 0.5,
  u_roughnessSize: 0.3,
  u_roughnessRows: 0.8,
  u_fiber: 0.35,
  u_fiberSize: 0.3,
  u_drops: 0.15,
  u_folds: 0,
  u_foldSizeX: 1,
  u_foldSizeY: 1,
  u_foldOffsetX: 0,
  u_foldOffsetY: 0,
  u_wrinkles: 0,
  u_wrinkleSize: 0.65,
  u_crumples: 0,
  u_crumpleCount: 6,
  u_fit: ShaderFitOptions.cover,
  u_scale: 1,
  u_rotation: 0,
  u_offsetX: 0,
  u_offsetY: 0,
  u_originX: 0.5,
  u_originY: 0.5,
  u_worldWidth: 0,
  u_worldHeight: 0
}

// 唱片封套的覆膜卡纸：表面比装帧纸光滑，没有成行的颗粒和纤维；侧脊被反复抽放，留下横向的细折痕和一点压皱
const SLEEVE = {
  ...PAPER,
  u_angle: 0,
  u_seed: 11,
  u_roughness: 0.22,
  u_roughnessRows: 0,
  u_fiber: 0.08,
  u_drops: 0.08,
  u_wrinkles: 0.4,
  u_wrinkleSize: 0.3,
  u_crumples: 0.22,
  u_crumpleCount: 9
}

const PAPERS = { book: PAPER, sleeve: SLEEVE }

// 两张纸纹只有颜色不同：paper 是纸面，shadow 是颗粒的暗部
const TONES = {
  paper: { paper: '#ffffff', shadow: '#bdbdbd' },
  grain: { paper: '#909090', shadow: '#3c3c3c' }
}

const toneUniforms = ({ paper, shadow }) => ({
  u_colorBack: getShaderColorFromString(paper),
  u_colorPaper: getShaderColorFromString(paper),
  u_colorShadow: getShaderColorFromString(shadow)
})

function loadImage(image) {
  if (image.complete && image.naturalWidth > 0) return Promise.resolve(image)

  return new Promise((resolve, reject) => {
    image.addEventListener('load', () => resolve(image), { once: true })
    image.addEventListener('error', () => reject(new Error('Spine texture image failed to load')), { once: true })
  })
}

// 滤镜在下一帧才画到画布上，等两帧再截图
const nextFrames = (count) =>
  new Promise((resolve) => {
    const step = (left) => (left === 0 ? resolve() : requestAnimationFrame(() => step(left - 1)))

    step(count)
  })

const snapshot = (canvas) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('Empty spine texture'))))
  )

/**
 * @param {'book' | 'sleeve'} [kind] 哪一种纸，默认书的装帧纸
 * @returns {Promise<{ paper: string, grain: string, dispose: () => void }>} 两张纸纹的图片地址；dispose 释放它们
 */
export async function createSpineTextures(kind = 'book') {
  // 滤镜不带图片也要一张贴图占位，库自带一个 1 像素的空白图
  const blank = new Image()

  blank.src = emptyPixel

  const [noiseTexture, blankImage] = await Promise.all([loadImage(getShaderNoiseTexture()), loadImage(blank)])
  const stage = document.createElement('div')

  // 画布要在视口里才会渲染：固定在左上角，透明，不接指针
  stage.style.cssText = `position:fixed;top:0;left:0;width:${SPINE_TEXTURE_SIZE}px;height:${SPINE_TEXTURE_SIZE}px;opacity:0;pointer-events:none;z-index:-1`
  stage.setAttribute('aria-hidden', 'true')
  document.body.append(stage)

  const urls = []

  const mount = new ShaderMount(
    stage,
    paperTextureFragmentShader,
    { ...PAPERS[kind], ...toneUniforms(TONES.paper), u_image: blankImage, u_noiseTexture: noiseTexture },
    // 截图要读画布，画完不能清掉
    { preserveDrawingBuffer: true },
    0,
    0,
    PIXEL_RATIO
  )

  try {
    await nextFrames(2)
    urls.push(await snapshot(mount.canvasElement))
    mount.setUniforms(toneUniforms(TONES.grain))
    await nextFrames(2)
    urls.push(await snapshot(mount.canvasElement))
  } finally {
    mount.dispose()
    stage.remove()
  }

  const [paper, grain] = urls

  return { paper, grain, dispose: () => urls.forEach((url) => URL.revokeObjectURL(url)) }
}
