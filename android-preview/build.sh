#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python3 sync.py
sdk="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export PATH="$sdk/build-tools/36.0.0:$PATH"
android="$sdk/platforms/android-36/android.jar"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p out "$tmp/classes"
key="${KEYSTORE:-$tmp/test.p12}"
export STORE_PASS="${STORE_PASS:-$(openssl rand -hex 16)}"
if [ -z "${KEYSTORE:-}" ]; then
  keytool -genkeypair -keystore "$key" -storepass:env STORE_PASS -alias preview -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Local Android Preview"
fi
javac -source 8 -target 8 -bootclasspath "$android:$sdk/build-tools/36.0.0/core-lambda-stubs.jar" -d "$tmp/classes" Main.java
d8 --lib "$android" --min-api 26 --output "$tmp" "$tmp"/classes/works/ouillon/shell/*.class
app=ZhiJi
code=304; version=0.3.1-preview.4; title=知己; id=zhiji; perm='<uses-permission android:name="android.permission.INTERNET"/>'
mkdir -p "$tmp/res/drawable"
cp "$app/icon.png" "$tmp/res/drawable/icon.png"
cat > "$tmp/AndroidManifest.xml" <<MAN
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="works.ouillon.$id" android:versionCode="$code" android:versionName="$version">
<uses-sdk android:minSdkVersion="26" android:targetSdkVersion="36"/>
$perm
<application android:theme="@android:style/Theme.Material.Light.NoActionBar" android:label="$title" android:icon="@drawable/icon" android:allowBackup="false" android:usesCleartextTraffic="false">
<activity android:name="works.ouillon.shell.Main" android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize" android:exported="true" android:windowSoftInputMode="adjustResize">
<intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter>
</activity></application></manifest>
MAN
aapt2 compile --dir "$tmp/res" -o "$tmp/res.zip"
aapt2 link -I "$android" --manifest "$tmp/AndroidManifest.xml" -A "$app/assets" -o "$tmp/$app.apk" "$tmp/res.zip"
zip -qj "$tmp/$app.apk" "$tmp/classes.dex"
zipalign -p 4 "$tmp/$app.apk" "$tmp/aligned-$app.apk"
apksigner sign --ks "$key" --ks-pass env:STORE_PASS --v4-signing-enabled false --out "out/$app.apk" "$tmp/aligned-$app.apk"
apksigner verify --verbose --print-certs "out/$app.apk"
aapt dump badging "out/$app.apk" | grep -E "^package:|^uses-permission|^launchable-activity"
