# 7. Android device and emulator setup

Android ID used by Spendy: **`com.alexis2026.spendy`** (override with `SPENDY_ANDROID_PACKAGE`).

## Emulator

1. Open Android Studio › **More Actions › Virtual Device Manager** (or Device Manager in a project).
2. **Create device** › choose a phone (e.g. Pixel 8) › choose a system image **with Google Play** (needed for Google Sign-In) › Finish.
3. Press ▶ to start it.

**What you should see:** an Android home screen. In a terminal, `adb devices` lists `emulator-5554  device`.

Then from the project root:

```bash
npm run android
```

For Google Sign-In on the emulator, sign in to a Google account in the emulator's Settings first.

## Physical device

1. On the phone: Settings › About phone › tap **Build number** 7 times.
2. Settings › System › Developer options › enable **USB debugging**.
3. Connect via USB and accept the "Allow USB debugging?" prompt.
4. Check:

```bash
adb devices
```

**Success:** `<serial>  device`. `unauthorized` means you have to accept the prompt on the phone; nothing listed means a cable/driver problem (Windows: install the OEM USB driver, or Google USB Driver from SDK Manager).

5. Run `npm run android` (local build) or install an EAS development APK by opening the build link on the phone (allow "Install unknown apps" for the browser).

## Emulator networking

- To reach Firebase emulators on your computer from the Android emulator, use host `10.0.2.2` (`EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=10.0.2.2`).
- For a physical device, use your computer's LAN IP and make sure the firewall allows ports 8080, 9099, 5001.

## Android-specific notes

- Biometrics: `USE_BIOMETRIC` / `USE_FINGERPRINT` permissions are declared in `app.config.ts`. Enroll a fingerprint in the emulator (Settings › Security) to test unlock; use `adb -e emu finger touch 1` to simulate a touch.
- Notifications: Android 13+ asks for notification permission when the user turns on reminders (not at launch).
- Exact alarms are not used; reminders may arrive a few minutes late on battery-optimised devices.

Next: [iOS setup](08-ios-setup.md)
