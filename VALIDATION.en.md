# RDU Audio Lite · installer.13

[Français](VALIDATION.md) · [Guide](GUIDE.en.md) · [Overview](README.md)

## Installer.13 · reproducible checks

The FIR test compares both filters to scalar calculations, including recovery from silence. Browser tests simulate GitHub releases, network failure and language changes. The endurance results below refer to earlier versions. See the GitHub release for this build’s results.

## Installer.12 · local checks

- The 32 assistant tests simulate Docker. They cover a lost reply after attachment, recovery with a stopped copy and unavailable AutoDJ, and refusal to restore a changed graph. The 14 terminal scenarios use simulated downloads.
- The inactive Deep preview shows temporary +6 dB output with the limiter off. Reactivation matches that preview. The test checks startup recall after restart and rejection of an obsolete confirmation.
- Engine tests simulate failed writes on activation and removal, then verify recovery. Chrome exercises the console and AutoDJ lock with intercepted requests.
- At 44.1 and 48 kHz the [protection test](tests/protection.py) measures FFmpeg 8× reconstructed PCM from the first sample of limiter activation or ceiling reduction. On a quarter-rate signal with 0, 3 or 10 ms lookahead, the highest observed peak was −6.256 dBTP for a −6 dBTP setting.

## Installer.12 · Two hours on AzuraCast on 21 December 2026

The launcher installed Lite on a fresh private station with no external network or published ports. It verified the cold backup. A second check detected the installation without restarting services. AzuraCast 0.24.1 and Liquidsoap 2.4.6 processed synthetic pink noise at 44.1 kHz.

| Processor | One-minute checks | Mean / maximum CPU | Liquidsoap catch-ups |
| --- | --- | --- | --- |
| Sillon 89 | 60 of 60 | 21.32% / 23.63% | 0 |
| Deep Diastema · RDU Signature Deep Punch | 60 of 60 | 21.60% / 23.68% | 0 |

Both MP3 outputs, 256 and 128 kbit/s, decoded continuously with no errors or full seconds of silence detected. DSP counters advanced at every check. The station returned to unprocessed output with the original banks and startup files intact. Liquidsoap, Icecast and PHP-FPM kept their process identities.

CPU covers the entire container including the decoders. One core equals 100%. The maximum is a one-minute average. Liquidsoap resident memory grew by 824 KiB. Only the embedded documentation changed after this trial.

**Limits** — The off-air test used synthetic audio with ICY metadata disabled. It cannot rule out brief glitches or establish listening quality. Live AutoDJ failure recovery and uninstallation remain unverified for this version. The sections below cover earlier releases.

## Installer.10 · AzuraCast 0.24.1 test on 21 December 2026

On a fresh private station with no published ports, the French launcher verified a cold backup and installed a single LADSPA insertion. Running it again in English preserved the running processes. Guided rollback in English restored the original configuration.

Chrome checks covered both languages in the embedded and separate consoles, full screen and simulated mobile widths. Tests covered language persistence, MP3 metering, access rights, CSRF protection, 17 Sillon controls and bypass, all 35 Deep values and six modules. The `.rdu` and JSON exchanges preserved settings. Bank and startup file hashes survived a restart. Fourteen invalid file or bank operations were rejected.

Both 44.1 kHz stereo MP3 outputs at 128 and 256 kbit/s yielded 88,200 frames each with a nonzero signal over two seconds. **The station plays fixed synthetic noise with no music playlist.** AzuraCast times out waiting for the next track after about 100 seconds. The same warning occurred on the original station without Lite. These checks do not cover actual song transitions, endurance of this build or listening quality.

## Separate endurance test on installer.9

On 20–21 December 2026, Sillon 89 ran for 12 hours and Deep Diastema for 6 hours with synthetic input. All 1,080 samples showed zero Liquidsoap catch-ups, no decoding errors and no full second with a silent channel. The requested stop at 18 hours restored direct output. The original 24-hour schedule was shortened.

## Local checks of the bilingual installer.10 build

Offline tests on macOS used Chrome, PHP and a C++ test host with synthetic signals. The browser intercepted requests. Assistant tests simulated Docker and the station.

- Both languages were exercised in the console, including all six chain buttons, tooltips, channels, decimal separators and language changes during MP3 monitoring. Chain controls fit the tested widths of 320, 390, 768 and 1,400 pixels.
- After a language change, a simulated HTTP 503 hides stale library values. Refresh restores the correct language. The engine retains its values without adjustment requests during a language change.
- The 18 assistant tests cover both languages, confirmation, rejection paths, repeated execution and rollback. The bilingual catalog covers 17 station diagnostics.
- The local suites checked 17 Sillon controls and bypass, all 35 Deep parameters, file exchange, transitions, synchronization, memory checks, four sample rates and eight block sizes.

