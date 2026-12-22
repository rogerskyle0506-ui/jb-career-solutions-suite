#!/usr/bin/env python3
"""
@file    scripts/configure_android_permissions.py
@purpose Configures Android Storage & Notification permissions, bundles the
         offline custom JBNotification.mp3 sound into Android
         res/raw/jb_notification.mp3 for BOTH Users and Admin, and wires
         window.JBAndroidNative into MainActivity.java (SDK 22 -> SDK 34).
@version 1.3.0 (WebView JS Bridge Lifecycle Cleanup)
"""

from __future__ import annotations

import re
import shutil
from pathlib import Path

PERMISSIONS_BLOCK = (
    '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n'
    '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n'
    '    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />'
)

MAIN_ACTIVITY_JAVA = 'package com.jbcareersolutions.app;\n\nimport android.app.NotificationChannel;\nimport android.app.NotificationManager;\nimport android.app.PendingIntent;\nimport android.content.ContentResolver;\nimport android.content.Context;\nimport android.content.Intent;\nimport android.content.SharedPreferences;\nimport android.content.pm.PackageManager;\nimport android.media.AudioAttributes;\nimport android.net.Uri;\nimport android.os.Build;\nimport android.os.Bundle;\nimport android.webkit.JavascriptInterface;\n\nimport androidx.core.app.ActivityCompat;\nimport androidx.core.app.NotificationCompat;\nimport androidx.core.content.ContextCompat;\n\nimport com.getcapacitor.BridgeActivity;\n\nimport java.util.ArrayList;\nimport java.util.List;\nimport java.util.concurrent.atomic.AtomicInteger;\n\npublic class MainActivity extends BridgeActivity {\n    private static final int REQ_PERMISSIONS = 4401;\n    private static final String LEGACY_CHANNEL_ID = "jb_career_alerts";\n    private static final String USER_CHANNEL_ID = "jb_career_alerts_v2";\n    private static final String ADMIN_CHANNEL_ID = "jb_admin_alerts_v2";\n    private static final String CUSTOM_SOUND_RAW_NAME = "jb_notification";\n    private static final String PERM_NOTIFICATIONS = "android.permission.POST_NOTIFICATIONS";\n    private static final String PERM_READ_STORAGE = "android.permission.READ_EXTERNAL_STORAGE";\n    private static final String PERM_WRITE_STORAGE = "android.permission.WRITE_EXTERNAL_STORAGE";\n    private static final AtomicInteger NOTIF_ID = new AtomicInteger(1000);\n\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n        createNotificationChannels();\n        attachJsBridge();\n        requestMissingPermissions(true);\n    }\n\n    @Override\n    public void onDestroy() {\n        if (this.bridge != null && this.bridge.getWebView() != null) {\n            this.bridge.getWebView().removeJavascriptInterface("JBAndroidNative");\n        }\n        super.onDestroy();\n    }\n\n    private void attachJsBridge() {\n        if (this.bridge != null && this.bridge.getWebView() != null) {\n            this.bridge.getWebView().addJavascriptInterface(new JBNativeBridge(), "JBAndroidNative");\n        }\n    }\n\n    private Uri getCustomSoundUri() {\n        int resId = getResources().getIdentifier(CUSTOM_SOUND_RAW_NAME, "raw", getPackageName());\n        if (resId == 0) {\n            return null;\n        }\n        return Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + getPackageName() + "/" + resId);\n    }\n\n    private void registerChannel(NotificationManager nm, String id, String name, String description, Uri soundUri) {\n        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {\n            return;\n        }\n        NotificationChannel channel = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);\n        channel.setDescription(description);\n        if (soundUri != null) {\n            AudioAttributes audioAttrs = new AudioAttributes.Builder()\n                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)\n                .setUsage(AudioAttributes.USAGE_NOTIFICATION)\n                .build();\n            channel.setSound(soundUri, audioAttrs);\n        }\n        nm.createNotificationChannel(channel);\n    }\n\n    private void createNotificationChannels() {\n        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {\n            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);\n            if (nm == null) {\n                return;\n            }\n            // Clear legacy channel so Android applies the bundled offline JBNotification.mp3 sound\n            nm.deleteNotificationChannel(LEGACY_CHANNEL_ID);\n\n            Uri soundUri = getCustomSoundUri();\n            registerChannel(\n                nm,\n                USER_CHANNEL_ID,\n                "JB Career Solutions Alerts",\n                "Résumé scorecard results, PDF exports, uploads, and updates from Jermaine.",\n                soundUri\n            );\n            registerChannel(\n                nm,\n                ADMIN_CHANNEL_ID,\n                "JB Career Solutions Admin Alerts",\n                "Coach intelligence briefs, audit chain verifications, and admin notifications.",\n                soundUri\n            );\n        }\n    }\n\n    private void requestMissingPermissions(boolean onlyFirstRun) {\n        SharedPreferences prefs = getSharedPreferences("jb_app_prefs", Context.MODE_PRIVATE);\n        if (onlyFirstRun && prefs.getBoolean("asked_initial_permissions", false)) {\n            return;\n        }\n\n        List<String> needed = new ArrayList<>();\n        if (Build.VERSION.SDK_INT >= 33) {\n            if (ContextCompat.checkSelfPermission(this, PERM_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {\n                needed.add(PERM_NOTIFICATIONS);\n            }\n        }\n        if (Build.VERSION.SDK_INT >= 23 && Build.VERSION.SDK_INT <= 32) {\n            if (ContextCompat.checkSelfPermission(this, PERM_READ_STORAGE) != PackageManager.PERMISSION_GRANTED) {\n                needed.add(PERM_READ_STORAGE);\n            }\n        }\n        if (Build.VERSION.SDK_INT >= 23 && Build.VERSION.SDK_INT <= 28) {\n            if (ContextCompat.checkSelfPermission(this, PERM_WRITE_STORAGE) != PackageManager.PERMISSION_GRANTED) {\n                needed.add(PERM_WRITE_STORAGE);\n            }\n        }\n\n        if (onlyFirstRun) {\n            prefs.edit().putBoolean("asked_initial_permissions", true).apply();\n        }\n\n        if (!needed.isEmpty()) {\n            ActivityCompat.requestPermissions(this, needed.toArray(new String[0]), REQ_PERMISSIONS);\n        }\n    }\n\n    private boolean postNotification(final String channelId, final String title, final String body) {\n        if (Build.VERSION.SDK_INT >= 33 &&\n            ContextCompat.checkSelfPermission(MainActivity.this, PERM_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {\n            return false;\n        }\n\n        String safeTitle = (title == null || title.trim().isEmpty())\n            ? "JB Career Solutions"\n            : title.trim();\n        String safeBody = (body == null || body.trim().isEmpty())\n            ? "You have a new update from JB Career Solutions."\n            : body.trim();\n\n        Intent launchIntent = getPackageManager().getLaunchIntentForPackage(getPackageName());\n        PendingIntent contentIntent = null;\n        if (launchIntent != null) {\n            launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);\n            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;\n            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {\n                piFlags |= PendingIntent.FLAG_IMMUTABLE;\n            }\n            contentIntent = PendingIntent.getActivity(MainActivity.this, 0, launchIntent, piFlags);\n        }\n\n        NotificationCompat.Builder builder = new NotificationCompat.Builder(MainActivity.this, channelId)\n            .setSmallIcon(R.mipmap.ic_launcher)\n            .setContentTitle(safeTitle)\n            .setContentText(safeBody)\n            .setStyle(new NotificationCompat.BigTextStyle().bigText(safeBody))\n            .setPriority(NotificationCompat.PRIORITY_HIGH)\n            .setAutoCancel(true);\n\n        // Legacy Android 5.1-7.1 bundled offline sound support (Android 8+ uses channel sound)\n        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {\n            Uri soundUri = getCustomSoundUri();\n            if (soundUri != null) {\n                builder.setSound(soundUri);\n            }\n        }\n\n        if (contentIntent != null) {\n            builder.setContentIntent(contentIntent);\n        }\n\n        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);\n        if (nm != null) {\n            nm.notify(NOTIF_ID.incrementAndGet(), builder.build());\n            return true;\n        }\n        return false;\n    }\n\n    @Override\n    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {\n        super.onRequestPermissionsResult(requestCode, permissions, grantResults);\n        if (requestCode == REQ_PERMISSIONS && this.bridge != null && this.bridge.getWebView() != null) {\n            runOnUiThread(() -> this.bridge.getWebView().evaluateJavascript(\n                "window.dispatchEvent(new CustomEvent(\'jbPermissionsUpdated\'));",\n                null\n            ));\n        }\n    }\n\n    public class JBNativeBridge {\n        @JavascriptInterface\n        public String getPermissionStatus() {\n            boolean notifGranted = Build.VERSION.SDK_INT < 33 ||\n                ContextCompat.checkSelfPermission(MainActivity.this, PERM_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;\n            boolean storageGranted = Build.VERSION.SDK_INT >= 33 || Build.VERSION.SDK_INT < 23 ||\n                ContextCompat.checkSelfPermission(MainActivity.this, PERM_READ_STORAGE) == PackageManager.PERMISSION_GRANTED;\n            String storageMode = Build.VERSION.SDK_INT >= 33 ? "system_picker" : "runtime_storage";\n            boolean hasCustomSound = getCustomSoundUri() != null;\n            return "{\\"native\\":true,\\"sdkInt\\":" + Build.VERSION.SDK_INT +\n                   ",\\"notifications\\":" + notifGranted +\n                   ",\\"storage\\":" + storageGranted +\n                   ",\\"storageMode\\":\\"" + storageMode + "\\"" +\n                   ",\\"customSound\\":" + hasCustomSound + "}";\n        }\n\n        @JavascriptInterface\n        public void requestAppPermissions() {\n            runOnUiThread(() -> requestMissingPermissions(false));\n        }\n\n        @JavascriptInterface\n        public boolean sendLocalNotification(final String title, final String body) {\n            return postNotification(USER_CHANNEL_ID, title, body);\n        }\n\n        @JavascriptInterface\n        public boolean sendAdminNotification(final String title, final String body) {\n            return postNotification(ADMIN_CHANNEL_ID, title, body);\n        }\n    }\n}\n'


