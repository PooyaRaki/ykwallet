# Verify a release

Every release of `yksafe` is built and published by the [release workflow](../.github/workflows/release.yml) from a
`v<version>` tag of this repository. The bundle is not minified and ships with its source map, so what you run reads
like the source. There are three ways to check that the copy you installed is that build. Each one is independent of
the others.

## 1. npm provenance

npm records which repository, workflow and commit built each version, and signs that record.

```sh
mkdir yksafe-check && cd yksafe-check
npm init --yes > /dev/null
npm install yksafe
npm audit signatures
```

`npm audit signatures` must report `yksafe` among the packages with a verified registry signature and a verified
attestation. `npm view yksafe --json` shows the attestation link; it names this repository and `release.yml`.

## 2. Checksums from the GitHub release

Each GitHub release has `SHA256SUMS`, with the SHA-256 of `dist/yksafe.js`, `dist/pcsc-worker.js`, any other
`dist/*.js` file and the tarball `yksafe.tgz`. Compare them with your installed copy:

```sh
cd "$(npm root --global)/yksafe"
curl -fsSL https://github.com/PooyaRaki/yubikey-safe-signer/releases/download/v<version>/SHA256SUMS -o /tmp/SHA256SUMS
grep ' dist/' /tmp/SHA256SUMS | sha256sum -c
```

To check the tarball itself, download `yksafe.tgz` from the same release and run `sha256sum -c` on its line.

The `package.json` in the tarball is the one in the repository without the fields only a clone uses (`scripts`,
`devDependencies`, `resolutions`, `packageManager` and `imports`): the [pack action](../.github/actions/pack/action.yml)
removes them. Everything else in it, and every file in `dist/`, is as built.

## 3. Rebuild from the tag

The build is reproducible: the same tag gives the same bytes. Rebuild it and compare with the release:

```sh
git clone https://github.com/PooyaRaki/yubikey-safe-signer.git
cd yubikey-safe-signer
git checkout v<version>
yarn install --immutable
yarn build
sha256sum dist/*.js
```

The sums must match the `dist/` lines of `SHA256SUMS`. You need the Node version in `.node-version` and Yarn through
Corepack, as [development.md](development.md) describes.
