# Verify a release

Every release of `ykwallet` is built and published by the [release workflow](../.github/workflows/release.yml) from a
`v<version>` tag of this repository. The bundle is not minified and ships with its source map, so what you run reads
like the source. It holds the code of its dependencies too, in the `dist/npm-*.js` files, at the versions `yarn.lock`
pins; `dist/sbom.cdx.json` lists them, and a scanner that reads CycloneDX files can check that list. There are four ways to check that the copy you installed is that build. Each one is independent of
the others. Check again after `ykwallet update`: npm installs a release without checking who built it.

## 1. npm provenance

npm records which repository, workflow and commit built each version, and signs that record.

```sh
mkdir ykwallet-check && cd ykwallet-check
npm init --yes > /dev/null
npm install ykwallet
npm audit signatures
```

`npm audit signatures` must report `ykwallet` among the packages with a verified registry signature and a verified
attestation. `npm view ykwallet --json` shows the attestation link; it names this repository and `release.yml`.

## 2. GitHub build attestation

The release workflow signs a build provenance attestation for the tarball and for every script and package list in `dist/`, with its own
workflow identity, before it publishes anything. Check your installed bundle against it with the GitHub CLI:

```sh
cd "$(npm root --global)/ykwallet"
for file in dist/*.js dist/*.txt dist/*.json dist/bin/*.js dist/share/*/*/*; do
  gh attestation verify "$file" --repo PooyaRaki/ykwallet \
    --signer-workflow PooyaRaki/ykwallet/.github/workflows/release.yml
done
```

Each file must verify. The same command checks a downloaded `ykwallet.tgz`.

## 3. Checksums from the GitHub release

Each GitHub release has `SHA256SUMS`, with the SHA-256 of the `ykwallet` command `dist/bin/ykwallet.js`, the bundle it loads
(`dist/ykwallet.js`, `dist/pcsc-worker.js` and any other `dist/*.js` file), the licenses and the list of the bundled
dependencies (`dist/THIRD-PARTY-NOTICES.txt` and `dist/sbom.cdx.json`), the zsh and bash completion scripts under
`dist/share/`, and the tarball `ykwallet.tgz`.
Compare them with your installed copy:

```sh
cd "$(npm root --global)/ykwallet"
curl -fsSL https://github.com/PooyaRaki/ykwallet/releases/download/v<version>/SHA256SUMS -o /tmp/SHA256SUMS
grep ' dist/' /tmp/SHA256SUMS | sha256sum -c
```

To check the tarball itself, download `ykwallet.tgz` from the same release and run `sha256sum -c` on its line.

The `package.json` in the tarball is the one in the repository without the fields only a clone uses (`scripts`,
`dependencies`, `devDependencies`, `resolutions`, `packageManager` and `imports`): the [pack action](../.github/actions/pack/action.yml)
removes them. Everything else in it, and every file in `dist/`, is as built.

## 4. Rebuild from the tag

The build is reproducible: the same tag gives the same bytes. Rebuild it and compare with the release:

```sh
git clone https://github.com/PooyaRaki/ykwallet.git
cd ykwallet
git checkout v<version>
yarn install --immutable
yarn build
sha256sum dist/*.js dist/*.txt dist/*.json dist/bin/*.js dist/share/*/*/*
```

The sums must match the `dist/` lines of `SHA256SUMS`. You need the Node version in `.node-version` and Yarn through
Corepack, as [development.md](development.md) describes.
