# Third-party notices

Dependencies below are the ones this app installs directly. Each one is MIT or Apache-2.0.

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

Noto Sans Thai and Noto Serif Thai are loaded through `next/font` and are under the SIL Open Font License.

`@mediapipe/tasks-vision` is Apache-2.0, copyright Google LLC. The Face Landmarker and Selfie Segmenter files are fetched in the browser from storage.googleapis.com and checked against the byte sizes in `lib/models.ts`. They are not stored in this repository.
