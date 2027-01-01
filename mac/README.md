# CryptoPatro for this Mac

The native app uses the current macOS login as the personal workspace. It is separate from the public Astro app. It has no server, user registration, remote portfolio storage or public sharing. Anyone with access to the unlocked desktop can see the open tracker.

## Connect

1. Open `~/Applications/CryptoPatro.app`. Choose **Connect Binance.com**. Follow [Binance’s key creation guide](https://www.binance.com/en/support/faq/detail/360002502072) to create a dedicated system-generated HMAC key. Enable reading only. Keep trading, transfers, borrowing and withdrawals off. Restrict the key to your own stable public IP if available.
2. Enter both values in the local secure fields. Confirm the permissions and choose **Verify and connect**. The app checks [key permissions](https://developers.binance.com/en/docs/catalog/core-trading-wallet/api/rest-api/account) before reading the account. If refused, check the key settings. Never enable trading to resolve a read error.
3. Choose **Connect Binance TR**. Create a different read-only HMAC key on [Binance TR](https://www.binance.tr/). Verify the permissions there before entering the keys. The [TR API](https://www.binance.tr/apidocs/) exposes account capabilities but does not document a separate key-permission lookup. Skip the connection if reading cannot be isolated.
4. Compare the first sync with each exchange’s own wallet overview. Use the wallet filter and expand an asset to see contributions. Do not send API keys, secret keys, passwords, authentication codes or private screenshots in chat.

## Coverage and privacy

- [Global Spot](https://developers.binance.com/en/docs/catalog/core-trading-spot-trading/api/rest-api/account) and TR Spot include free and locked amounts. [Global Simple Earn](https://developers.binance.com/en/docs/catalog/investment-and-services-simple-earn/api/rest-api/flexible-locked) adds flexible totalAmount and locked amount for HOLDING positions. Historical rewards are not added a second time. Other nonzero locked statuses are flagged and excluded. No TR Earn, funding, margin, futures, trade history or tax calculations.
- The combined view groups by ticker. Estimates in USDT use public Binance.com 24-hour tickers with recent timestamps and trading activity. Direct and inverse pairs are preferred, with BTC, USDC and BNB as possible bridges. TRY uses the inverse USDTTRY rate. Unpriced assets retain their quantities and are excluded from estimated totals. Values may differ from exchange statements. This is a gross asset view without liabilities or cost basis.
- Sync runs on connection, on opening the tracker, on **Sync now** and about every five minutes while the window is open and the Mac is awake. Failed requests keep the previous in-memory wallet snapshot with a warning. A failed price fetch clears the estimates. Access or rate-limit errors can pause automatic retries until a manual refresh.
- The app stores verified credentials in separate local Keychain items and keeps wallet data in process memory. No account data goes to CryptoPatro servers. Each exchange receives its own signed GET requests. Quotes use one public list regardless of holdings. Use the account menu to disconnect locally and revoke the key on the exchange. Deleting the app alone does not remove Keychain entries.
- This build is ad hoc signed locally. Rebuilding may cause macOS to request Keychain access again. Only grant it to a build you trust.

## Build and test

Use the Mac command-line developer tools and the frontend dependencies from `npm ci`. From the repository root, `mac/build.sh` produces a signed app bundle in a fresh temporary directory. To run synthetic tests without reading the Keychain, use the same SDK as the build script.

```sh
cd mac
sdk="$(xcrun --show-sdk-path)"
if [ -d /Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk ]; then
  sdk=/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk
fi
out="$(mktemp -d)"
swiftc -sdk "$sdk" -target "$(uname -m)-apple-macosx14.0" -swift-version 5 Sources/Exchange.swift Sources/Tracker.swift Tests/Check.swift -o "$out/check"
"$out/check"
```

Append `--public` to the last command to check live BTC and TRY pricing. Tests do not require or accept real credentials.
