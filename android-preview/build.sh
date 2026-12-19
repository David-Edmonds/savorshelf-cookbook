#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tools="$ANDROID_HOME/build-tools/35.0.0"
jarfile="$ANDROID_HOME/platforms/android-35/android.jar"
out="$(mktemp -d)"
mkdir "$out/classes" "$out/dex"
"$tools/aapt2" compile --dir android/res -o "$out/res.zip"
"$tools/aapt2" link -I "$jarfile" --manifest android/AndroidManifest.xml -A web -o "$out/base.apk" "$out/res.zip"
javac --release 8 -cp "$jarfile" -d "$out/classes" android/src/MainActivity.java
jar cf "$out/classes.jar" -C "$out/classes" .
"$tools/d8" --lib "$jarfile" --min-api 26 --output "$out/dex" "$out/classes.jar"
zip -q -j "$out/base.apk" "$out/dex/classes.dex"
"$tools/zipalign" -f -p 4 "$out/base.apk" "$out/aligned.apk"
key="${LEGGACY_PREVIEW_KEY:-$out/preview.jks}"
if [ ! -f "$key" ]; then
 keytool -genkeypair -keystore "$key" -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 3650 -dname 'CN=Android Debug,O=Android,C=US'
fi
"$tools/apksigner" sign --ks "$key" --ks-key-alias androiddebugkey --ks-pass pass:android --out Leggacy-preview.apk "$out/aligned.apk"
"$tools/apksigner" verify --verbose Leggacy-preview.apk
"$tools/aapt2" dump badging Leggacy-preview.apk | head -1 || true
