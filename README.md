# heyfar.is

Faris Habib's personal site. Play a record on the homepage, read the blog, or [box a robot](https://heyfar.is/blog/slop-bots).

## Run the site

Use Node.js 24, pnpm 12.21.0, and Go 1.24 or newer. Run these commands from the repo root:

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

Open [localhost:3000](http://localhost:3000). The site uses Next.js 16, React 19, TypeScript, and Tailwind CSS 4.

## Change the game

The game in the Slop Bots post is called **Scrap Circuit** in the code. It runs [Blood](games/scrap-circuit/blood/fight.blood) by default. We keep the [original Go version](games/scrap-circuit/go/fight.go) to check that both robots behave the same way after a change.

You only need Blood if you edit the fight rules. `pnpm run dev` and `pnpm run build` rebuild Go and use the Blood file already in the repo. The [Scrap Circuit guide](games/scrap-circuit/README.md) shows how to change the player's speed, rebuild Blood, and find the first frame where the two games disagree.

## Write a post

```sh
pnpm run new-post "A weekend project" weekend-project
```

Edit `src/content/posts/weekend-project.md`. Leave out `weekend-project` if you want the script to pick a filename from the title. The filename sets the URL, so keep it once you publish. The `date` at the top of the file sets the order on the blog.

Page layouts live in [src/app](src/app). [src/lib/blog](src/lib/blog) reads the Markdown files and checks their titles, dates, and categories.

## Change the record

See [the audio scripts](scripts/README.md#change-a-side-of-the-record) to replace either side. The turntable uses WebGL and Web Audio. It's based on [rauchg/vinyl](https://github.com/rauchg/vinyl) under the [MIT license](public/vinyl/LICENSE).

The [root layout](src/app/layout.tsx) keeps the player running as you browse. Use [TransitionLink](src/components/transition-link.tsx) for internal links. A full page reload stops the music.

## Check your changes

```sh
pnpm run lint
pnpm run typecheck
pnpm test
pnpm run build
```

The build writes the site to `out/`. Run `pnpm run start` to preview it with Wrangler. If you changed the game, also [compare the two versions](games/scrap-circuit/README.md#compare-the-two-versions).
