/**
 * [INPUT]: 无依赖。读 localStorage 的 STORAGE_KEY 和 LEGACY_SUNNY_KEY
 * [OUTPUT]: STORAGE_KEY、LEGACY_SUNNY_KEY、SceneBootScript
 * [POS]: scene/ 的首帧脚本，放在 app/layout.js 的 <head> 里。服务端组件，不带 'use client'。
 *        整页加载（刷新、直接打开、被迫整页跳转）时，React 要等水合完才知道访客选了哪个场景；
 *        在那之前页面按默认主题画，访客会看到一下白底。这段内联脚本在浏览器画第一帧之前把 <html data-scene> 写好。
 *        dusk 靠它换整页主题；sunny 和 dusk 都靠它选舷窗图。
 *        存储键只在这里定义一次，scene-store.js 从这里取，两边不会写岔。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export const STORAGE_KEY = 'home-scene'

// 旧版只有阳光模式一个布尔值。新键没写过时，沿用旧键的选择。
export const LEGACY_SUNNY_KEY = 'sunny-mode'

// Same rule as parseScene in scene-store.js. No attribute means the default scene, also when localStorage is unavailable
const BOOT_SCRIPT = `try{var l=localStorage,s=l.getItem('${STORAGE_KEY}')||(l.getItem('${LEGACY_SUNNY_KEY}')==='true'?'sunny':'');if(s==='sunny'||s==='dusk')document.documentElement.dataset.scene=s}catch(e){}`

export function SceneBootScript() {
  return <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
}