The following results apply to the stated builds. Historical control names and log messages are retained.

---

# RDU Audio 0.1.0-beta.1 · Test history for 19–20 December 2026

**Isolated private stations only.** The beta includes a Linux module and an AzuraCast extension with two processors and a direct path. Station configurations and recordings are excluded.

[Installation](#lite-installer9) · [Dials](#deep-dial-locks) · [Presets](#installer9-preset-transfers) · [Logs](#installer9-logs) · [Endurance](#four-hour-endurance) · [Load](#liquidsoap-comparison) · [Recovery](#recovery-and-guided-rollback) · [Guide](GUIDE.en.md)

Endurance, recovery and load tests used revision 833ff40. Documentation changes affect the standalone launcher checksum. Use the checksum from the same revision as the download.

## Lite installer.9

**Two standalone installations passed on 20 December 2026.** The latest used a fresh download of the [installer.9 documentation ZIP](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.9). Each test transferred only `rdu.sh` and `rdu.sh.sha256` to an empty directory. Source ZIP and Git clone tests last ran on installer.7.

| Check | Latest · [39a14ee](https://github.com/radiodeepunderground/RDU-Audio/commit/39a14ee5a8eb9ed522270ebf26248505fd823b6f) | First · [1d32fda](https://github.com/radiodeepunderground/RDU-Audio/commit/1d32fda49f413c83c541ee24b075084440b5f0d2) |
| --- | --- | --- |
| Source | `RDU-Audio-Lite-installer.9-docs.zip` | Individual prerelease files |
| Script size | 831,787 bytes | 829,681 bytes |
| Verified cold backup | 5,003,326 bytes | 5,007,275 bytes |
| Install and restart | Passed | Passed |

Both used AzuraCast 0.24.1 on Linux x86-64, Docker Compose, Liquidsoap 2.4.6 and Icecast. Each station had a fresh database, ten dedicated volumes, offline pink noise and two active Icecast sources before installation. No previous RDU module, extension or settings were present.

| Stage | Observation |
| --- | --- |
| Download | SHA-256 verified before and after transfer. All 96 embedded files matched published sources. |
| Installation | Preflight, offline build and cold backup verification passed. All 18 plugin files matched. Original container stayed stopped. |
| First access | One dashboard entry, **No processing** and empty personal banks. |
| AutoDJ | 17 Sillon controls plus bypass and 35 Deep controls verified. Returned to dry output. |
| Repeated execution | `install` then `check` preserved PHP-FPM, AutoDJ and Icecast processes, banks and startup settings. |
| Intentional restart | Bank and startup hashes unchanged. Both 44.1 kHz stereo MP3 streams at 128 and 256 kbit/s produced 88,200 decoded frames each in two seconds. |

Chrome showed `Lite · v0.1.0-beta.1-installer.9` embedded and `RDU Lite · v0.1.0-beta.1-installer.9` separately before and after restart. Checks covered French, English, all three selections, native full screen and 390 and 360 px desktop windows.

**Tested script SHA-256 checksums**

- Latest, `39a14ee` · `f8bd807c6888333c75327455614783617ff55d281e8cc678bc872922a823133e`
- First, `1d32fda` · `80916c2c99dbf83924e154b2620a372e803fbd2097003bd146b3d5685376f096`

The [public beta ZIP](https://github.com/radiodeepunderground/RDU-Audio/releases/download/v0.1.0-beta.1-installer.9/RDU-Audio-Lite-installer.9-public.zip) includes the public guide. `RDU-Audio-Lite-installer.9-docs-2.zip` retains the previous results. Only the README, guide and report changed in those embedded archives after 39a14ee. AzuraCast tests apply to the two hashes above. See the [standalone guide](GUIDE.en.md#standalone-launcher).

## Deep dial locks

| State | Chrome observations |
| --- | --- |
| Disabled | Six Smart locks visible even at 390 px. The latest run showed six locks on each of six Expert tabs, covering 34 distinct controls with overlaps. Both languages pointed to **Activate**. Opening the panel preserved output. |
| Active, manually locked | Six locks and **Unlock controls**. Dragging Warmth and double-clicking Clarity sent no changes in either locked state. |
| Active, unlocked | Six dials available. AutoDJ confirmed Warmth from 45 to 47% and Clarity from 48 to 50%. Both needles moved 5.4°. |
| Reset | Double-clicking each restored all 35 initial readings. Returned to **No processing** with banks unchanged. All six locks remained after restart. |

See [console controls](GUIDE.en.md#console).

## Installer.9 preset transfers

1. Import one preset per processor into empty banks and re-export. Values and metadata were retained including a new Deep name chosen on import.
2. Suffix `(2)` preserved the originals. All four imports preserved output, draft, session, revision and startup. Four latest exports matched installer.8 and the first installer.9 byte for byte.
3. The console blocked VZ and Quadran. The API rejected all 14 duplicate, stale, incompatible and out-of-range cases without bank or revision changes.
4. After deliberate changes, AutoDJ restored 17/17 Sillon and 34/34 Deep settings before and after restart. Bypass is excluded. Both originals and copies persisted. Re-exported copies remained identical.

## Installer.9 logs

| Log | Latest · 39a14ee | First · 1d32fda |
| --- | --- | --- |
| Liquidsoap | 4 consecutive catch-ups of 0.26, 0.83, 1.42 and 2.08 s | 8 catch-ups from 0.20 to 0.57 s |
| Icecast | 6 HTTP 400s, then 200 after 13, 12 and 14 s across starts | 6 HTTP 400s, then 200 after 12, 13 and 14 s |
| AzuraCast | 13 `No track to update` messages | 14 `No track to update` messages |

At each of three starts on both fixtures, `/admin/listclients` preceded both source connections. Two of six 400s on each fixture preceded Lite installation. No fatal PHP errors, HTTP 5xx or RDU errors appeared in the reviewed Docker logs.

Counts use each station’s Liquidsoap log. Docker showed only five of eight catch-ups in the first test. Shared host load was uncontrolled. These readings cannot attribute delays to Lite or identify audible interruptions. The final temporary fixture stopped cleanly. The 19 other monitored containers retained their processes.

These functional checks do not measure installer.9 endurance or listening quality. The following sections preserve earlier results.

## Version display in installer.8

Before and after restart, AzuraCast showed `Lite · v0.1.0-beta.1-installer.8` embedded and `RDU Lite · v0.1.0-beta.1-installer.8` separately. Language changes and viewing three panels preserved **No processing** without audio commands.

| Chrome view | Language | Browser width |
| --- | --- | --- |
| Embedded Sillon 89 | French | 1,440 px |
| Deep Diastema embedded and full screen | English | 1,440 px |
| Embedded dry path | French | 390 px |
| Separate console | French then English | 1,150 then 360 px |

Chrome on Mac simulated mobile widths. Additional local checks ranged from 320 to 1,130 pixels. Local tests covered navigation, both processors, `.rdu` files and eight installer checks. Packaging rejected mismatched guide or banner versions. Preset format was unchanged.

## Standalone installation on 20 December

The two [installer.8 prerelease assets](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.8) at [8795b72](https://github.com/radiodeepunderground/RDU-Audio/commit/8795b72680a1544aa2f1f11cae36c3fbd6268c45) installed successfully. Four imports passed. Both originals and copies survived restart. Each export matched across eight installations.

The original 826,805-byte `rdu.sh` had SHA-256 `4acce8cd6199907b90ed0a83a6a5607c78519f0f5f75ccd228bb50daaae01353`. The documentation build followed that test. Only three documents changed in its archive. Pair each download with its own `rdu.sh.sha256`.

### Download through first startup

Each of four fixtures used fresh AzuraCast 0.24.1 on Linux x86-64 with Docker Compose 2.4.1, Liquidsoap 2.4.6, Icecast, ten fresh volumes, no network and no exposed ports. The database was empty before creating the private station and two accounts. No RDU banks or extension existed.

Only `rdu.sh` and its checksum went into an empty directory. SHA-256 passed before and after transfer. The installer.8 embedded archive matched the attached ZIP. After `bash rdu.sh check`, `bash rdu.sh install` requested container selection and confirmation.

| Check | Installer.8 · 8795b72 | [Installer.7 · 749bfdb](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.7) | [Repository · 56c512a](https://github.com/radiodeepunderground/RDU-Audio/tree/56c512a2f503d4cdc0e1abae7ced19bfe22c9e03/dist) | [Repository · 2db75d4](https://github.com/radiodeepunderground/RDU-Audio/tree/2db75d4ecfa8d9f5da007ade88320c3ca431c9b5/dist) |
| --- | --- | --- | --- | --- |
| Script bytes | 826,805 | 825,199 | 824,365 | 822,325 |
| Cold backup bytes verified | 4,999,191 | 5,001,363 | 5,001,104 | 7,439,526 |
| Source of two imported presets | `749bfdb` | `56c512a` | `2db75d4` | `833ff40` |
| Installations compared including fixture | 8 | 7 | 6 | 5 |
| Time to HTTP 200 on both starts | 15 then 12 s | 13 then 12 s | 12 then 13 s | 13 then 11 s |
| Liquidsoap catch-ups under shared load | 5 from 0.20 to 0.96 s | 2 at 0.20 and 0.38 s | 6 from 0.20 to 0.35 s | 2 at 0.20 and 0.36 s |

Previous launcher SHA-256 checksums

- `749bfdb` · `dd72de55dc37c99601621362ac801cdc3b2c86242d149cdca10a17ed7cc37836`
- `56c512a` · `ae59002a2ecc32db73889015b64d1edea145c3da55c3103a9212283e8bf708d3`
- `2db75d4` · `7a4cb0301bccc30a8408b90cdf87baf0b649dae0d28e0abe15839ff627a034e5`

All 96 embedded files matched each revision. Guided installation built offline and verified the backup. All 18 plugin files matched. Of 21 Linux kit files, only `plugin/rack.html`, `plugin/rack.js` and `plugin/workspace.html` changed between installer.7 and installer.8. The DSP binary hash was unchanged. Lite had two read-only mounts and one LADSPA insertion. Repeating `install` and `check` retained PHP-FPM, AutoDJ and Icecast process IDs.

### Presets and AutoDJ recall

| Step on 8795b72 | Observation |
| --- | --- |
| Empty banks | One RDU 1 file per processor. Two HTTP 200 responses. Names, authors, descriptions and values retained on export. Bypass excluded. |
| New session | Two more HTTP 200 responses. Suggested `(2)` names preserved originals. All four imports preserved live output, draft, session, revision and startup. |
| Eight installations | All four files matched seven earlier installations from GitHub ZIP, SSH clone and five standalone launchers byte for byte. |
| Expected rejections | UI blocked VZ and Quadran. Server rejected 14 cases with four HTTP 409 and ten HTTP 422 responses. Banks and revisions remained unchanged. |
| Lite restart | Both bank and startup file hashes unchanged. Two entries per bank. After reconnection, re-exported copies matched earlier downloads. |
| Separate recall | From deliberately different settings, AutoDJ recalled 17/17 Sillon and 34/34 Deep values before and after restart, bypass off. Dry output confirmed. |

The Neutral-derived Deep preset disabled limiting for this technical check only. The included probe also checked concurrent sessions, permissions, CSRF rejection and all 53 controls including bypasses.

### Streams and logs

On 44.1 kHz stereo pink noise, each 256 and 128 kbit/s MP3 stream yielded 88,200 stereo frames in two seconds with finite, non-silent output. No RDU errors, fatal PHP errors or HTTP 5xx responses were found.

- Icecast returned four HTTP 400s on `/admin/listclients` before both sources connected at each of two starts. Subsequent requests returned 200.
- AzuraCast logged 13 `No track to update` messages during listener statistics updates with no current title. Noise was injected without a catalog. History with actual titles remains unverified.
- Liquidsoap logged five catch-ups of 0.20, 0.29, 0.20, 0.61 and 0.96 s while other fixtures ran. These do not identify a processor as the cause.

No listening, repeat endurance or recovery test was included.

## Four-hour endurance

**242 of 242 checks passed** on [833ff40](https://github.com/radiodeepunderground/RDU-Audio/commit/833ff409f6048d6cf80df726bbc10c065ff7ea00) on 19–20 December 2026. AzuraCast 0.24.1 with Liquidsoap 2.4.6 processed 44.1 kHz stereo pink noise. Each phase sampled every minute including endpoints. Decoder overlap at the processor change is excluded.

| Measurement | Sillon 89 | Deep Diastema |
| --- | ---: | ---: |
| Processing duration | 7,200.02 s | 7,200.14 s |
| Passing samples | 121/121 | 121/121 |
| Decoded time per MP3 stream | 7,200 s | 7,200 s |
| Longest gap between one-second blocks at 256 then 128 kbit/s | 1.98 and 2.07 s | 2.42 and 2.74 s |
| Mean container CPU including probes, one core | 19.91% | 19.87% |
| Maximum observed container memory | 971.4 MiB | 968.9 MiB |
| Liquidsoap catch-ups | 179 | 176 |
| Maximum reported delay | 1.27 s | 1.44 s |

Both streams decoded for 14,400 seconds each. No decoder stopped during its window. No all-zero one-second channel, stalled DSP counter or monitored restart occurred. All 5,062 Icecast requests returned HTTP 200. Output returned to **No processing**. Both banks and both startup files retained their hashes.

The 355 catch-ups clustered in the first four seconds of 197 minutes. Median delay was 0.22 s and 15 warnings reached at least one second. Block intervals include buffering and probe work. Continuous decoding cannot exclude brief audible interruptions.

The planned duration was shortened to two hours per processor. The first probe was intentionally stopped after switching to Deep, logging `REVIEW` and exit 130. The second returned `PASS` and 0. Liquidsoap resident memory grew by 860 KiB in four hours. A slow leak cannot be excluded. No listening test or 24-hour qualification was performed.

## Liquidsoap comparison

**No catch-ups in 30 minutes with a single test fixture active.** On 20 December 2026 two runs used the same Lite station, 44.1 kHz stereo pink noise and 256 and 128 kbit/s outputs. The main station kept running. Five cycles of two minutes per mode provided ten minutes per mode per run. The 30 intervals were paired by position within each ten-minute cycle.

| Output | Warnings with nine | Warnings with one | CPU wait with nine | CPU wait with one |
| --- | ---: | ---: | ---: | ---: |
| No processing | 14 | 0 | 1,700 ms | 45 ms |
| Sillon 89 | 14 | 0 | 1,729 ms | 49 ms |
| Deep Diastema | 17 | 0 | 1,715 ms | 43 ms |

CPU wait measures cumulative ready time while the Liquidsoap clock thread waits for a CPU. Values average the first four seconds of each minute. Liquidsoap delay and audible dropout duration are separate measures.

- Nine fixtures produced 45 warnings over 24 minutes, eight minutes per mode, peaking at 0.95 s. Three additional Deep warnings cannot rank the engines.
- After pausing eight copies, host load in these windows fell from 66.59% to 11.25%. Mean wait fell from 1,714.74 to 45.76 ms, down 97.3%. Both decreased in all 30 pairs. Both runs showed `azuracast:sync:run` each minute.
- Restarting the copies brought seven warnings over four of the next five minutes, peaking at 1.00 s. This short interval includes restart load.

Each MP3 decoded for 1,800 seconds per run. All 638 single-fixture Icecast responses returned 200. Lite services did not restart and no bank or startup changes persisted.

### Control without the module

The [audio loop](plugins/ladspa/console.hpp) still computes both paths in dry mode. A separate ten-minute simultaneous comparison used the same image and pink noise for both stations.

| Measurement | Plain AzuraCast | Lite dry |
| --- | ---: | ---: |
| Catch-ups | 0 | 23 |
| Minutes with warnings | 0/10 | 9/10 |
| Maximum reported delay | None | 1.26 s |
| Off-peak clock thread CPU, one core | 3.34% | 8.77% |
| Mean CPU wait at minute boundaries | 0.85 s | 1.97 s |

Off-peak windows ran from 15 to 5 seconds before each minute. The control had just restarted and logged an AutoDJ initialization timeout without a playlist. The control file looped and all four streams kept decoding.

On this host simultaneous load spikes dominated. The module also used some CPU headroom. These checks neither establish a station limit nor isolate each task’s contribution. Reproduce with one fixture first, then compare with a module-free station under equivalent load.

## Lite · three GitHub installations

**Three out of three installations passed** with [0.1.0-beta.1-installer.7 · c302521](https://github.com/radiodeepunderground/RDU-Audio/commit/c30252116b3c6fb206b300cddec102f8b888b4a6). On 19 December 2026 each method used fresh AzuraCast 0.24.1 on separate volumes on the same x86-64 Linux host. Each station accepted four `.rdu` imports and retained its banks after restart.

| Method | First installation inputs | Result |
| --- | --- | --- |
| GitHub ZIP | Extracted archive and root launcher | Passed, 98 files verified |
| Git clone on host | SSH clone of `main` and root launcher | Passed, clean tree at same revision as ZIP |
| Standalone download | Only `dist/rdu.sh` and `dist/rdu.sh.sha256` in an empty directory | Passed, checksum and 96 embedded files verified |

The repository was private at test time. The first HTTPS clone failed before download because the host lacked GitHub authentication. The SSH clone used a temporary read-only key revoked after transfer.

Use the [guided installation](GUIDE.en.md#guided-installation) with that historical revision to reproduce the test. The tested script SHA-256 was `3c945edad9bf327cee10ba80fde16c1caea6a72be05fbb3882251bc63d7f576e`. Verify current downloads with the checksum file from their own revision.

### Checks on each station

- Docker Compose 2.4.1, Liquidsoap 2.4.6 and Icecast. A private station ran 44.1 kHz stereo pink noise without initial RDU banks or plugins and without published ports.
- Preflight, guided installation, offline compilation and cold backup checks passed. All 18 plugin files matched sources. The three kit manifests were identical. The graph contained one LADSPA insertion.
- A second `install` detected the active installation without restarting AutoDJ or Icecast. The [integration probe](tests/azuracast/probe.py) checked permissions, simultaneous sessions, invalid CSRF rejection and all 53 AutoDJ controls including bypasses.

### Import, export and recall of .rdu presets

Both initial files came from the full rack. The ZIP station imported them and exported files to the clone station. The clone’s exports then went to the standalone station. On first Deep import, the reserved factory name `Neutral` became `Échange · Deep`. Only the name changed.

| Check on each station | Result |
| --- | --- |
| Empty banks | Two HTTP 200 responses. Output, audio revision, draft and startup unchanged. |
| Reimport in new session | Two HTTP 200 responses. Suffix `(2)` preserved originals. |
| Export both presets and both copies | All four files matched both other stations byte for byte. Names, authors, descriptions, versions and values preserved. Bypass excluded. |
| Lite restart and reconnection | Bank and startup SHA-256 unchanged. Both re-exported copies matched pre-restart files. |
| Recall after deliberately changing Body then Warmth | Sillon 17/17 and Deep 34/34 restored. Deep bypass read separately as zero. Returned to **No processing** with banks intact. |

The interface blocked VZ and Quadran. All 14 server rejection cases per station preserved banks and revisions. Forced duplicates and stale revisions returned HTTP 409. Incompatible file or DSP versions, other processors, added bypass and invalid ceilings returned 422.

### Startup, streams and limitations

Four Icecast HTTP 400s per fixture came from `/admin/listclients` before both sources connected on two starts. Listener requests returned 200 within 11 to 15 seconds. Valid imports all returned 200. No RDU errors or fatal PHP errors were found.

The 256 and 128 kbit/s MP3 outputs each provided 88,200 decoded stereo frames in two seconds. These synthetic tests excluded listening, migration and public streaming. Endurance and recovery were separate tests.

## Recovery and guided rollback

On 19 December 2026 the standalone launcher at [833ff40](https://github.com/radiodeepunderground/RDU-Audio/commit/833ff409f6048d6cf80df726bbc10c065ff7ea00) ran on an isolated station. Its SHA-256 was `4355804de995d3fa8ecc8248d5f9a8dc7239ccec19dfa102a55f2c4b12973380`.

- **Offline emergency recovery.** After verifying `SHA256SUMS`, the 7,439,346-byte archive was extracted to ten new empty volumes. All 326 entries matched before startup. The database, station, control signal and original Liquidsoap graph without RDU were recovered. This backup predates preset imports.
- **Guided rollback after a simulated incident.** After installation on the restored copy and one import per engine, the Lite copy was stopped. The launcher refused rollback with code 1 and `Start the test candidate before rollback`. After restarting just Lite, checking and confirming dry output, `rollback` exited 0 with state `restored`. The original graph and both bank hashes were verified. Bank files stayed on the volumes after removing the interface.
- After each recovery, both 256 and 128 kbit/s MP3 outputs delivered 88,200 stereo frames in two seconds of synthetic testing.

The [recovery procedure](GUIDE.en.md#rollback-and-emergency-recovery) uses files produced by the launcher. Archive recovery remains manual. Verify each target station backup before relying on it.

## First console opening

RDU initializes CSRF protection in the authorized administrator’s session when AzuraCast loads the dashboard. The console and editor reuse the value. The server verifies session, permissions, origin and token on every command. Rejected commands are never resent automatically.

The [integration test](tests/azuracast/probe.py) opens two views in parallel after login on a fresh dry fixture. It checks matching protection, first preview, invalid token rejection and unchanged output. This isolated integration fixture is separate from the offline suite.

## Deep Diastema chain

The [browser test](tests/ui.cjs) checks six buttons in Smart and Expert, keyboard controls, independent recall of two groups, locking, bypass and reset. The 35-parameter format and audio processing stayed unchanged.

On private AzuraCast, the engine confirmed 12 commands for six off/on cycles. All 35 parameters were read after each click. Temporary values, banks and startup settings returned to their initial state. This test updated the web view without restarting and did not verify a fresh Linux installation or listening quality.

## Private UI 4 · Sillon 89 alignment

The [alignment test](tests/sync.cjs) challenges a false 7.4 s match with a stable 0.84 s delay. It checks delay hold during repetition, continued GR updates and session reset. Sillon retains up to 30 s of numeric readings. Changes over 240 ms require confirmation on two disjoint recent windows. After 15 s without confirmation the last delay is marked held. Reporting cadence and playback hardware limit precision.

## Private UI 3 · synchronization

The [alignment test](tests/sync.cjs) simulates 1.56 and 4.12 s delays, uniform input and periodic patterns. It verifies selection of real readings and invalidation on interruption or session change. The [browser test](tests/ui.cjs) checks both output channels against decoded peaks, GR display, one stream connection and DSP fallback.

The delay range is 0–8 s in 40 ms steps. Deep reports roughly every 350 ms plus request time and Sillon every 400 ms. Maximum error after alignment was 200 ms on a synthetic 400 ms clock. This excludes acoustic device latency.

## Additional tests and earlier builds

The [local browser test](tests/preset-files.cjs) covers downloads, reimport, metadata and rejection. The original eight assistant checks simulated Docker. All three installation methods also ran on real isolated Linux instances.

Installer.6 passed standalone removal and reinstallation on AzuraCast 0.24.1 under Linux x86-64. Installer.7 guided rollback is documented above. Standalone reinstallation after that rollback remains unverified.

## Guided launcher · installer.2

The [assistant test](tests/installer.py) exercises discovery, selection, public ports, invalid hosts, automatic confirmation rejection, cancellation, installation, repeat execution and rollback. Docker and the station are simulated. The two panels were captured in Chrome on the local PHP and C++ fixture with synthetic MP3 noise independent of the test engine signal.

Installer.1 passed installation, repeat execution, removal and reinstallation on private AzuraCast 0.24.1 under Linux x86-64. A later standalone test used installer.7.

## Private UI 2 · RDU identity

The banner displays the RDU monogram and adds RESONANCE DYNAMICS UNIT above 1,040 px. The full name remains in the title and on Sillon 89. The LADSPA ID and `rdubeta` label remained unchanged. Only the maker field changed in the descriptor.

Local Mac checks used Chrome and PHP. The [loader test](tests/abi.cpp) checks maker and ID. The [browser test](tests/ui.cjs) checks the logo at five widths, Sillon’s 17 controls and bypass, Deep’s 35 controls and dry return. UI 2 testing was local only.

## Private UI 1 · display

The [browser test](tests/ui.cjs) uses two independent synthetic noises encoded in memory as MP3. It checks distinct local frames with 96 bands and a 41 × 41 grid, correlation, a single connection, meters-only mode, DSP fallback and both processors.

At 60 Hz with meters only, Chrome drew approximately 60 frames/s on each Deep graph and the player and 56 on Sillon bars, animated between readings. Machine, window and motion preferences affect these rates. They measure neither acoustic latency nor report frequency. Network intervals were unchanged.

## Private DSP 2 · Sillon 89

The [limiter](sillon/peak.hpp) combines 4× and 8× interpolation with 32 and 128 coefficients. Both engines use [peak_fir.hpp](dsp_core/peak_fir.hpp) for coefficients. Two successive windows track peaks in transit. Reduction can release after a large peak followed by a smaller overload. Delay, ceiling control and stored settings remained unchanged.

- [Level tests](tests/effects.cpp) used plateaus at 44.1, 48, 96 and 192 kHz. All four indicators were checked against predicted gains and measured signal, including recovery after overload and bypass.
- [Peak tests](tests/peaks.py) used synthetic inputs and two FFmpeg measurements at −2, −4 and −6 dBTP. Additional checks at 44.1 and 48 kHz, −2 dBTP ceiling, covered 300 full-band renders at −6 dB gain, factory settings and limiter only. No overshoot was observed. Coverage excludes all possible signals, fast changes and codecs.
- [API](tests/api.cjs) and [panel](tests/ui.cjs) checks covered twelve peaks and four separate reductions. Older responses remain readable without GR values.

## Private DSP 1

Beta 1 measurements follow. DSP 1 retained Deep delays and the 35-parameter format and added these tests.

- [Gain reduction](tests/web_meters.cpp) and [reader](tests/reader-test.php) covered compression only, limiting only and legacy frames.
- [Peak tests](tests/peaks.py) measured the louder channel of linked deterministic stereo noise at 44.1 and 48 kHz with 0, 3 and 10 ms lookahead. At a requested −2.7 dBTP all six readings were at most −3.1 dBTP with FFmpeg EBU and −3.141 dBTP with SWR 8×. These results cover settled limiter PCM only. Transitions, bypass and codecs remain separate.
- [Restore](tests/restore.cpp) covered clipped peaks, clean signals, block sizes and 50% mixing. RMS error against the synthetic pre-clipping reference dropped by 8.82 to 9.63 dB across 44.1 to 192 kHz in this test.

## From control to signal

| Check | Result and scope |
| --- | --- |
| [DSP effect](tests/effects.cpp) | All 53 controls affected deterministic signals with suitable stimuli. Difference threshold 10⁻⁷. |
| [Interface](tests/ui.cjs) | 17 Sillon controls plus bypass and 35 Deep controls including bypass. Browser commands went to PHP and the C++ engine confirmed revisions. AzuraCast session simulated. |
| [Sessions](tests/api.cjs) | Stale revisions, duplicate names, invalid bounds, preview, startup memory, two restarts and dry return. |
| [Transport](tests/driver.php) | Unix SOCK_SEQPACKET on Linux. Standard input/output with the same parser on Mac. |
| [Menu](tests/menu-test.cjs) | Single entry, navigation, native full screen, in-window fallback, Escape and station return. |
| [Output and latency](tests/abi.cpp) | Dynamic loading, in-place dry at 44.1, 48, 96 and 192 kHz. Delay of 501 samples at 44.1 kHz and 540 at 48 kHz. |
| [Numeric matrix](tests/effects.cpp) | 44.1, 48, 88.2, 96 and 192 kHz. Impulse, NaN, infinity, both channels, bypass and block sizes 1, 7, 64, 127, 512, 1,024 and 4,096. |
| [Load](tests/rt.cpp) | 30 synthetic seconds per rate, alternating blocks of 127 and 1,024. 487 switch requests across four rates. Callback allocations tracked via operator new. |
| [Sanitizers](tools/sanitize.sh) | AddressSanitizer and UndefinedBehaviorSanitizer on the numeric matrix and effect tests. |
| [Display](tests/ui.cjs) | 1,920, 1,280, 1,024, 768 and 390 px, FR/EN, retained panel after full screen, simulated MP3 noise, meters and session end. |

LUFS target requires automatic gain and headroom. Initial levels saturated the control or required no correction. Mid-level noise produced a maximum difference of 0.02297 between two targets. Disabling automatic gain gradually releases correction. Sillon output protection is fixed on and its switch remains locked. Bypass time-aligns the direct signal.

## Linux ARM64 integration

Ubuntu 24.04 ARM64 ran on four virtual CPUs with 4 GiB. AzuraCast used network mode `none`. The [temporary station](tests/azuracast/fixture.php) used silence and two MP3 encoders. The [probe](tests/azuracast/probe.py) used a real loopback HTTPS server without personal data.

| Step | Observation |
| --- | --- |
| AzuraCast 0.24.1, Liquidsoap 2.4.6 | LADSPA detected and inserted once. 53 commands confirmed. Dry → Sillon 89 → Deep Diastema → dry. |
| Container recreation | Both read-only mounts and both startup hashes retained. Full cycle repeated. |
| Migration to 9c93f17, Liquidsoap 2.4.7 | Exit 0, two hashes unchanged, full HTTPS cycle repeated. |
| Rebuilding from the index | The [lab launcher](tools/lab.sh) retested 0.24.1 with initial umask 077. Startup, controls and outputs checked. |

AutoDJ and Icecast process IDs remained unchanged through switches in every cycle. The probe read 512 bytes per output before and after. Guest, viewer, invalid token and wrong-page frame attempts were denied. Browser menu checks use a local template. The probe checks the actual owner page for the extension.

## Computation

A synthetic Linux ARM64 run measured 33.21× real time at 44.1 kHz, 29.53× at 48 kHz, 14.56× at 96 kHz and 7.44× at 192 kHz. Maximum observed sample amplitude was 0.95. These readings describe one fixture with both engines active. They do not guarantee hosting load, encoded peaks, worst callback time or listening quality.

## Before any on-air use

- Verify the local LADSPA ID `5391458` and check for collisions on every host.
- Complete a continuous 24-hour qualification and test recovery of the target station on separate volumes.
- Listen at matched levels with authorized material, check mono and measure peaks after the intended codecs. Silence tests routing and engine responses. Signal tests are separate.
- Verify the chosen MP3 return and interface on the target version. Retest after route or menu changes.

[Back to the guide](GUIDE.en.md)
