# Tab Namer artwork

The raised tab, white T and lime cursor in [icon.svg](icon.svg) share a 16-unit grid. The two tabs on the [banner](banner.html) and [registry cover](promo.html) show synthetic names for two different targets. They illustrate the workflow without depicting a control or a screenshot.

## Render

From the repository root, point `CHROME` at a local Chrome Headless Shell executable. Run `node docs/media-src/render.mjs` to render all three images at 2×. Pass a name such as `promo` to rebuild one. The reference render uses Chrome Headless Shell 160.0.8195.19 with Arial on Windows. Other browser builds and fallback fonts can change text metrics. No web fonts or external images are loaded.

| Output | Size | Check |
| --- | --- | --- |
| [Icon](../images/icon.png) | 512 × 512 | Transparent corners. Open [the size proof](proof.html) at 100% zoom on light and dark backgrounds. |
| [Banner](../images/banner.png) | 2000 × 640 | Check both READMEs at desktop and mobile widths. |
| [Cover](../images/promo.png) | 1600 × 900 | First image in `media`. Check both example titles at thumbnail size. |

## Before publishing

The [publishing guide](https://paseo.sh/docs/plugins/publishing#icons-and-screenshots) and [review policy](https://github.com/getpaseo/plugins/blob/main/REVIEW.md#images-and-media) require a current interface image for visual plugins. The cover alone is insufficient.

1. Capture the actual popover and settings on an isolated host with sample data after the UI is integrated. Verify the labels, action order, defaults and temporary Agent warning. The older HTML mockups and their renders are for reference only.
2. Put verified English captures after the cover in `media`. For localized galleries use `translations.<locale>.media`, including the cover first if desired. Include every referenced local file in the npm `files` list. Update the README links and alt text for each language.
3. Run `npm run pack:npm`. Check exact path casing in the tarball and review the English and translated overviews. The registry takes the npm description from `package.json`. Keep it aligned with the manifest.

See the [registry metadata rules](https://github.com/getpaseo/plugins#plugin-metadata) and [Paseo 0.16.0 manifest reader](https://github.com/getpaseo/paseo/blob/v0.16.0/packages/server/src/server/plugins/manifest.ts). Keep SVG in the source directory. The listing uses a package-relative PNG icon and supported raster images or videos for media.
