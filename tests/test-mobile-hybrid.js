/**
 * Automated Test Suite for Hybrid Mobile App (Android & iOS via Capacitor)
 * Verifies Capacitor configuration, Android & iOS native projects,
 * NativeMobileBridge file export/share integration, and mobile OAuth flow.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('Running Hybrid Mobile App (Android & iOS) Verification Tests...\n');

// 1. Verify capacitor.config.json
console.log('Test 1: Capacitor Configuration & App Metadata');
const capConfigPath = path.join(__dirname, '../capacitor.config.json');
assert(fs.existsSync(capConfigPath), 'capacitor.config.json must exist');

const capConfig = JSON.parse(fs.readFileSync(capConfigPath, 'utf8'));
assert.strictEqual(capConfig.appId, 'com.neolumina.songselector', 'App ID must be com.neolumina.songselector');
assert.strictEqual(capConfig.appName, 'Song Collection & Lyrics Library', 'App Name must match');
assert.strictEqual(capConfig.webDir, 'public', 'webDir must point to public/');
assert(capConfig.server && Array.isArray(capConfig.server.allowNavigation), 'allowNavigation must be configured for Google OAuth');
assert(capConfig.server.allowNavigation.includes('accounts.google.com'), 'allowNavigation must permit accounts.google.com');
console.log('✓ capacitor.config.json verified');

// 2. Verify Native Android Project Structure
console.log('\nTest 2: Native Android Project Structure (android/)');
const androidDir = path.join(__dirname, '../android');
const androidManifestPath = path.join(androidDir, 'app/src/main/AndroidManifest.xml');
const androidBuildGradlePath = path.join(androidDir, 'app/build.gradle');
const androidMainActivityPath = path.join(androidDir, 'app/src/main/java/com/neolumina/songselector/MainActivity.java');
const androidWebAssetsIndex = path.join(androidDir, 'app/src/main/assets/public/index.html');

assert(fs.existsSync(androidDir), 'android/ directory must exist');
assert(fs.existsSync(androidManifestPath), 'AndroidManifest.xml must exist');
const buildGradleCode = fs.readFileSync(androidBuildGradlePath, 'utf8');
assert(buildGradleCode.includes("apply plugin: 'com.github.triplet.play'"), 'android/app/build.gradle must apply com.github.triplet.play plugin');
assert(buildGradleCode.includes('signingConfigs') && buildGradleCode.includes('release'), 'android/app/build.gradle must configure production release signingConfig for Play Store AAB');
assert(buildGradleCode.includes('KEYSTORE_FILE') && buildGradleCode.includes('KEYSTORE_PASSWORD') && buildGradleCode.includes('KEY_ALIAS') && buildGradleCode.includes('KEY_PASSWORD'), 'android/app/build.gradle must read KEYSTORE_FILE, KEYSTORE_PASSWORD, KEY_ALIAS, and KEY_PASSWORD from environment variables');
assert((buildGradleCode.includes('minifyEnabled = true') || buildGradleCode.includes('minifyEnabled true')) && (buildGradleCode.includes('shrinkResources = true') || buildGradleCode.includes('shrinkResources true')), 'android/app/build.gradle must enable R8 minifyEnabled and shrinkResources to generate deobfuscation mapping.txt');
assert(buildGradleCode.includes('track.set') && buildGradleCode.includes('"production"'), 'android/app/build.gradle play block must set default track to production');
assert(buildGradleCode.includes('ReleaseStatus.DRAFT'), 'android/app/build.gradle play block must support ReleaseStatus.DRAFT for draft Play Console apps');
assert(buildGradleCode.includes('serviceAccountCredentials.set'), 'android/app/build.gradle play block must configure serviceAccountCredentials');
assert(buildGradleCode.includes('upload-keystore.jks'), 'android/app/build.gradle must reference upload-keystore.jks');
assert(fs.existsSync(path.join(androidDir, 'app/upload-keystore.jks')), 'Production upload keystore (android/app/upload-keystore.jks) must exist');
assert(fs.existsSync(androidMainActivityPath), 'Android MainActivity.java must exist');
assert(fs.existsSync(androidWebAssetsIndex), 'Android bundled web assets (index.html) must be synced');

const manifestXml = fs.readFileSync(androidManifestPath, 'utf8');
assert(manifestXml.includes('android.permission.INTERNET'), 'AndroidManifest.xml must include INTERNET permission');
assert(manifestXml.includes('android.permission.ACCESS_NETWORK_STATE'), 'AndroidManifest.xml must include ACCESS_NETWORK_STATE permission');
assert(manifestXml.includes('android:scheme="com.neolumina.songselector"'), 'AndroidManifest.xml must register OAuth deep-link scheme');
console.log('✓ Native Android project, MainActivity, OAuth deep link, and bundled web assets verified');

// 3. Verify Native iOS Project Structure
console.log('\nTest 3: Native iOS Project Structure (ios/)');
const iosDir = path.join(__dirname, '../ios');
const iosInfoPlistPath = path.join(iosDir, 'App/App/Info.plist');
const iosAppDelegatePath = path.join(iosDir, 'App/App/AppDelegate.swift');
const iosXcodeProjPath = path.join(iosDir, 'App/App.xcodeproj/project.pbxproj');
const iosWebAssetsIndex = path.join(iosDir, 'App/App/public/index.html');

assert(fs.existsSync(iosDir), 'ios/ directory must exist');
assert(fs.existsSync(iosInfoPlistPath), 'iOS Info.plist must exist');
assert(fs.existsSync(iosAppDelegatePath), 'iOS AppDelegate.swift must exist');
assert(fs.existsSync(iosXcodeProjPath), 'iOS Xcode project (App.xcodeproj) must exist');
assert(fs.existsSync(iosWebAssetsIndex), 'iOS bundled web assets (index.html) must be synced');

const infoPlist = fs.readFileSync(iosInfoPlistPath, 'utf8');
assert(infoPlist.includes('Song Collection &amp; Lyrics Library') || infoPlist.includes('CFBundleDisplayName'), 'iOS Info.plist must include display name');
assert(infoPlist.includes('UIFileSharingEnabled'), 'iOS Info.plist must enable UIFileSharingEnabled for exported songbooks');
assert(infoPlist.includes('CFBundleURLSchemes'), 'iOS Info.plist must configure CFBundleURLSchemes for OAuth redirect');
console.log('✓ Native iOS Xcode project, AppDelegate.swift, file sharing, and bundled web assets verified');

// 4. Verify NativeMobileBridge (public/capacitor-bridge.js) & Feature Parity
console.log('\nTest 4: Native Mobile Bridge (PDF/DOCX Share Sheet, Back Button, OAuth)');
const bridgePath = path.join(__dirname, '../public/capacitor-bridge.js');
assert(fs.existsSync(bridgePath), 'public/capacitor-bridge.js must exist');

const bridgeCode = fs.readFileSync(bridgePath, 'utf8');
assert(bridgeCode.includes('saveAndShareFile'), 'capacitor-bridge.js must implement saveAndShareFile for PDF/DOCX export');
assert(bridgeCode.includes('Filesystem.writeFile'), 'capacitor-bridge.js must write exported files via Capacitor Filesystem');
assert(bridgeCode.includes('Share.share'), 'capacitor-bridge.js must invoke native Android/iOS Share sheet');
assert(bridgeCode.includes('backButton'), 'capacitor-bridge.js must handle Android hardware back button');
assert(bridgeCode.includes('openMobileGoogleSignInModal'), 'capacitor-bridge.js must provide mobile Google OAuth sign-in modal');

const indexHtml = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
const appJs = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
const workflowYaml = fs.readFileSync(path.join(__dirname, '../.github/workflows/deploy.yml'), 'utf8');
const playReleaseWorkflowPath = path.join(__dirname, '../.github/workflows/play-store-release.yml');
assert(fs.existsSync(playReleaseWorkflowPath), '.github/workflows/play-store-release.yml must exist');
const playReleaseYaml = fs.readFileSync(playReleaseWorkflowPath, 'utf8');
assert(playReleaseYaml.includes("'v*'") && playReleaseYaml.includes('publishReleaseBundle'), 'play-store-release.yml must trigger on v* tags and run publishReleaseBundle');
assert(playReleaseYaml.includes('internal alpha beta production'), 'play-store-release.yml must publish to internal, alpha (closed), beta (open), and production tracks');
assert(indexHtml.includes('capacitor-bridge.js'), 'public/index.html must load capacitor-bridge.js');
assert(appJs.includes('NativeMobileBridge.saveAndShareFile'), 'public/app.js must invoke NativeMobileBridge.saveAndShareFile for mobile PDF/DOCX exports');
assert(appJs.includes('NativeMobileBridge.openMobileGoogleSignInModal'), 'public/app.js must support NativeMobileBridge.openMobileGoogleSignInModal');
assert(appJs.includes('isEditLyricsDisabled'), 'public/app.js must disable Edit Lyrics in mobile app via isEditLyricsDisabled()');
const stylesCss = fs.readFileSync(path.join(__dirname, '../public/styles.css'), 'utf8');
assert(stylesCss.includes('body.capacitor-native .btn-edit-lyrics-action') && stylesCss.includes('display: none !important'), 'public/styles.css must hide Edit Lyrics button in mobile app');
const mainActivityJava = fs.readFileSync(androidMainActivityPath, 'utf8');
assert(mainActivityJava.includes('WindowInsetsCompat.Type.systemBars()') && mainActivityJava.includes('WindowInsetsCompat.Type.displayCutout()'), 'MainActivity.java must apply systemBars and displayCutout insets for Samsung M47 and modern Android screens');
assert(mainActivityJava.includes('registerPlugin(SecureSessionPlugin.class)'), 'MainActivity.java must register SecureSessionPlugin');

// Verify Android Hardware Keystore + NoBackup Sandbox Plugin & Data Extraction Rules
const androidSecurePluginPath = path.join(androidDir, 'app/src/main/java/com/neolumina/songselector/SecureSessionPlugin.java');
assert(fs.existsSync(androidSecurePluginPath), 'Android SecureSessionPlugin.java must exist');
const androidSecurePluginJava = fs.readFileSync(androidSecurePluginPath, 'utf8');
assert(androidSecurePluginJava.includes('AndroidKeyStore') && androidSecurePluginJava.includes('AES/GCM/NoPadding'), 'SecureSessionPlugin.java must use hardware-backed AndroidKeyStore with AES/GCM/NoPadding');
assert(androidSecurePluginJava.includes('getNoBackupFilesDir()'), 'SecureSessionPlugin.java must store encrypted session vault inside getNoBackupFilesDir() app sandbox');
assert(manifestXml.includes('android:allowBackup="false"') && manifestXml.includes('android:dataExtractionRules="@xml/data_extraction_rules"'), 'AndroidManifest.xml must disable backup and enforce data_extraction_rules');

// Verify iOS Keychain (ThisDeviceOnly) Plugin
const iosSecurePluginPath = path.join(iosDir, 'App/App/SecureSessionPlugin.swift');
assert(fs.existsSync(iosSecurePluginPath), 'iOS SecureSessionPlugin.swift must exist');
const iosSecurePluginSwift = fs.readFileSync(iosSecurePluginPath, 'utf8');
assert(iosSecurePluginSwift.includes('kSecAttrAccessibleWhenUnlockedThisDeviceOnly'), 'SecureSessionPlugin.swift must bind Keychain items to ThisDeviceOnly to prevent cloning');
assert(iosSecurePluginSwift.includes('identifierForVendor'), 'SecureSessionPlugin.swift must bind session payload to UIDevice.current.identifierForVendor');

// Verify Bridge & App Session Integration
assert(bridgeCode.includes('saveUserSession') && bridgeCode.includes('loadUserSession') && bridgeCode.includes('clearUserSession'), 'capacitor-bridge.js must implement Keychain/Sandbox session vault methods');
assert(bridgeCode.includes('AES-GCM') && bridgeCode.includes('SecureSession'), 'capacitor-bridge.js must integrate native SecureSession and WebCrypto AES-GCM sandbox encryption');
assert(appJs.includes('NativeMobileBridge.saveUserSession') && appJs.includes('NativeMobileBridge.loadUserSession'), 'public/app.js must persist and load user sessions via NativeMobileBridge');
assert(workflowYaml.includes('bundleRelease'), 'deploy.yml must build the production Play Store AAB (bundleRelease)');
assert(workflowYaml.includes('assembleDebug'), 'deploy.yml must build the Android hybrid APK');
assert(workflowYaml.includes('npx cap copy'), 'deploy.yml must sync web assets to Android and iOS projects');

console.log('✓ Native Mobile Bridge, File Export/Share Sheet, Back Button, Mobile OAuth & CI Build Pipeline verified');

// 5. Verify Brand Icons, Favicons, Splash Screens & Store Upload Artifacts (No Legacy OmkaarSSL Icons)
console.log('\nTest 5: Brand Icons, Favicons, Splash Screens & Play Store / App Store Artifacts');
const publicImagesDir = path.join(__dirname, '../public/images');
const legacyOmkaarFiles = fs.readdirSync(publicImagesDir).filter(f => f.toLowerCase().includes('omkaar'));
assert.strictEqual(legacyOmkaarFiles.length, 0, 'No legacy omkaarssl image files may remain in public/images/');

const requiredWebAssets = [
  'public/favicon.ico',
  'public/images/favicon-16x16.png',
  'public/images/favicon-32x32.png',
  'public/images/apple-touch-icon.png',
  'public/images/app-logo.png',
  'public/images/app-logo-header.png',
  'public/images/app-logo-watermark-7.png',
  'public/images/icon-192x192.png',
  'public/images/icon-512x512.png'
];
requiredWebAssets.forEach(relPath => {
  assert(fs.existsSync(path.join(__dirname, '..', relPath)), `Required web icon/asset missing: ${relPath}`);
});

const requiredStoreArtifacts = [
  'store-artifacts/google-play-store/SongSelector-release.aab',
  'store-artifacts/google-play-store/SongSelector-debug.apk',
  'store-artifacts/google-play-store/play-store-icon-512x512.png',
  'store-artifacts/google-play-store/feature-graphic-1024x500.png',
  'store-artifacts/google-play-store/phone-screenshot-1-1080x1920.png',
  'store-artifacts/google-play-store/phone-screenshot-2-1080x1920.png',
  'store-artifacts/google-play-store/tablet-7inch-screenshot-1200x1920.png',
  'store-artifacts/google-play-store/tablet-10inch-screenshot-1600x2560.png',
  'store-artifacts/apple-app-store/app-store-icon-1024x1024.png',
  'store-artifacts/apple-app-store/iphone-6.7-inch-screenshot-1-1290x2796.png',
  'store-artifacts/apple-app-store/iphone-6.7-inch-screenshot-2-1290x2796.png',
  'store-artifacts/apple-app-store/iphone-6.5-inch-screenshot-1242x2688.png',
  'store-artifacts/apple-app-store/ipad-pro-12.9-inch-screenshot-2048x2732.png'
];
requiredStoreArtifacts.forEach(relPath => {
  assert(fs.existsSync(path.join(__dirname, '..', relPath)), `Required store upload artifact missing: ${relPath}`);
});
console.log('✓ All Web, Android, iOS icons, favicons, splash screens & Play Store / App Store upload artifacts verified');

console.log('\n========================================');
console.log('ALL HYBRID MOBILE APP TESTS PASSED! (5/5)');
console.log('========================================');

