#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="$(xcrun --show-sdk-path)"
# The command-line SDK 27 lacks the SwiftUI State macro plugin on some installs.
if [[ -d /Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk ]]; then
    sdk=/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk
fi
out="$(mktemp -d "${TMPDIR:-/tmp}/cryptopatro-build.XXXXXXXX")"
app="$out/CryptoPatro.app"
assets="$app/Contents/Resources"
mkdir -p "$assets" "$app/Contents/MacOS"
cp Info.plist "$app/Contents/"
cp ../frontend/src/assets/horizon.webp "$assets/"
swiftc -sdk "$sdk" -target "$(uname -m)-apple-macosx14.0" -swift-version 5 Sources/*.swift -o "$app/Contents/MacOS/CryptoPatro"
node --input-type=module - "$assets/CryptoPatro.icns" <<'JS'
import sharp from '../frontend/node_modules/sharp/dist/index.mjs';
import fs from 'node:fs';
const logo=fs.readFileSync('../frontend/public/favicon.svg','utf8').replace('viewBox="0 0 40 40"', 'viewBox="-8 -8 56 56"').replace('<defs>', '<rect x="-7" y="-7" width="54" height="54" rx="12" fill="#121213"/><defs>');
function chunk(id,data) {
    const header=Buffer.alloc(8);
    header.write(id);
    header.writeUInt32BE(data.length+8,4);
    return Buffer.concat([header,data]);
}
const chunks=[];
for (const [id,size] of Object.entries({icp4:16,icp5:32,icp6:64,ic07:128,ic08:256,ic09:512,ic10:1024})) {
    const png=await sharp(Buffer.from(logo),{density:1500}).resize(size,size).png().toBuffer();
    chunks.push(chunk(id,png));
}
fs.writeFileSync(process.argv[2],chunk("icns",Buffer.concat(chunks)));
JS
codesign --force --sign - --options runtime --timestamp=none "$app"
codesign --verify --strict "$app"
echo "$app"
