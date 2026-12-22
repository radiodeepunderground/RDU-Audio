# RDU Audio · 0.1.0-beta.1-installer.13

[Français](GUIDE.md) · [Overview](README.md) · [Test results](VALIDATION.en.md)

**Private off-air test station only.** Installation and rollback interrupt the station. This beta does not upgrade an existing installation. Use a separate fixture. Measurements for installer.9 are historical results.

## Updates

From installer.13 onwards, open **Updates** to see the installed version, select **Check now** or enable daily checks in this browser. Automatic checks are off by default. While the console is visible, the browser checks the 30 most recent public GitHub releases, including betas, and compares versions locally. A link appears for newer releases. The controls and audio remain available if the check fails.

GitHub receives a browser request including the IP address and site origin. No cookies, station names, settings or audio are included. The preference and automatic result are stored locally. AzuraCast itself needs no internet access. Nothing installs automatically. Export your presets and use a fresh private station. Keep the previous launcher for rollback.

For earlier releases or an offline console, choose **Watch → Custom → Releases** on [GitHub](https://github.com/radiodeepunderground/RDU-Audio) or use [the Atom feed](https://github.com/radiodeepunderground/RDU-Audio/releases.atom).

## Requirements

- Existing private Linux test host with Bash, Python 3.10+, local Docker Compose v2, tar and sha256sum. Use a trusted writable Compose directory outside Git. Allow disk space for a full cold backup. Pause updates and concurrent edits.
- One unprivileged service named `web`, restart disabled, named data volumes, network mode `none` or `bridge` with loopback-only ports. Use the original local AzuraCast image with g++, LADSPA headers, PHP, Python and Liquidsoap. Arrange private HTTPS access separately.
- One running station (ID 1), one super administrator, public page and API disabled. Icecast, Liquidsoap, shared encoders and a default AutoDJ MP3 mount are required. No live DJ, pending restart, custom processing, plugins or occupied pre-broadcast section.
- Prepare private HTTPS access separately. Arrange a tunnel in network mode `none`. The assistant does not publish ports, configure DNS or issue certificates.

## Guided installation

In an interactive terminal on the Docker host, use `bash rdu.sh --lang en --help` to see the available commands. The option `--lang en` or `--lang fr` takes precedence over `RDU_LANG`, then `LC_ALL`, `LC_MESSAGES` and `LANG`. French locales select French. All other locales select English. This preference is independent of the console.

The command below follows `main`. To keep this version, use the [standalone launcher](GUIDE.en.md#standalone-launcher) from the installer.13 pre-release.

### From GitHub

After backing up, run this command on the Linux host with `curl`. Review [install.sh](https://github.com/radiodeepunderground/RDU-Audio/blob/main/install.sh) on the main branch first. The initial download must complete before Bash runs it. The script then verifies the standalone launcher against a SHA-256 digest from the same repository before starting it.

```bash
(rdu=$(curl -qfsSL --proto '=https' https://raw.githubusercontent.com/radiodeepunderground/RDU-Audio/main/install.sh) && RDU_LANG=en bash -c "$rdu")
```

To check without installing, add ` -- check` after `"$rdu"` before the closing parenthesis. The script retains this version’s launcher for subsequent checks and rollback. It refuses modified files and symbolic links. Running the same version again checks the installation without upgrading it.

```bash
bash "$HOME/RDU-Audio-Lite-v0.1.0-beta.1-installer.13/rdu.sh" --lang en check
```

**RDU Audio OFF** means AzuraCast’s built-in processing is enabled. The generated signal chain omits RDU and the console refuses commands. To use RDU, set AutoDJ audio processing to **None**, save, restart AutoDJ and refresh the console. Saved RDU processing may resume. Pending changes lock the controls. The guard cannot identify every custom Liquidsoap effect.

### Standalone launcher

Put `rdu.sh` and `rdu.sh.sha256` from the same build in an empty directory. Verify the checksum source through a trusted channel. The launcher includes all sources and downloads no code.

```bash
sha256sum -c rdu.sh.sha256 && bash rdu.sh --lang en check && bash rdu.sh --lang en install
```

### Source archive and Git checkout

Run `sha256sum -c RDU-Audio-0.1.0-beta.1-installer.13.zip.sha256` before extracting the archive. Open the extracted directory. The short root launcher requires the surrounding files. For a Git checkout, verify that the revision contains installer.13 in the guide and in both version banners.

```bash
bash rdu.sh --lang en check && bash rdu.sh --lang en install
```

### Confirmation and checks

With no action the launcher runs a check. If several containers appear, select the number of the **original** web container. To specify a name, append it to the action, for example `bash rdu.sh --lang en check CONTAINER`. Avoid the temporary RDU container.

Verify the station, account and MP3. Enter the private HTTPS host without a path. Type the exact container name to authorize the interruption. Press Enter at confirmation to cancel.

The assistant builds in a networkless container, prepares a separate Compose service, stops the original, verifies a cold backup, starts the copy on the same volumes and inserts RDU before encoding if native processing is disabled. It then displays the URL. **Keep the original stopped. Never run both services on the same volumes.** Repeating `install` checks the active copy without restarting it. Reinstalling after rollback can recall saved processing. Keep the private directory.

## Console

Open **Broadcasting → RDU audio processing** with the detected account. The console follows the dashboard or browser language on first use. **FR / EN** saves your selection when local storage is available. The separate window uses the browser language in the absence of a saved preference. Changing language keeps settings and output intact. Brands, saved names, technical keys and units retain their spelling.

The banner shows **Lite · v0.1.0-beta.1-installer.13** or **RDU Lite · v0.1.0-beta.1-installer.13** in the separate window. The DSP number in a `.rdu` file identifies its processor. **Full screen** keeps the selection. Escape restores navigation.

With native processing disabled on a fresh installation, check **No processing**. Use **Meters only** or **Play** at low volume. Select a panel, click **Activate** and confirm. Check **AutoDJ output**. The selected processor is saved. Activating Sillon also saves the selected settings. Use **Save for startup** to keep subsequent changes. The draft and personal presets are separate. Bypass remains temporary.

**Before reactivating Deep**, check gain and limiter status in the confirmation dialog. Temporary edits remain in memory during the same session, including after switching to Sillon or No processing. The preview shows what Deep will use. If another console changes the settings, refresh the station. Restarting recalls saved settings or defaults.

The console checks engine activity and saves the route before requesting the audio switch. A failed write leaves output unchanged. If confirmation is lost after the write, refresh the station before trying again.

| Console state | Action |
| --- | --- |
| Deep disabled | Select Deep Diastema. Click **Activate** and confirm to switch AutoDJ. Opening the panel alone preserves the current output. |
| Deep active, controls locked | Click **Unlock controls**. After an external change check the new values first. |
| Engine offline | Wait for reconnection and check the station. Frozen values are read-only. |
| Gold dials without locks | Drag vertically or use arrow keys. Double-click to restore the initial value. **Lock controls** prevents edits while keeping processing active. |

**AzuraCast session.** After an upgrade reopen the console from the dashboard. If the session expires, sign in again and check the current output. Rejected commands are never replayed automatically.

## Preset files

The receiving station needs a compatible plugin and preset management permissions.

- **Sillon 89** · Choose **Export .rdu**, then select displayed settings, draft or a preset inside the dialog. Browsing that list leaves live output unchanged. Enter a name and click **Download .rdu**.
- **Deep Diastema** · Save temporary settings first. Open **My presets**, select a preset and use **Export .rdu**. Legacy JSON remains available.
- **Import** · Choose **Import .rdu** or **Import .rdu / JSON**. Check the destination and suggested name, then confirm. Existing entries, live output, draft and startup are preserved. Recall the new preset to hear it. Sillon’s main preset selector applies immediately when active.
- **Privacy** · The name, optional author and description are readable. Keep sensitive data out of these fields.

RDU format 1 contains named parameters and excludes bypass. It accepts Sillon 89 0.1.0 (17 values) and Deep Diastema 0.10.0 (34 values, schema 7). Missing engines, incompatible versions and out-of-range values are rejected. Older banks remain readable. Imported metadata adds an optional field. Back up the bank and check metadata support before downgrading.

**Verify a transfer.** Import one file for each processor and export both under their original names. Compare using `cmp` or SHA-256. Import again accepting the suffix `(2)`. Check both originals and copies. Compare a copy against its own reference export because names are part of the data.

### Deep Diastema chain

In **Smart** or **Expert**, click a module to switch it off and click again to restore it. Gold means active. Use Tab, then Space or Enter. Buttons are unavailable in preview, global bypass or when locked.

**INPUT** resets input gain to 0 dB. **TONE**, **SPACE** and **DYNAMICS** use the VST3 neutral settings and preserve output gain. Adjusting a neutralized dial restores its group and applies the new value. **LIMITER** and **RESTORE** share the Expert switches. Disabling the limiter removes peak protection.

The first four groups keep their previous values in the page. Restore them before leaving, reloading or recalling a preset if you want to keep those settings. Saving for startup stores current values, including neutralized values.

## Live metering

With **Play** or **Meters only**, **MP3 output** bars in both processors display decoded left and right peaks before volume control. Deep’s spectrum, stereo image and correlation follow the same return. The player VU uses integration and peak hold, so the bars can move differently.

Gain reduction (GR), internal Sillon levels and momentary and short-term LUFS use actual DSP reports. The browser selects the nearest reading to the audio being monitored. **GR ~2.80 s estimated** is the initial delay. Allow about 20 to 30 seconds for Sillon on varied material. A repetitive rhythm may take over a minute.

- **Measured** indicates agreement between comparisons. Sillon checks two separate time windows before accepting a large change.
- **Held** keeps the last reliable delay until new evidence is available. Gain reduction continues to update.
- A dash means unavailable, including startup and interruptions. The console never infers gain reduction from MP3 level.

PCM and TP lamps, maximum dBTP and integrated loudness remain live pre-encoding readings. Stopping playback returns all displays to live DSP metering. Graphs run locally without a second connection, recording or signal changes.

## Sillon 89 · DSP 2

**GR** displays gain reduction in dB. Prism, Leveler and Modulation show the largest net cut applied to a band in each measured block. Positive gain is excluded. Output GR tracks the limiter alone, independently of manual gain. The bar stops at 12 dB and the numeric display continues beyond it. Zero means no measurable cut to one decimal place. A dash means inactive, bypassed or unavailable. Never add the four readings.

Check the proposed settings before activation. **Punch** interacts with Density, **Recovery** with Level and **Relief** with Focus. Saved settings remain compatible. The −6 to −2 dBTP ceiling applies to processed PCM. Bypass returns the delayed input after a fade without limiting. Start at low volume.

## Deep Diastema · DSP 1

- **GR Comp dB** shows the greatest reduction across the three bands after parallel mixing. **GR Lim dB** shows limiter reduction. These instantaneous readings can stay at zero and should never be added.
- **Ceiling** applies to reconstructed PCM peaks with the limiter active. Detection uses two filters, one at 8×. At 0 ms the engine keeps a short safety ramp over a few samples. The fixed delay remains unchanged. Check decoded MP3 peaks separately.
- **Restore** targets short clipped peaks. **De-Clip** sets the maximum reconstruction height with a smooth transition, up to 25% of plateau height at 100%. **Mix** blends linearly. Zero on either control passes the stage input through. Saved values remain intact. Intermediate Restore settings can change the sound.

## Advanced installation

From extracted sources, find the original web container using `docker ps -a`. Replace `CONTAINER` and `studio.invalid`. Check the requirements. The Python commands use the same assistant. The `--yes` option directly confirms the interruption. The guided launcher refuses this option.

```bash
python3 tools/install.py --lang en check CONTAINER &&
python3 tools/install.py --lang en install CONTAINER --host studio.invalid --yes
```

For advanced rollback restore the initial AutoDJ settings and, if RDU is available, confirm **No processing**.

```bash
python3 tools/install.py --lang en rollback CONTAINER --yes
```

### Rollback and emergency recovery

For a GitHub installation, first run `cd "$HOME/RDU-Audio-Lite-v0.1.0-beta.1-installer.13"`.

The Compose project’s hidden `.rdu-audio-…` directory holds the private installation directory, cold backup and configuration. Keep them confidential and outside the repository. Export current `.rdu` presets and back up recent settings separately because the initial archive predates later imports.

| Situation | Action |
| --- | --- |
| Lite is running | Restore and apply the original AutoDJ settings. If RDU is available, confirm **No processing**. Run `bash rdu.sh --lang en check CONTAINER` and `bash rdu.sh --lang en rollback CONTAINER` using the original name. Confirm the interruption. The assistant checks the graph, removes RDU, stops the copy and starts the original. |
| Installation interrupted or AutoDJ unavailable | Keep the original stopped. Run `bash rdu.sh --lang en rollback CONTAINER` with the matching launcher. Recovery checks the graph through PHP and the database. It may restart the copy to verify and detach RDU before starting the original. If verification fails, do not force a restart. |
| The copy cannot start | Use the cold backup on separate volumes as described below. |
| Graph or mounts differ | Stop and compare configurations. Preserve any concurrent changes. |

**Offline restoration.** The assistant creates the backup during installation. Archive recovery is manual.

1. Locate the private directory of the correct installation. Run `sha256sum -c SHA256SUMS` there and stop on failure.
2. Prepare an isolated project with the saved image and configuration. Assign a new empty volume to each destination. Check archive paths and resolved mounts before extraction.
3. Restore `volumes.tar.gz` offline, preserving permissions and ownership. Never extract onto an active station. Compare restored data with the archive before starting the copy.
4. Verify the station, database, Liquidsoap graph without RDU and Icecast streams. Import newer presets only into a compatible installation.

### Measuring Liquidsoap load

Start with one test instance on the host. Check both streams and record the time of each `we must catchup` message. Examine CPU load during the first four seconds of each minute. A one-minute average can hide this peak.

The [four-hour test](VALIDATION.en.md#four-hour-endurance) passed all 242 probe checks with 355 clock warnings. In the [comparison](VALIDATION.en.md#liquidsoap-comparison), the count over 30 minutes fell from 45 to zero after eight other fixtures were paused. The main station kept running. These results depend on that host’s load.

**No processing** sends the direct signal to the encoders while both engines keep running for transitions. To isolate the cost of the module, compare an equivalent station without the LADSPA insertion using the same source and bit rates.

## Try it in a disposable lab

Use a separate Linux test machine with Docker, Bash, Python 3, a C++20 compiler and LADSPA development headers. The following test starts a new, networkless AzuraCast with silent audio. It creates temporary users and station data, tests the HTTPS controls, then stops the container. It leaves the stopped container and its volumes in the disposable lab. No existing instance is used. Use a user with Docker access. Keep the build directory private.

```bash
docker pull ghcr.io/azuracast/azuracast:0.24.1
bash tools/lab.sh
```

## How it works

The single LADSPA module keeps both engines warm on the same stereo input. Sillon 89 includes five switchable processing stages and a permanently enabled output protector. Deep Diastema uses the server DSP with independent input and output gains. Both paths and the dry signal have the same fixed delay of 60 samples plus 10 ms rounded to whole samples. The selector interpolates between aligned paths over 10 ms. Running both paths costs CPU even in dry mode.

| Path | Controls | Behavior |
| --- | --- | --- |
| Sillon 89 | 12 continuous controls, 5 stage switches and temporary bypass | Live changes on the active path. Maximum ceiling setting of −2 dBTP. |
| Deep Diastema | 35 controls including bypass, with six chain buttons | Live controls become available when the engine confirms Deep is active. Lock controls to prevent accidental edits. Expert mode exposes all groups. |
| Dry | No processor | Delayed stereo input. No output limiting. |

Selecting a panel only changes the editor. Switching the output requires a preview and confirmation. A successful switch saves the selected path. Activating Sillon also saves the chosen frame. Subsequent edits remain temporary until **Save for startup**. The personal bank and draft are separate. Temporary bypass cannot be saved. Some controls depend on their parent stage, for example loudness target requires auto gain and headroom. The player reads the configured same-origin MP3 mount. Metering it starts a stream connection. It may lag behind DSP readings.

## Stage for a private test station

The beta targets station ID **1**, a single HTTPS host, a single authorized super administrator, AutoDJ Liquidsoap and an existing MP3 mount. Use a new test instance with no other audio extension or processor. Verify permissions, ID, slug, domain and MP3 path first. Back up the Compose configuration, database, station data and current Liquidsoap settings. A local LADSPA ID is used, so check for collisions. Build on a compatible Linux architecture and libc. Example values below are placeholders.

```bash
bash tools/build-linux.sh test studio.invalid 1 test.mp3
```

The command prints the path to a private kit in `build/`. Its arguments are the station slug, HTTPS host without scheme, user ID and MP3 mount name without a leading slash. It writes the following artifacts without changing the station.

| Kit entry | Destination |
| --- | --- |
| `plugin/` | Read-only bind mount at `/var/azuracast/www/plugins/rdu-beta` |
| `rdubeta.so` | Read-only bind mount at `/usr/lib/ladspa/rdubeta.so` |
| `processor.liq` | One line for the pre-broadcast custom section, after crossfade and before encoding |
| `SHA256SUMS` | Verify from the kit directory with `sha256sum -c SHA256SUMS` |

1. Keep the kit outside the container in a durable, private location. Add the two mounts to the web service in a Compose override. Preserve all existing mounts. Check the effective Compose configuration before recreating the test web container.
2. In the station's persistent `config` directory, create `.rdu-beta` with mode 0700 owned by the AzuraCast account. Verify that Liquidsoap and PHP run under that UID. Do not copy this directory into Git.
3. Check `liquidsoap -h ladspa.rdubeta` in the container. Use shared encoders and disable other processing for this test. Insert `# RDU Audio Lite - managed` exactly once in the station's pre-broadcast section. Validate the generated graph and restart the test AutoDJ. Confirm the socket and both audio channels.
4. Reload the dashboard. Verify the station, account and output before enabling a processor. Verify the selected mount, presets and startup recall. The direct authorized view is `/deep-diastema/station/1/rack`.

**Rollback.** Select dry and confirm it. Remove only the RDU marker comment, validate the restored graph, restart the test AutoDJ and verify the outputs before removing the two mounts. Preserve the settings directory. After an AzuraCast upgrade check mounts, UID, menu, session, graph, audio and recall again. A plugin interface or markup change can require an adaptation.

## Development

The full offline suite needs Bash, C++20, PHP CLI with sockets, intl and mbstring, Python 3, Node.js, npm and FFmpeg with MP3 support. Linux needs LADSPA headers. The browser test uses installed Chrome on macOS and Playwright Chromium on Linux.

```bash
npm ci --ignore-scripts
# On Linux with Chromium dependencies installed
npx --no-install playwright install chromium
bash tools/verify.sh
bash tools/sanitize.sh
```

The engine-only command is `bash tools/verify.sh --engine-only`. Packaging uses the Git index. Review it, stage only intended sources, then run `python3 tools/pack.py`. The packer also writes the standalone Bash installer and checksums to `build/`. Compare or replace both files in `dist/` together after rebuilding. They are excluded from the embedded archive. Update the version and SHA-256 in `install.sh`, also excluded, then run `python3 tests/github.py` from the Git checkout to test both commands offline. Do not distribute kit bindings, generated credentials, databases, station archives or compiled SDK files.

## License

The [GNU General Public License, version 3 only](LICENSE-DEEP) (`GPL-3.0-only`) applies to all RDU Audio Lite code, including both processors, the console, the LADSPA module, the installer and the tests. The license text retains its original file name. External dependencies retain their own licenses. AzuraCast, Liquidsoap, the LADSPA SDK and the Steinberg SDK are not bundled.
