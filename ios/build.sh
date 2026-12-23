#!/bin/bash
# 在 macOS（装有 Xcode）上生成未签名 IPA
set -euo pipefail
cd "$(dirname "$0")/.."
npm install --no-package-lock && npm run build
APP=build/Payload/AbstractJudge.app
rm -rf build AbstractJudge.ipa && mkdir -p "$APP/www"
xcrun -sdk iphoneos swiftc -target arm64-apple-ios15.0 -parse-as-library -O ios/App.swift -o "$APP/AbstractJudge"
cp ios/Info.plist "$APP/" && cp ios/icons/*.png "$APP/" && cp web/index.html web/game.js "$APP/www/"
plutil -lint "$APP/Info.plist"
codesign --force --sign - "$APP"
(cd build && zip -qry ../AbstractJudge.ipa Payload)
ls -lh AbstractJudge.ipa
