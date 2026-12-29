# Android app

The app is the website packaged with [Capacitor](https://capacitorjs.com), so there is one codebase.
The Android project is in `frontend/android`; settings are in `frontend/capacitor.config.json`.

## Build

Needs Java 21 and the Android SDK.

    cd frontend
    npm run build          # uses .env.production, so the app talks to the live API
    npx cap sync android
    cd android && ./gradlew assembleDebug

The APK is `frontend/android/app/build/outputs/apk/debug/app-debug.apk`. GitHub builds one on every
change to `frontend/` (workflow "Android app").

## What differs from the website (`src/lib/native.ts`)

- Price alerts are also checked while the app is closed (`public/runners/alerts.js`), about every
  15 minutes. Android may delay this, more on some phone makes than others.
- With "Remind me on this phone" (Calendar page), the same check announces IPOs, and book closes and
  right shares for held or watched shares, between 7:00 and 20:00 Nepal time.
- Downloads (backup, CSV, chart picture) open the share sheet.
- A home-screen widget shows the NEPSE index (`IndexWidget.java`). Android refreshes it about every half
  hour; tapping the number refreshes it at once.
- Google sign-in is hidden: Google refuses it inside an embedded browser. Email sign-in works.

The bundled pages are served as `https://kitta.sudeepsigdel.com.np`, so the API needs no extra
allowed origin.

## Before publishing to the Play Store

A release signing key (keep it backed up: losing it means the app can never be updated), a developer
account, a privacy policy page, and a version number raised in `android/app/build.gradle`.
