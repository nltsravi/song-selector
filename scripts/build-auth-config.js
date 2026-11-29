/**
 * Script to read Authorized Users and Google OAuth Client ID from Git Secrets / Environment
 * and generate public/auth-config.js for the static Single Page Application.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const EMAIL_HASH_PREFIX = 'com.neolumina.songselector.auth.v1|';
const DOMAIN_HASH_PREFIX = 'com.neolumina.songselector.domain.v1|';
const CONFIG_SIG_PREFIX = 'com.neolumina.songselector.sig.v1|';

function sha256HexNode(input) {
  return crypto.createHash('sha256').update(String(input || ''), 'utf8').digest('hex');
}

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const content = fs.readFileSync(filePath, 'utf8');
  const env = {};
  content.split('\n').forEach(line => {
    line = line.trim();
    if (!line || line.startsWith('#')) return;
    const eqIdx = line.indexOf('=');
    if (eqIdx !== -1) {
      const key = line.substring(0, eqIdx).trim();
      let val = line.substring(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.substring(1, val.length - 1);
      }
      env[key] = val;
    }
  });
  return env;
}

function parseEmailList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  return String(raw)
    .split(/[,;\n\r\t]+/)
    .map(e => e.trim().toLowerCase())
    .filter(e => e.length > 0 && e.includes('@'));
}

function parseJsonEnv(raw) {
  if (!raw || typeof raw !== 'string') return {};
  try {
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) {
    return {};
  }
}

function main() {
  const envPath = path.join(__dirname, '../.env');
  const fileEnv = parseEnvFile(envPath);
  const ghVars = parseJsonEnv(process.env.GITHUB_VARS_JSON);
  const ghSecrets = parseJsonEnv(process.env.GITHUB_SECRETS_JSON);

  // 1. Read Google Client ID from Git Secrets / Variables / Process Env or .env
  const googleClientId = (
    process.env.GOOGLE_CLIENT_ID ||
    process.env.CLIENT_ID ||
    ghVars.GOOGLE_CLIENT_ID ||
    ghSecrets.GOOGLE_CLIENT_ID ||
    ghVars.CLIENT_ID ||
    ghSecrets.CLIENT_ID ||
    fileEnv.GOOGLE_CLIENT_ID ||
    fileEnv.CLIENT_ID ||
    ''
  ).trim();

  // 2. Read and merge Authorized Email IDs from all Git Variables, Secrets, Process Env, and .env
  const emailSources = [
    process.env.AUTHORIZED_EMAIL_IDS,
    process.env.GH_VAR_AUTHORIZED_EMAIL_IDS,
    process.env.GH_SECRET_AUTHORIZED_EMAIL_IDS,
    ghVars.AUTHORIZED_EMAIL_IDS,
    ghSecrets.AUTHORIZED_EMAIL_IDS,
    process.env.AUTHORIZED_USERS,
    process.env.GH_VAR_AUTHORIZED_USERS,
    process.env.GH_SECRET_AUTHORIZED_USERS,
    ghVars.AUTHORIZED_USERS,
    ghSecrets.AUTHORIZED_USERS,
    process.env.AUTHORIZED_EMAILS,
    process.env.GH_VAR_AUTHORIZED_EMAILS,
    process.env.GH_SECRET_AUTHORIZED_EMAILS,
    ghVars.AUTHORIZED_EMAILS,
    ghSecrets.AUTHORIZED_EMAILS,
    process.env.GIT_SECRET_AUTHORIZED_EMAILS,
    ghVars.GIT_SECRET_AUTHORIZED_EMAILS,
    ghSecrets.GIT_SECRET_AUTHORIZED_EMAILS,
    fileEnv.AUTHORIZED_EMAIL_IDS,
    fileEnv.AUTHORIZED_USERS,
    fileEnv.AUTHORIZED_EMAILS,
    fileEnv.GIT_SECRET_AUTHORIZED_EMAILS,
    'ravijshankar@gmail.com, ravi@neolumina.in, sarah@tirwin.in'
  ].filter(Boolean);
  const rawEmails = emailSources.join(', ');

  const rawDomains = (
    process.env.ALLOWED_DOMAIN ||
    process.env.ALLOWED_DOMAINS ||
    ghVars.ALLOWED_DOMAIN ||
    ghSecrets.ALLOWED_DOMAIN ||
    ghVars.ALLOWED_DOMAINS ||
    ghSecrets.ALLOWED_DOMAINS ||
    fileEnv.ALLOWED_DOMAIN ||
    fileEnv.ALLOWED_DOMAINS ||
    'tirwin.in'
  );

  const authorizedEmails = Array.from(new Set(parseEmailList(rawEmails)));
  const allowedDomains = Array.from(new Set(
    String(rawDomains)
      .split(/[,;\n\r\t]+/)
      .map(d => d.trim().toLowerCase())
      .filter(d => d.length > 0)
  ));

  const now = new Date();
  const pad2 = (n) => String(n).padStart(2, '0');
  const pad3 = (n) => String(n).padStart(3, '0');
  const buildNumber =
    String(now.getFullYear()) +
    pad2(now.getMonth() + 1) +
    pad2(now.getDate()) +
    pad2(now.getHours()) +
    pad2(now.getMinutes()) +
    pad2(now.getSeconds()) +
    pad3(now.getMilliseconds());

  const generatedAt = now.toISOString();
  const authorizedEmailHashes = authorizedEmails.map(email => sha256HexNode(EMAIL_HASH_PREFIX + email));
  const allowedDomainHashes = allowedDomains.map(domain => sha256HexNode(DOMAIN_HASH_PREFIX + domain));
  const canonicalPayload = [
    buildNumber,
    generatedAt,
    authorizedEmails.join(','),
    authorizedEmailHashes.join(','),
    allowedDomains.join(','),
    'true'
  ].join('|');
  const configSignature = sha256HexNode(CONFIG_SIG_PREFIX + canonicalPayload);

  const authConfig = {
    GOOGLE_CLIENT_ID: googleClientId,
    AUTHORIZED_EMAIL_IDS: authorizedEmails.join(', '),
    AUTHORIZED_USERS: authorizedEmails.join(', '),
    AUTHORIZED_EMAILS: authorizedEmails,
    AUTHORIZED_EMAIL_HASHES: authorizedEmailHashes,
    ALLOWED_DOMAINS: allowedDomains,
    ALLOWED_DOMAIN_HASHES: allowedDomainHashes,
    REQUIRE_AUTHORIZATION: true,
    BUILD_NUMBER: buildNumber,
    GENERATED_AT: generatedAt,
    REMOTE_AUTH_CONFIG_URL: 'https://nltsravi.github.io/song-selector/auth-config.json',
    CONFIG_SIGNATURE: configSignature
  };

  const jsContent = `/**
 * Google OAuth 2.0 & Authorized Users Configuration
 * Auto-generated from Git Secret / Environment Variables
 * Run 'node scripts/build-auth-config.js' to update.
 */
