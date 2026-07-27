# Local Development SSL Certificate

`yarn dev` serves the app over **HTTPS** on `https://localhost:8080`. It runs
[`generate-certs.mjs`](generate-certs.mjs) first, which creates `localhost.key`
and `localhost.crt` (signed by the county internal root CA) if they don't already
exist. `vite.config.ts` then picks that pair up automatically.

## Generate / regenerate the certificate

```bash
yarn certs            # generate if missing
yarn certs --force    # regenerate (e.g. after it expires)
```

Requirements:

- **OpenSSL** on your `PATH` (`openssl version` to check).
- Read access to the internal root CA. By default the script reads it from
  `\\file\it\SSLcertificates\internal-self-signed\internalca`, so you must be on
  the county network. To use a local copy instead, point `DEV_ROOT_CA_DIR` at a
  folder containing `rootCACert.pem` and `rootCAKey.pem`:

  ```powershell
  $env:DEV_ROOT_CA_DIR = "C:\path\to\ca"; yarn certs
  ```

Trust the county root CA in your OS/browser certificate store once and the dev
server will be trusted with no browser warnings. `localhost.key` / `localhost.crt`
are git-ignored — only the script and `domains.ext` (the Subject Alternative Name
list) are committed.

If the certificate can't be generated (off-network, no OpenSSL), `yarn dev` prints
a warning and falls back to plain HTTP so you can still work.

## What the script does

Equivalent manual OpenSSL steps, for reference:

```powershell
Copy-Item \\file\it\SSLcertificates\internal-self-signed\internalca\rootCACert.pem .
Copy-Item \\file\it\SSLcertificates\internal-self-signed\internalca\rootCAKey.pem .

openssl req -new -nodes -newkey rsa:2048 -keyout localhost.key -out localhost.csr -subj "/C=US/ST=MD/L=Oakland/O=DoTCom/CN=localhost.local"
openssl x509 -req -sha256 -days 1024 -in localhost.csr -CA rootCACert.pem -CAkey rootCAkey.pem -CAcreateserial -extfile domains.ext -out localhost.crt

rm rootCACert.pem
rm rootCAKey.pem
rm rootCACert.srl
rm localhost.csr
```
