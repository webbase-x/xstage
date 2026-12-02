# X-Stage Karaoke — verified release status

Audit: 2026-12-03 (Asia/Bangkok). Baseline main: `d5b6342e40f29a4b17044a21266f6c4cc3fd3125`.
Scope: Karaoke PC, Web and Android TV/tablet only. This is a dated snapshot, not a release manifest. Check linked machine-readable feeds for later changes.

## Independent version and distribution channels

| Channel | Version / build | Verified status at audit | Authoritative metadata |
|---|---|---|---|
| PC source | 1.0.90 / 1090 | Imported source; not a stable release | [windows-pc/manifest.json](windows-pc/manifest.json) |
| PC unsigned preview | 1.0.90 / 1090 | Available according to published feed | [preview feed](downloads/windows-pc-preview-latest.json) |
| PC signed stable | 1.0.83 / 1083 (inactive feed identity) | Unavailable; no installer or SHA-256 advertised | [stable feed](downloads/windows-pc-latest.json) |
| WEB | 1.0.226 / 1226 | Current repository web source; no live private-library verification in this audit | [version.json](version.json) |
| Android TV/tablet sideload | 1.0.226 / 1226 | Test APK advertised; public test key, not production signing | [APK feed](downloads/android-tv-latest.json) |
| Android production | Not established | No verified production distribution in this audit | [Android build workflow](.github/workflows/build-android-tv.yml) |

Do not synchronize independent channel numbers by editing manifests. In particular,
`windows_build_verified: false` and `installer_published: false` remain conservative
stable-release flags. Windows CI has passed candidate builds, but that is not evidence of an Authenticode-signed stable release.

### Published artifact identities (from feeds, not an independent binary download)

- PC Preview source: `3a11998e61486683b3adb7bdb80feb6ee6bfe545`; SHA-256 `b60f97b481e132980025ae14ff963e10276bbcbe4d45a70751afd0e23fd8f41b`.
- Android test APK source: `f2e2196d0ef20a933427251fd1a603730a8b8d06`; SHA-256 `6d710f38ea2025c1898ade25b98789019f2f636e620a01221bdd2b91b033da16`.
- These artifacts do not contain every subsequent change on main. Do not infer a new binary release from successful CI or a merge.

## Observed engineering evidence

| PR / SHA | Evidence | Remaining |
|---|---|---|
| [#124](https://github.com/webbase-x/xstage/pull/124), merged at `c082f245` | [SQLite main CI](https://github.com/webbase-x/xstage/actions/runs/46973160501), [real Chromium E2E](https://github.com/webbase-x/xstage/actions/runs/46973160586), [Android build](https://github.com/webbase-x/xstage/actions/runs/46973160510) passed; 10 observed main push workflows succeeded | Physical playback not verified; no new release identity |
| [#125](https://github.com/webbase-x/xstage/pull/125), `edba5501` | [29 SQLite/Python integration tests](https://github.com/webbase-x/xstage/actions/runs/46973656873), [portable library](https://github.com/webbase-x/xstage/actions/runs/46973672003), [Windows installer](https://github.com/webbase-x/xstage/actions/runs/46973672001) passed | Merged at `cbd7bcf3`; cloud-only song IDs protected from stale PC exports; not complete two-way metadata merge |
| [#126](https://github.com/webbase-x/xstage/pull/126), `3e18308d` | [SQLite](https://github.com/webbase-x/xstage/actions/runs/46974796158), [Windows installer](https://github.com/webbase-x/xstage/actions/runs/46974811390), [Android build](https://github.com/webbase-x/xstage/actions/runs/46974811359) passed; PCM WAV round-trip and format classification | Merged at `d5b6342e`; timed same-stem JSON only; codec playback not certified |
| [#123](https://github.com/webbase-x/xstage/pull/123), `fbd72535` | [Windows installer](https://github.com/webbase-x/xstage/actions/runs/46974632831) and [SQLite](https://github.com/webbase-x/xstage/actions/runs/46974623293) passed | Merged at `5d5f2aea`; preview publication workflow repair, no new version or signed stable release |

After the merges, [main SQLite](https://github.com/webbase-x/xstage/actions/runs/46979737539), [Web regression](https://github.com/webbase-x/xstage/actions/runs/46979737753) and [Android build](https://github.com/webbase-x/xstage/actions/runs/46979737545) passed. [Combined Windows candidate](https://github.com/webbase-x/xstage/actions/runs/46979737607) is in progress at this audit. No new release has yet been published.

The three Windows candidate runs above include full regression, Tk GUI regression, installer compilation, silent install/installed runtime check, and Sigstore attestation/verification. They are PASS-CI, not physical hardware acceptance. Source-grep assertions are not equivalent to runtime behavior; preserve genuine SQLite, Chromium and installed-runtime tests.

## Security and delivery blockers

1. **Android public test key:** `android-tv/app/build.gradle` explicitly uses a repository-stored test keystore for the debug/sideload application ID (`com.webbasex.xstage.debug`). Its signing identity is public. Anyone with that key can sign an APK with the same application ID and signer. Hashes checked against a trusted feed help identify official bytes but do not make a public signing key private. Treat sideload as TEST, not production. Production release must use a private signing key managed outside git (GitHub Actions secrets or an appropriate signing service), a distinct production application ID, and verified signer/update identity. Do not silently switch the key for existing debug installations; a different signer is not an in-place update. Provide an explicit migration/backup path, and do not uninstall or delete user data automatically.
2. **Windows:** unsigned preview remains separate from a signed stable channel. Build provenance is not Authenticode signing. Do not mark stable available until the release gate, trusted signing, artifact verification and update path pass.
3. **Distribution size:** current main contains 507,367,808 bytes across 172 tracked entries under `downloads/` and `karaoke.htmldownloads/` (all projects, including duplicate compatibility files; not total git history or solely Karaoke). Future migration to Releases requires upload permission, verified checksums, and old-client URL compatibility. Do not delete existing download files or rewrite history in this documentation change.
4. **Google Picker API key:** verify website HTTP-referrer and API restrictions in Google Cloud Console; current restriction settings cannot be verified from repository source. Do not rotate credentials or modify cloud access without authorization.

## Remaining acceptance

The [P0–P6 roadmap](windows-pc/source/KARAOKE_PC_PRO_ROADMAP.md) records 3 of 27 formally accepted items and 24 outstanding at its last audit. This count is not a measure of code completion. Software fixes and simulation continue independently; defer physical-device-only tasks without declaring PASS.

- Windows physical QA: audio output with MIDI/SoundFont and PCM/compressed audio, queue, Thai lyrics, sleep/resume, ASIO/VST3 and display responsiveness; install/update and uninstall on a user device.
- Android physical QA: Google login, playback audio, QR/remote reconnect, remote search, update from the previous test build, and production migration when signing is available.
- Do not advertise Stable or bump a build only to reconcile documentation. Record exact source SHA, real test results and remaining release gates before any publication.