window.AUTH_CONFIG = Object.freeze(${JSON.stringify(authConfig, null, 2)});
`;

  const publicJsPath = path.join(__dirname, '../public/auth-config.js');
  fs.writeFileSync(publicJsPath, jsContent, 'utf8');
  console.log(`Wrote ${publicJsPath}`);

  const publicJsonPath = path.join(__dirname, '../public/auth-config.json');
  fs.writeFileSync(publicJsonPath, JSON.stringify(authConfig, null, 2), 'utf8');
  console.log(`Wrote ${publicJsonPath}`);

  // Update footer build number in all public HTML files
  const htmlFiles = ['index.html', '404.html', 'about.html', 'contact.html', 'terms.html', 'privacy.html'];
  htmlFiles.forEach((file) => {
    const filePath = path.join(__dirname, '../public', file);
    if (fs.existsSync(filePath)) {
      const html = fs.readFileSync(filePath, 'utf8');
      const updated = html.replace(
        /<div class="footer-build-number" id="app-build-number">[^<]*<\/div>/g,
        `<div class="footer-build-number" id="app-build-number">${buildNumber}</div>`
      );
      if (updated !== html) {
        fs.writeFileSync(filePath, updated, 'utf8');
      }
    }
  });

  console.log('Build Number (yyyymmddhhmmssms):', buildNumber);
  console.log('Authorized Users Count:', authorizedEmails.length);
  console.log('Authorized Emails:', authorizedEmails.join(', '));
  console.log('Allowed Domains:', allowedDomains.join(', '));
  console.log('Google Client ID Configured:', googleClientId ? 'Yes' : 'Not configured (Development mode)');
}

main();

