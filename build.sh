#!/bin/bash
# Builds dist/BankOnMe-<ver>.apk with the bare SDK tools (no Gradle). Runs the tests first. Key: ~/.config/bankonme-release/release.jks (made on the first run)
set -euo pipefail
cd "$(dirname "$0")"
test/run.sh
SDK=${ANDROID_HOME:-$HOME/Android/sdk}
BT=$SDK/build-tools/36.1.0 JAR=$SDK/platforms/android-36/android.jar
[ -d ~/Android/jdk ] && export PATH=~/Android/jdk/bin:$PATH
VER=$(grep -o 'versionName="[^"]*"' AndroidManifest.xml | cut -d'"' -f2)
KS=~/.config/bankonme-release/release.jks
rm -rf build && mkdir -p build/classes dist
if [ ! -f "$KS" ]; then
  mkdir -p "$(dirname "$KS")" && chmod 700 "$(dirname "$KS")"
  head -c 24 /dev/urandom | base64 > "$(dirname "$KS")/pass" && chmod 600 "$(dirname "$KS")/pass"
  keytool -genkeypair -keystore "$KS" -alias bankonme -keyalg RSA -keysize 4096 -validity 10000 \
    -dname CN=BankOnMe -storepass:file "$(dirname "$KS")/pass" -keypass:file "$(dirname "$KS")/pass"
fi
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml -A assets build/res.zip
javac -source 11 -target 11 -classpath "$JAR" -d build/classes src/tech/bankonme/*.java
"$BT/d8" --lib "$JAR" --min-api 26 --output build build/classes/tech/bankonme/*.class
(cd build && zip -q base.apk classes.dex)
"$BT/zipalign" -f -p 4 build/base.apk build/aligned.apk
"$BT/apksigner" sign --ks "$KS" --ks-pass file:"$(dirname "$KS")/pass" --out "dist/BankOnMe-$VER.apk" build/aligned.apk
"$BT/apksigner" verify "dist/BankOnMe-$VER.apk" && ls -l "dist/BankOnMe-$VER.apk"
