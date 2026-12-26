<p align="center">
  <a href="https://pennlam.com">
    <img src="./docs/tech-stack.webp" width="480" alt="pennlam.com · Twelve CD spines featuring the site's tech stack" />
  </a>
</p>

**English** | [简体中文](./README_ZH.md)

Penn Lam’s personal site for essays, short notes, bookmarks and visual work. It started as a fork of
[onur.dev](https://github.com/onurschu/onur.dev) and runs on Vercel with Next.js 16 App Router, React 19, Tailwind CSS 4
and BoardUI.

[Writing feed](https://pennlam.com/writing.xml) · [Bookmarks feed](https://pennlam.com/bookmarks.xml) ·
[Markdown index](https://pennlam.com/llms.txt)

## Run locally

Use Node.js 24 or later and Bun 1.3.8, as specified in [package.json](./package.json). From the repository root, install
dependencies with `bun install`.

Local development requires access to the `dev` environment of `penn-blog` in Infisical EU. On `ovh-dev`, follow
[AGENTS.md](./AGENTS.md) to configure `.env.local` with commands that read the machine identity. Keep plaintext
credentials out of the file and leave it untracked.

Check the configuration with secrets masked, then start Next.js:

```sh
bunx varlock load --agent
bun dev
```

Open the URL that Portless prints for `pennlam`. If configuration validation fails, check the machine identity and the
required variables in [`.env.schema`](./.env.schema) first.

## Where to update content

| Route                  | Content source                                                                                                                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/writing`, `/journey` | Edit posts and logbook entries in [Contentful](./docs/CONTENTFUL_GUIDE.md).                                                                                                                                      |
| `/musings`             | Publish [GitHub Issues](./docs/MUSINGS_README.md). The page reads `public/issues.json` from `Penn-Lam/git-thoughts`.                                                                                             |
| `/bookmarks`           | Select Raindrop.io collections with `COLLECTION_IDS` in [constants.js](./src/lib/constants.js). [Local shelves](./src/lib/local-shelves.js) also appear on the site, but only Raindrop items appear in the feed. |
| `/visual`              | Upload images and videos to the `visual` folder in [Cloudinary](./docs/VISUAL_EXPLORER_README.md).                                                                                                               |
| `/workspace`           | Edit the equipment list in [hardware.json](./src/data/workspace/hardware.json).                                                                                                                                  |
| `/friends`             | Edit the link directory in [friends.json](./src/data/friends.json).                                                                                                                                              |

If a new musing is missing, check whether the issue appears in `public/issues.json` first. The
[publishing API](./src/app/api/musings/route.js) uses `GITHUB_REPO`, while the [page](./src/app/musings/page.js) has a
fixed source URL. Changing the publishing destination alone won’t change what the page reads. Next.js revalidates the
JSON on request after 24 hours.

## Checks and production preview

| Command            | Purpose                                    |
| ------------------ | ------------------------------------------ |
| `bun test src/lib` | Run the library tests.                     |
| `bun run lint`     | Run ESLint and Oxlint.                     |
| `bun run build`    | Create a production build.                 |
| `bun run start`    | Serve the latest production build locally. |

## Deploy to Vercel

Declare new variables in [`.env.schema`](./.env.schema) and set their values in both `dev` and `prod` in Infisical.
Secret Sync copies `prod` to Vercel. After the sync finishes, redeploy to pick up the changes. Do not edit variables in
the Vercel dashboard.

See [LICENSE.txt](./LICENSE.txt) for the original site author’s reuse guidelines.
