/**
 * [INPUT]: 无依赖。读 localStorage 的 STORAGE_KEY
 * [OUTPUT]: STORAGE_KEY、THEMED_SCENE、SceneBootScript
 * [POS]: scene/ 的首帧脚本，放在 app/layout.js 的 <head> 里。服务端组件，不带 'use client'。
 *        整页加载（刷新、直接打开、被迫整页跳转）时，React 要等水合完才知道访客选了哪个场景；
 *        在那之前页面按默认主题画，访客会看到一下白底。这段内联脚本在浏览器画第一帧之前把 <html data-scene> 写好。
 *        只管带整页主题的场景（THEMED_SCENE）。sunny 的光影层是淡入的，不存在闪一下的问题。
 *        存储键只在这里定义一次，scene-store.js 从这里取，两边不会写岔。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export const STORAGE_KEY = 'home-scene'

// 唯一一个靠 <html data-scene> 换整页主题的场景
export const THEMED_SCENE = 'dusk'

// 读不到 localStorage（隐私模式、被禁用）时什么都不做，页面按默认主题画
const BOOT_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})===${JSON.stringify(THEMED_SCENE)})document.documentElement.dataset.scene=${JSON.stringify(THEMED_SCENE)}}catch(e){}`

export function SceneBootScript() {
  return <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
}
