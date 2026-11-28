# Third-party notices

Dependencies below are the ones this app installs directly. Each one is MIT or Apache-2.0, except `libheif-js`, which is LGPL-3.0 and is loaded only as separate files when the browser cannot decode a HEIC photo itself.

| Package | Version | License |
| --- | --- | --- |
| next | 16.4.6 | MIT |
| react | 19.3.0 | MIT |
| react-dom | 19.3.0 | MIT |
| typescript | 5.9.3 | Apache-2.0 |
| eslint | 9.39.5 | MIT |
| eslint-config-next | 16.4.6 | MIT |
| tailwindcss | 4.3.3 | MIT |
| @tailwindcss/turbopack | 4.3.3 | MIT |
| tsx | 4.23.15 | MIT |
| @types/node | 20.19.43 | MIT |
| @types/react | 19.3.3 | MIT |
| @types/react-dom | 19.3.0 | MIT |
| @mediapipe/tasks-vision | 1.2.3 | Apache-2.0 |
| @napi-rs/canvas | 1.2.1 | MIT |
| fake-indexeddb | 6.2.8 | Apache-2.0 |
| fflate | 0.8.3 | MIT |
| libheif-js | 1.19.8 | LGPL-3.0 |

Noto Sans Thai, Noto Serif Thai, Sarabun, Kanit, Prompt, and Mitr are loaded through `next/font` and are under the SIL Open Font License. The owner asked for these Thai fonts. `fflate` is MIT and builds the zip export on this machine. It does not upload the archive.

`@mediapipe/tasks-vision` is Apache-2.0, copyright Google LLC. Its WASM runtime is copied from that package into `public/mediapipe/` so the page can load it without a network. The Face Landmarker (`public/models/face_landmarker.task`, 3,758,596 bytes) and Selfie Segmenter (`public/models/selfie_segmenter.tflite`, 249,537 bytes) are Google's float16 revision 1 models, Apache-2.0, originally published at the URLs in `FACE_LANDMARKER_SOURCE` and `SELFIE_SEGMENTER_SOURCE` in `lib/models.ts`. The Hair Segmenter (`public/models/hair_segmenter.tflite`, 781,618 bytes) is Google's float32 HairSegmenter. Google's Image Segmenter documentation links its model card to https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Hair, which states `License: apache-2.0`. The file is the revision published at `HAIR_SEGMENTER_SOURCE` in `lib/models.ts`. `loadCheckedAsset` accepts a file only when its byte length matches those constants, and retries a mismatch once before failing. The full-range BlazeFace detector (`public/models/blaze_face_full_range.tflite`, 1,083,786 bytes) is Google's float16 revision 1 face detector, Apache-2.0, published at `FACE_DETECTOR_SOURCE` in `lib/models.ts`. Still photos run it on overlapping tiles so a face a few percent of the frame is still found, then the Face Landmarker runs on a crop of each box. `lib/detect.test.ts` reads the vendored files and asserts those exact lengths.

`libheif-js` 1.19.8 (https://github.com/catdad-experiments/libheif-js, LGPL-3.0) wraps libheif (https://github.com/strukturag/libheif, LGPL-3.0) and libde265 (https://github.com/strukturag/libde265, LGPL-3.0). The glue script and the wasm are copied to `public/heif/libheif.js` and `public/heif/libheif.wasm` (1,034,305 bytes) and are fetched only after `createImageBitmap` fails, so a browser that already decodes HEIC never loads them. They are not imported into the app bundle. A HEIC with several images uses the primary image. HEIF `irot`/`imir` boxes are left to libheif; an EXIF orientation with no transform box is applied in `lib/heic.ts`. Photos stay on this machine.

The multiclass selfie segmenter (`public/models/selfie_multiclass.tflite`, 16,371,837 bytes) is Google's float32 Selfie Multiclass model, Apache-2.0, published at `SKIN_SEGMENTER_SOURCE` in `lib/models.ts`. Its category mask is background, hair, body-skin, face-skin, clothes, then others. Whitening uses body-skin and face-skin only, and falls back to a face-color mask when the model is missing. `lib/detect.test.ts` asserts that byte length.

The photo filters in `public/luts/` are cube files, not copied from a commercial camera app. Twenty-eight cubes are from the DAEDAL packs-v1 release (https://github.com/luciansofronie/daedal-downloads/releases/tag/packs-v1). The license file inside each pack says CC0-1.0 Universal and that the files were generated procedurally. Five cubes are from slay (https://github.com/slaycamera/luts), CC-BY-4.0, credit “slay”. The original filenames, licenses, and sources are listed in `lib/filter-assets.ts`. The other filters are original grades in `lib/filters.ts`. Nothing in this set is scraped from Meitu.

The sticker drawings in `lib/sticker-art.ts` are original to this app.

`@napi-rs/canvas` is MIT and is used to encode PNG and JPEG when this process has no `OffscreenCanvas`. The browser path uses `OffscreenCanvas` and does not load that package. The package embeds Google Skia, published by the Skia project under the BSD-3-Clause license.

`fake-indexeddb` is Apache-2.0 and is a test double for the original-photo store. The app itself uses the browser's IndexedDB.

Next.js lists `sharp` as an optional dependency. Installing that package also installs `@img/sharp-libvips`, which is LGPL-3.0-or-later. This repo overrides `sharp` with `stubs/sharp`, an MIT file that throws if it is called, so libvips is not installed and not shipped. `lib/licenses.test.ts` checks the lockfile for the absence of `@img/sharp-libvips` and checks that `sharp` resolves to that stub. The app does not use Next image optimization.
