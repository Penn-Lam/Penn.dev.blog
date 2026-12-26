<p align="center">
  <a href="https://pennlam.com">
    <img src="./docs/tech-stack.webp" width="480" alt="pennlam.com · 十二张厚薄不同的 CD 展示博客技术栈" />
  </a>
</p>

[English](./README.md) | **简体中文**

这是 Penn Lam 的个人网站，用来发布文章、碎碎念、书签和视觉作品。项目基于
[onur.dev](https://github.com/onurschu/onur.dev) 改造，使用 Next.js 16 App Router、React 19、Tailwind CSS
4 和 BoardUI，部署在 Vercel 上。

[订阅文章](https://pennlam.com/writing.xml) · [订阅书签](https://pennlam.com/bookmarks.xml) ·
[Markdown 索引](https://pennlam.com/llms.txt)

## 本地开发

按 [package.json](./package.json) 的要求准备 Node.js 24 或更高版本和 Bun 1.3.8。在仓库根目录运行 `bun install`
安装依赖。

本地开发需要访问 Infisical 欧洲区 `penn-blog` 项目的 `dev` 环境。在 `ovh-dev` 上，按 [AGENTS.md](./AGENTS.md) 的说明配置
`.env.local`。文件里只放读取机器身份的命令，不写明文凭据，也不提交到 Git。

先检查脱敏后的配置，再启动 Next.js：

```sh
bunx varlock load --agent
bun dev
```

打开终端里 Portless 为 `pennlam` 输出的地址。如果配置校验失败，先检查机器身份和 [`.env.schema`](./.env.schema)
中的必填项。

## 在哪里更新内容

| 页面                   | 内容来源                                                                                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/writing`、`/journey` | 在 [Contentful](./docs/CONTENTFUL_GUIDE.md) 编辑文章和历程记录。                                                                                                            |
| `/musings`             | 通过 [GitHub Issues](./docs/MUSINGS_README.md) 发布碎碎念。页面读取 `Penn-Lam/git-thoughts` 仓库的 `public/issues.json`。                                                   |
| `/bookmarks`           | 在 [constants.js](./src/lib/constants.js) 中用 `COLLECTION_IDS` 选择 Raindrop.io 收藏夹。页面也展示[本地陈列](./src/lib/local-shelves.js)，书签订阅源只收录 Raindrop 条目。 |
| `/visual`              | 将图片和视频上传到 [Cloudinary](./docs/VISUAL_EXPLORER_README.md) 的 `visual` 文件夹。                                                                                      |
| `/workspace`           | 在 [hardware.json](./src/data/workspace/hardware.json) 更新设备清单。                                                                                                       |
| `/friends`             | 在 [friends.json](./src/data/friends.json) 维护友链。                                                                                                                       |

如果新发的碎碎念没有显示，先确认 `public/issues.json` 里是否有这条 Issue。[发布接口](./src/app/api/musings/route.js)
通过 `GITHUB_REPO` 选择目标仓库，[展示页面](./src/app/musings/page.js)
则从固定地址读取数据。只改发布仓库不会切换页面的数据源。JSON 缓存满 24 小时后，下一次请求会触发 Next.js 重新验证。

## 检查与生产预览

| 命令               | 用途                         |
| ------------------ | ---------------------------- |
| `bun test src/lib` | 运行 `src/lib` 下的测试。    |
| `bun run lint`     | 运行 ESLint 和 Oxlint。      |
| `bun run build`    | 构建生产版本。               |
| `bun run start`    | 在本地启动最近一次生产构建。 |

## 部署到 Vercel

新增变量时，先在 [`.env.schema`](./.env.schema) 声明，再到 Infisical 的 `dev` 和 `prod` 环境分别录入值。Secret Sync 会把
`prod` 同步到 Vercel。等同步完成后重新部署，配置才会生效。不要在 Vercel 后台直接修改变量。

如需复用网站代码，请先阅读原作者的[使用说明](./LICENSE.txt)。
