#!/bin/bash
# Fetches the receipt reader into assets/ocr/ (not in git: 7 MB of third-party build output). Pinned versions, checked by sha256.
#   Tesseract OCR 5 compiled to WebAssembly (tesseract.js-core 6.1.2, Apache-2.0): ocr/tesseract-core.js, ocr/LICENSE
#   English model, tessdata_best as integers (@tesseract.js-data/eng 1.0.0): ocr/eng.js, base64 of eng.traineddata.gz
# test/run.sh runs this when assets/ocr/ is missing. See THIRD-PARTY-NOTICES.md.
set -euo pipefail
cd "$(dirname "$0")"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
get() { # URL SHA256 -> unpacked in $T/<n>/package
  mkdir -p "$T/$3"
  curl -fsSL "$1" -o "$T/$3.tgz"
  echo "$2  $T/$3.tgz" | sha256sum -c --quiet
  tar xzf "$T/$3.tgz" -C "$T/$3"
}
get https://registry.npmjs.org/tesseract.js-core/-/tesseract.js-core-6.1.2.tgz 1b5863e7d912de9fc639222a38ede7876b2344565f8ad8d9527b242b0d793e24 core
get https://registry.npmjs.org/@tesseract.js-data/eng/-/eng-1.0.0.tgz c9bddf2e2f0a214ac7918f3f4a3caf45e09ce8674fe26662ae7787ac8927f7bb eng
mkdir -p assets/ocr
# simd-lstm: the LSTM engine only (what the model needs) with WebAssembly SIMD, which every Android WebView since Chrome 91 has
cp "$T/core/package/tesseract-core-simd-lstm.wasm.js" assets/ocr/tesseract-core.js
cp "$T/core/package/LICENSE" assets/ocr/LICENSE
# a script tag can load it from file:///android_asset where fetch() cannot
{ printf 'var OCR_ENG = "'; base64 -w0 "$T/eng/package/4.0.0_best_int/eng.traineddata.gz"; printf '";\n'; } > assets/ocr/eng.js
ls -l assets/ocr
