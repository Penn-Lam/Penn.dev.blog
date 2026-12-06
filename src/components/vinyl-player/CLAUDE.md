# vinyl-player/
> L2 | 父级: /CLAUDE.md

全站播放器、/bookmarks/music 顶部的唱机、其他页面右下角的迷你播放器，以及全站共用的黑胶唱片外观。侧栏不再有播放器。

声音只有一个出处：`music-player.js` 的 `MusicPlayerProvider`，挂在 `app/layout.js`。唱机和迷你播放器都是它的界面。换页面时根布局不卸载，所以声音不停。

## 成员清单
music-player.js: 客户端组件，`MusicPlayerProvider` 与 `useMusicPlayer`。持有唯一的 `<meting-js>`、音源、音量和“这位访客播不了哪些曲目”；按需加载 APlayer 与 MetingJS；订阅场景切换，访客切到 dusk 时开始播放歌单（彩蛋）。
mini-player.js: 客户端组件，视口右下角的迷你播放器。播放器已加载且访客不在 /bookmarks/music 时出现；平时只是一个半透明的圆形播放/暂停键；悬停或键盘聚焦时展开歌名，点歌名回唱机页面。
turntable.js: 客户端组件，唱机本体，全站播放器的界面，自己不出声。方形浅灰机身、居中的唱片（点它播放/暂停）、右上角白色唱臂、左下角音量旋钮；机身旁边是曲名和上一首/播放/下一首/退出四个键。
turntable-context.js: 客户端组件，`TurntableProvider` 与 `useTurntable`。唱机和黑胶柜上的唱片靠它共享“转盘上是哪张、转盘在哪、有没有唱片被拿着、哪些唱片这位访客播不了”。它只活在 /bookmarks/music 页面上；播不了的记录取自全站播放器。
turntable.module.css: 唱机样式。材质不在这里画，只负责摆放、会变的部件（刻度、铭牌）和动效；部件按机身边长的百分比定位，数值量自原图。上下外边距为 0，留空由摆放唱机的一方决定。
use-meting.js: MetingJS 桥接 hook，隐藏 `<meting-js>` Web Component，暴露播放控制和音量，并把“这一首取不到音频”报给调用方。只有 music-player.js 调用它。换音源靠 `sourceKey` 重建实例。
vinyl-record.js: 纯展示组件，全站唯一的唱片画法（盘面、纹路、反光、片芯、中心孔）。黑胶柜封套里的黑胶（`shelves/record-disc.js`）和唱机转盘上的唱片（`turntable.js`）都用它。
vinyl-record.module.css: 唱片样式，尺寸全部按直径的百分比写；直径由调用方的 `--vinyl-size` 决定，默认 140px。这里没有动画，转动由调用方在外层加。

## 音源
唱机始终放站点的网易云歌单，id 是 `lib/constants.js` 的 `NETEASE_PLAYLIST_ID`（环境变量 `NEXT_PUBLIC_NETEASE_PLAYLIST_ID`）。
架上的唱片是这份歌单里的歌，每张带 `audio: { playlistIndex }`，记着自己是歌单的第几首。拖上唱机时不换音源，只让播放器跳到那一首；歌单播到别的歌时，唱机在架上找到对应那张换到转盘上。
架上的顺序和播放器歌单的顺序必须一致：两边都出自 `lib/netease.js` 的同一次请求。播放器经本站的 `/api/playlist` 取歌单（`<meting-js>` 的 `api` 属性），不直接请求 Meting 公共接口。
音频地址是网易云外链（`music.163.com/song/media/outer/url?id=…`），由访客的浏览器自己取。Meting 公共接口给的地址由它的海外服务器匿名代取，只在中国大陆有版权的歌全部 404，所以不用。
能不能播取决于访客：大陆访客能播无限制和大陆版权的歌，海外访客只能播无限制的歌；会员专享和已下架的歌谁都播不了。服务端判断不了，只能播了才知道。
取不到音频时，APlayer 在 2 秒后自己跳到下一首（不要再手动跳，会连跳两首）；播放器按歌单位置记进 `unplayableKeys`，`turntable-context.js` 换算成 `unplayableIds`，那张唱片变灰、不能再拿起。这份记录只在本次访问里有效。
外链先 302 到一个 `http://` 的 CDN 地址。HTTPS 页面上靠浏览器把音频请求自动升级成 HTTPS，CDN 支持 HTTPS。
本地 `music.json` 里的条目（歌单取不到时的回退）可以带另一种 `audio`，原样作为 `<meting-js>` 的属性，例如 `{ "name", "artist", "url" }`；这种唱片会让唱机换音源。没有 `audio` 的唱片只陈列，不能拿起。

## 约定
机身（含投影和旋钮）与唱臂是从 Figma 社区文件 Vinyl player component (Community) 的设计稿里导出的原图，放在 `public/turntable/`。原稿上的作者标志和唱片封面没有用。
出处：Lotta Anidi，https://www.figma.com/community/file/1650279101562799100/vinyl-player-component ，许可 CC BY 4.0。许可要求署名并注明改动，所以 `/bookmarks/music` 唱片柜下方的 “Turntable design by Lotta Anidi, adapted, CC BY 4.0” 不能删（位于 `shelves/record-shelf.js`）。
导出方法见 `public/CLAUDE.md`。机身拼缝的强度是原稿的一半。
唱片只有一种画法：黑胶盘面，片芯印封面；没有封面或封面取不到时片芯是红色。架上和转盘上不许各画一套，否则唱片飞上转盘的瞬间会变样。
旋钮是真的音量：拖动、方向键都能调，刻度亮到当前音量为止。
APlayer 只有 `on` 没有 `off`：不要在清理函数里解绑事件，旧实例随 `<meting-js>` 卸载而销毁。
播放脚本在两种情况下加载：访客要听（按播放、放上唱片、把场景切到 dusk），或预热。
预热：舷窗预告下一个场景是 dusk 时（`scene-store.js` 的 `onUpcomingScene`），播放器先加载脚本、取歌单、缓冲第一首（`<meting-js preload="auto">`），不出声，迷你播放器不出现。访客切到 dusk 时直接播。预热期间这位访客播不了的歌会被 APlayer 自动跳过，停在第一首能播的歌上。
`isArmed` 表示访客要听，`isWarm` 表示预热；界面上“有没有播放器”只看 `isArmed`。
离开 /bookmarks/music 声音不停。只有唱机上的退出键会卸载 `<meting-js>`，迷你播放器随之消失。
回到 /bookmarks/music 时，转盘按播放器正在放的那一首把唱片摆上；这一步不能触发重播（`turntable.js` 里比较歌单位置）。
彩蛋只认访客在本页亲手切的那一次（`scene-store.js` 的 `onSceneSwitch`）：带着 dusk 进站不自动播放。已经在播时不打扰。浏览器拒绝自动播放时播放器停在暂停，迷你播放器照常出现，访客点一下即可。
场景 sunny 的环境音（`components/sunny-mode.js`）和播放器互不知道对方，两者会同时响。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
