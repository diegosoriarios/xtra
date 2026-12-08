# @xtra/mobile

Expo SDK 58 client for Xtra. It is a LAN client for the local Hono server and does not run ingestion or embeddings itself.

## Status (M5)

- Expo Router + TanStack Query with AsyncStorage-persisted cache
- Shared `@xtra/contracts` API client
- Pairing via QR scan or manual URL/token, verified against `/api/health`
- Settings persisted (server URL in AsyncStorage, token in SecureStore)
- Feed with infinite scroll, pull-to-refresh, optimistic like/save/dislike, seen-on-open, and an offline banner
- In-app WebView reader with dwell tracking, like/save/dislike, and a "Why am I seeing this?" panel
- Library with Saved and Recent (opened) lists
- Sources screen: list, enable/disable, remove, add + validate, curated catalog, and fetch/embed refresh
- In-app digest (rendered HTML) opened from the feed header
- Offline event queue: feedback/dwell are queued and flushed on reconnect/app foreground; Settings shows pending events and can sync or clear them
- Dark app theme, branded icons/splash, and dark status bar
- EAS build profiles (`eas.json`), bundle identifiers, and dev-client support

## Build (EAS)

Requires an Expo account.

```bash
pnpm eas:login   # once
pnpm eas:init    # once, links an EAS project
pnpm build:dev   # development build (all platforms)
pnpm build:android # preview APK
pnpm build:ios   # production build
```

Profiles live in `eas.json`. Bundle identifiers (`ios.bundleIdentifier`, `android.package`) are currently `com.xtra.mobile` placeholders — change them before a store submission.

## Run

From the repo root:

```bash
pnpm install
pnpm api:token                 # create data/api-token (once)
HOST=0.0.0.0 pnpm dev:server   # expose the API on the LAN
pnpm pair                      # print a QR code (URL + token)
pnpm dev:mobile                # start Expo (scan the QR in the app)
```

The server URL and token can also be entered manually on the connection screen. Loopback mode needs no token; LAN mode requires it.