def find_custom_sound(repo_root: Path) -> Path | None:
    direct = repo_root / "assets" / "Notification Sound" / "JBNotification.mp3"
    if direct.exists():
        return direct
    assets_dir = repo_root / "assets"
    if assets_dir.exists():
        for candidate in assets_dir.rglob("*.mp3"):
            if candidate.name.lower() == "jbnotification.mp3":
                return candidate
    return None


def install_custom_sound(repo_root: Path, android_main: Path) -> None:
    sound_src = find_custom_sound(repo_root)
    if not sound_src:
        raise FileNotFoundError(
            "Required offline sound missing: assets/Notification Sound/JBNotification.mp3"
        )
    raw_dir = android_main / "res" / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)
    # Android res/raw filenames MUST be strictly lowercase [a-z0-9_]
    sound_dst = raw_dir / "jb_notification.mp3"
    shutil.copy2(sound_src, sound_dst)
    print(
        f"Bundled offline notification sound ({sound_dst.stat().st_size} bytes): "
        f"{sound_src.relative_to(repo_root)} -> res/raw/jb_notification.mp3"
    )


def patch_manifest(manifest_path: Path) -> None:
    text = manifest_path.read_text(encoding="utf-8")

    # Add legacy external storage flag on <application> for Android 10 (API 29)
    if 'android:requestLegacyExternalStorage="true"' not in text:
        text = re.sub(
            r"<application\b",
            '<application\n        android:requestLegacyExternalStorage="true"',
            text,
            count=1,
        )

    # Inject Storage & Notification permissions before </manifest>
    missing_lines = []
    for line in PERMISSIONS_BLOCK.splitlines():
        perm_match = re.search(r'android:name="([^"]+)"', line)
        if perm_match and perm_match.group(1) not in text:
            missing_lines.append(line)

    if missing_lines:
        insertion = (
            "\n    <!-- Storage & Notification Permissions (SDK 22 -> SDK 34) -->\n"
            + "\n".join(missing_lines)
            + "\n</manifest>"
        )
        if "</manifest>" not in text:
            raise RuntimeError("Could not find </manifest> in AndroidManifest.xml")
        text = text.replace("</manifest>", insertion, 1)

    manifest_path.write_text(text, encoding="utf-8")
    print(f"Patched AndroidManifest.xml with {len(missing_lines)} permission(s).")


def write_main_activity(main_activity_path: Path) -> None:
    main_activity_path.parent.mkdir(parents=True, exist_ok=True)
    main_activity_path.write_text(MAIN_ACTIVITY_JAVA, encoding="utf-8")
    print(f"Wrote native User + Admin custom-sound bridge to {main_activity_path}")


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    android_main = repo_root / "build-app" / "android" / "app" / "src" / "main"
    manifest_path = android_main / "AndroidManifest.xml"
    main_activity_path = android_main / "java" / "com" / "jbcareersolutions" / "app" / "MainActivity.java"

    if not manifest_path.exists():
        raise FileNotFoundError(f"AndroidManifest.xml not found at {manifest_path}")

    install_custom_sound(repo_root, android_main)
    patch_manifest(manifest_path)
    write_main_activity(main_activity_path)


if __name__ == "__main__":
    main()
