# Third-party notices

BankOnMe itself is GPL-3.0-only (see [LICENSE](LICENSE)). The APK also carries the receipt reader below, unchanged, in `assets/ocr/`. `./ocr.sh` downloads it from the npm registry and checks it by SHA-256.

## Tesseract OCR, as WebAssembly

- Package: [tesseract.js-core](https://github.com/naptha/tesseract.js-core) 6.1.2, file `tesseract-core-simd-lstm.wasm.js`, shipped as `assets/ocr/tesseract-core.js`.
- License: Apache License 2.0; the full text ships as `assets/ocr/LICENSE`.
- Inside it: [Tesseract](https://github.com/tesseract-ocr/tesseract) 5.1 (Apache-2.0), built with [Leptonica](http://www.leptonica.org/) (BSD-2-Clause-style Leptonica license), the Independent JPEG Group's libjpeg (IJG license), [libpng](http://www.libpng.org/pub/png/libpng.html) (libpng license), [zlib](https://zlib.net/) (zlib license), [libtiff](https://libtiff.gitlab.io/libtiff/) (libtiff license) and [libwebp](https://chromium.googlesource.com/webm/libwebp) (BSD-3-Clause).

## English model

- Package: [@tesseract.js-data/eng](https://github.com/naptha/tessdata) 1.0.0, file `4.0.0_best_int/eng.traineddata.gz`, shipped base64-encoded as `assets/ocr/eng.js`.
- Origin: Tesseract's `tessdata_best` English model, converted to integers. License: Apache License 2.0 (the npm package itself is MIT).
