#!/usr/bin/env node
// Generate a locally-trusted TLS certificate for the Vite dev server.
//
// Produces dev/localhost.key + dev/localhost.crt, signed by the county internal
// self-signed root CA so browsers that already trust that root serve the dev
// server over https://localhost without warnings. `vite.config.ts` picks the
// pair up automatically. Requires `openssl` on PATH and read access to the root
// CA (a network share by default — override with the DEV_ROOT_CA_DIR env var).
//
// Usage:
//   node dev/generate-certs.mjs           generate only if missing (fails loudly on error)
//   node dev/generate-certs.mjs --force   always regenerate
//   node dev/generate-certs.mjs --soft    warn instead of failing (used by `yarn dev`)

import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'

const devDir = path.dirname(fileURLToPath(import.meta.url))
const argv = new Set(process.argv.slice(2))
const force = argv.has('--force')
const soft = argv.has('--soft')

const KEY = path.join(devDir, 'localhost.key')
const CRT = path.join(devDir, 'localhost.crt')
const CSR = path.join(devDir, 'localhost.csr')
const EXT = path.join(devDir, 'domains.ext')
const CA_CERT = path.join(devDir, 'rootCACert.pem')
const CA_KEY = path.join(devDir, 'rootCAKey.pem')
const CA_SRL = path.join(devDir, 'rootCACert.srl')

// The root CA lives on the IT file share; override for an offline/local copy.
const caDir =
  process.env.DEV_ROOT_CA_DIR || '\\\\file\\it\\SSLcertificates\\internal-self-signed\\internalca'

const SUBJECT = '/C=US/ST=MD/L=Oakland/O=DoTCom/CN=localhost.local'

function fail(message) {
  if (soft) {
    console.warn(`\n[certs] ${message}`)
    console.warn(
      '[certs] Starting the dev server on HTTP for now. Run `yarn certs` on the county network to enable HTTPS.\n'
    )
    process.exit(0)
  }
  console.error(`\n[certs] ${message}\n`)
  process.exit(1)
}

function cleanup() {
  for (const f of [CA_CERT, CA_KEY, CSR, CA_SRL]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }
}

// Already generated — nothing to do unless the caller forces a refresh.
if (!force && fs.existsSync(KEY) && fs.existsSync(CRT)) {
  console.log('[certs] dev/localhost.crt already present — skipping (`yarn certs --force` to regenerate).')
  process.exit(0)
}

// openssl must be on PATH.
try {
  execFileSync('openssl', ['version'], { stdio: 'ignore' })
} catch {
  fail(
    'openssl was not found on PATH. Install it (e.g. `winget install ShiningLight.OpenSSL.Light`) and retry.'
  )
}

// domains.ext is committed alongside this script; recreate a default if it went missing.
if (!fs.existsSync(EXT)) {
  fs.writeFileSync(
    EXT,
    [
      'authorityKeyIdentifier=keyid,issuer',
      'basicConstraints=CA:FALSE',
      'keyUsage=digitalSignature,nonRepudiation,keyEncipherment,dataEncipherment',
      'subjectAltName=@alt_names',
      '',
      '[alt_names]',
      'DNS.1=localhost',
      'DNS.2=localhost.local',
      'IP.1=127.0.0.1',
      'IP.2=::1',
      '',
    ].join('\n')
  )
}

// Pull the root CA cert + key from the share (or DEV_ROOT_CA_DIR) into dev/ as temp files.
try {
  fs.copyFileSync(path.join(caDir, 'rootCACert.pem'), CA_CERT)
  fs.copyFileSync(path.join(caDir, 'rootCAKey.pem'), CA_KEY)
} catch (err) {
  fail(
    `Could not read the internal root CA from ${caDir}\n` +
      '        Connect to the county network, or set DEV_ROOT_CA_DIR to a local copy of the CA, then retry.\n' +
      `        (${err.message})`
  )
}

try {
  console.log('[certs] Generating dev/localhost.key and a certificate signing request...')
  execFileSync(
    'openssl',
    ['req', '-new', '-nodes', '-newkey', 'rsa:2048', '-keyout', KEY, '-out', CSR, '-subj', SUBJECT],
    { cwd: devDir, stdio: 'inherit' }
  )

  console.log('[certs] Signing dev/localhost.crt with the internal root CA...')
  execFileSync(
    'openssl',
    [
      'x509', '-req', '-sha256', '-days', '1024',
      '-in', CSR,
      '-CA', CA_CERT, '-CAkey', CA_KEY,
      '-CAcreateserial', '-CAserial', CA_SRL,
      '-extfile', EXT,
      '-out', CRT,
    ],
    { cwd: devDir, stdio: 'inherit' }
  )
} catch (err) {
  cleanup()
  fail(`openssl failed to generate the certificate.\n        (${err.message})`)
}

cleanup()
console.log(
  '[certs] Done — dev/localhost.crt + dev/localhost.key ready. `yarn dev` will serve HTTPS on https://localhost.'
)
