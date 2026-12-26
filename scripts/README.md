# Website scripts

Run these commands from the repo root with Node.js 24.

## Rebuild Scrap Circuit

| What changed? | Command |
| --- | --- |
| Blood fight rules, the version players see | `bash games/scrap-circuit/blood/build.sh` |
| Go fight rules, used for comparison | `bash scripts/build-scrap-circuit.sh` |
| Either version, after building both | `node games/scrap-circuit/compare.mjs` |

The website rebuilds Go when you run `pnpm run dev` or `pnpm run build`. If you edit Blood, rebuild it yourself and include `public/games/scrap-circuit/blood.wasm` with the source change. See the [game guide](../games/scrap-circuit/README.md) for setup and a practice edit.

## Write a post

```sh
pnpm run new-post "A weekend project" weekend-project
```

This creates `src/content/posts/weekend-project.md`. The script stops if the file already exists.

To preview an announcement without posting to X, use `DRY_RUN=1`:

```sh
DRY_RUN=1 node scripts/post-to-x.ts src/content/posts/slop-bots.md
```

The [GitHub workflow](../.github/workflows/post-to-x.yml) handles announcements. Add `announceOnX: false` to the top of a post alongside its title and date to skip the automatic announcement.

## Change a side of the record

Install `ffmpeg` first. Use audio you have permission to publish. Run only the command for the side you want to replace.

```sh
node scripts/vinyl-lathe.mjs "path/to/side-a.mp3"
node scripts/vinyl-lathe.mjs --side-b "path/to/side-b.mp3"
```

Side A goes in `public/vinyl/assets/`. Side B goes in `public/vinyl/assets/side-b/`. Update the title, artist, and cover in [records.js](../public/vinyl/src/records.js).

`pnpm run start` runs [package-vinyl.mjs](package-vinyl.mjs) before starting Wrangler. It splits large audio files in `out/` into pieces of at most 25 MiB. The originals in `public/` stay intact.

## Older Spotify scripts

The current turntable doesn't use these files. [fetch-tracks.ts](fetch-tracks.ts) saves playlist details to `src/lib/spotify/tracks.json`. [analyze-track.ts](analyze-track.ts) reads a local audio file and writes waveform data to `public/waveforms/`.
