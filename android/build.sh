#!/bin/sh
set -eu
cd "$(dirname "$0")"
bt="${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}"
jar="${ANDROID_JAR:-$ANDROID_HOME/platforms/android-35/android.jar}"
out=$(mktemp -d "$PWD/out.XXXXXXXX")
mkdir "$out/classes" "$out/dex"
"$bt/aapt2" compile --dir res -o "$out/resources.zip"
"$bt/aapt2" link -I "$jar" --java "$out" --manifest AndroidManifest.xml -o "$out/base.apk" "$out/resources.zip"
if [ -n "${ECJ:-}" ]; then
 java -jar "$ECJ" -source 1.8 -target 1.8 -proc:none -nowarn -bootclasspath "$jar:$bt/core-lambda-stubs.jar" -d "$out/classes" src/*.java "$out"/win/rollsgame/codepocket/R.java
else
 javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -bootclasspath "$jar:$bt/core-lambda-stubs.jar" -d "$out/classes" src/*.java "$out"/win/rollsgame/codepocket/R.java
fi
"$bt/d8" --min-api 29 --lib "$jar" --output "$out/dex" "$out"/classes/win/rollsgame/codepocket/*.class
(cd "$out/dex" && zip -q -0 ../base.apk classes.dex)
"$bt/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
key="${CP_KEYSTORE:-$PWD/preview.jks}"
if [ ! -f "$key" ]; then
 [ -z "${CP_KEYSTORE:-}" ] || exit 1
 keytool -genkeypair -keystore "$key" -storepass android -alias preview -keyalg RSA -keysize 3072 -validity 3650 -dname "CN=CodePocket Preview"
fi
if [ -n "${CP_KEYSTORE:-}" ] && [ -n "${CP_PASS:-}" ];then
 "$bt/apksigner" sign --ks "$key" --ks-pass env:CP_PASS --v4-signing-enabled false --out CodePocket.apk "$out/aligned.apk"
elif [ -n "${CP_KEYSTORE:-}" ];then
 "$bt/apksigner" sign --ks "$key" --out CodePocket.apk "$out/aligned.apk"
else
 "$bt/apksigner" sign --ks "$key" --ks-pass pass:android --out CodePocket.apk "$out/aligned.apk"
fi
"$bt/apksigner" verify --verbose CodePocket.apk
