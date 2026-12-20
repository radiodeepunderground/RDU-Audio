<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="rdu-dark.svg">
    <img src="rdu-light.svg" alt="RDU · Resonance Dynamics Unit" width="370">
  </picture>
</p>

<h1 align="center">RDU Audio for AzuraCast</h1>

<p align="center">
  <strong>Two broadcast processors. One AutoDJ output.</strong><br>
  <a href="#installation">Installation</a> · <a href="#inside-azuracast">Inside AzuraCast</a> · <a href="GUIDE.md">Guide en français</a> · <a href="VALIDATION.md">Test results</a>
</p>

Built for web radio stations playing deep house and electronic music, RDU Audio puts **Deep Diastema** and **Sillon 89** in your [AzuraCast](https://azuracast.com/) dashboard. Inspect either panel while the other processor keeps running. The output changes only when you confirm a switch.

![Deep Diastema in Smart mode with six controls, spectrum, stereo image and MP3 monitoring](deep-diastema.png)

**Deep Diastema** gives you six main controls for warmth, clarity, width, depth, dynamics and output. Open **Expert** for individual settings, including bass centering, compression and peak limiting.

In **Smart** or **Expert**, click a module in the **Chain** row to switch it off. Click again to restore its settings. Turn the module back on before leaving the editor if you want to keep those settings. Switching off **Limiter** removes peak protection.

## Installation

**[Lite · v0.1.0-beta.1-installer.9](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.9)** · Private beta for Linux test stations. Use a dedicated, offline test copy. Installation and rollback interrupt the station. Keep this beta off public streams.

You need an existing single-service AzuraCast Docker Compose project, private station ID 1, Liquidsoap AutoDJ, Icecast, a default MP3 mount and a private HTTPS address. Check the [full requirements](GUIDE.md#requirements) first. Setting up AzuraCast itself is a [separate step](https://azuracast.com/docs/getting-started/installation/docker/).

### Install from GitHub

**What changed in installer.9**

**A gold padlock on a grey dial means the value is read-only.** In Deep Diastema, Smart and Expert both show why the dials are locked. If Deep is off, click **Activate** at the top of the console and confirm the change to AutoDJ. If Deep is already active and you locked its controls, click **Unlock controls**. Gold rings return when you can adjust the sound. Opening the panel leaves the output unchanged.

Both [standalone installation tests](VALIDATION.md#installation-de-lite-installer9) passed on fresh AzuraCast 0.24.1 stations on 20 December 2026. In the latest test (`39a14ee`), Chrome showed **Lite · v0.1.0-beta.1-installer.9** before and after restart. We checked [padlocks on all six Smart dials and 34 distinct controls across six Expert tabs](VALIDATION.md#cadenas-deep). Locked gestures sent no adjustments. After unlocking, AutoDJ confirmed changes to Warmth and Clarity and their return to the initial values.

| Method | What to run | Last tested on AzuraCast 0.24.1 |
| --- | --- | --- |
| **Source ZIP** | Extract the whole archive and run `bash rdu.sh install` at its root. | Passed · installer.7 |
| **Git clone over SSH** | Run the root script in the checkout. | Passed · installer.7 |
| **Standalone download** | Verify the script and checksum in an empty directory, then run the script. | Passed · installer.9 (1d32fda and 39a14ee) |

**With Git**, use an account with read access to this private repository. The test used SSH. For the HTTPS example below, configure GitHub authentication first. Open a terminal on the Linux Docker host in a directory outside your AzuraCast project. The installer checks the station and asks for confirmation before interrupting it.

```bash
git clone --depth 1 --branch v0.1.0-beta.1-installer.9 https://github.com/radiodeepunderground/RDU-Audio.git &&
cd RDU-Audio &&
bash rdu.sh install
```

To run the checks alone, use `bash rdu.sh check`.

**Without Git on the server**, extract **RDU-Audio-Lite-installer.9-docs-2.zip** from the [private release](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.9) for the script with both test reports. You can also download `rdu.sh` and `rdu.sh.sha256` together from [dist](https://github.com/radiodeepunderground/RDU-Audio/tree/main/dist) using **Download raw file**.

To reproduce the latest installation test, extract **RDU-Audio-Lite-installer.9-docs.zip** (`39a14ee`). The two individual release files belong to the first test (`1d32fda`). Keep each pair in its own empty directory. The smaller script at the root of a source checkout requires that entire checkout.

```bash
sha256sum -c rdu.sh.sha256 && bash rdu.sh check && bash rdu.sh install
```

The standalone installer includes the same .rdu preset tools, Deep chain controls and session fix as the source tree. Running `install` again checks an existing installation without replacing it.

### First run

1. Select the original AzuraCast web container if several are listed. The assistant checks the station before it asks for the private HTTPS address.
2. Check the station name and host. Press Enter to cancel or type the container name to confirm the interruption.
3. The installer builds locally, stops the original, verifies a cold backup and starts a separate service on the same volumes. **Keep the original stopped** while RDU is installed. Keep the hidden backup directory in place and private.

To return to the original service, select **No processing**, confirm the switch and run `bash rdu.sh rollback`. Choose the original container again. Presets and backups are retained.

## Inside AzuraCast

Open **Broadcasting → RDU audio processing**. In French, choose **Diffusion → Traitement audio RDU**.

| What you want to do | Where to start |
| --- | --- |
| Check the signal | On a fresh install, verify **No processing**. Use **Meters only** to inspect the decoded MP3 with playback muted. |
| Try a processor | Select a panel, click **Activate** and confirm. Check **AutoDJ output** before adjusting live controls. |
| Keep your sound | Use **Save for startup** before changing processors. Reinstalling can recall saved processing. |

![Sillon 89 with Contour, Panorama, Prism, Leveler, Modulation and output metering](sillon-89.png)

**Sillon 89** follows the layout of an FM rack. Work down the panel from tone and stereo width to multiband dynamics and output level. With playback or **Meters only** active, the output meters follow the decoded MP3. The four gain reduction meters use the processor’s own readings, aligned with the player. **Held** means Sillon is keeping the last reliable delay while the readings continue to update.

Both screenshots use the local test console with synthetic signals. The MP3 monitor can lag behind the pre-encoder meters. See the [operator guide](GUIDE.md) for signal flow, manual installation, recovery and development.

## Share presets

Use **Export .rdu** in Sillon 89 or open **My presets** in Deep Diastema and export a saved preset. Each file contains settings for one processor. You can include an author and description.

Choose **Import .rdu** in Sillon or **Import .rdu / JSON** in Deep. Check the destination bank and confirm the name. Importing adds a preset without changing the live signal, draft or startup settings. If a name is taken, confirm the suggested copy name or choose another. Recall the preset separately to apply it. Read the [preset guide](GUIDE.md#preset-files) before sharing files or reverting to an older version.

## Project status

**Four-hour endurance test.** On 19–20 December 2026, both MP3 streams decoded for four hours on synthetic noise, two hours per processor. All 242 checks passed. Liquidsoap also logged 355 clock catch-ups, with a maximum delay of 1.44 s.

**Shared host load.** In two matched 30-minute runs, Liquidsoap logged 45 catch-ups with nine test instances active and none with only the Lite test instance active. Seven returned in five minutes after the other labs resumed. For repeatable measurements, run one test instance at a time. See the [Liquidsoap comparison](VALIDATION.md#comparatif-liquidsoap) for the separate control without the plugin.

**Emergency recovery.** An offline restore to ten fresh volumes matched all 326 archive entries. Guided rollback preserved both preset banks when the Lite copy was running. If it cannot start, follow the [recovery guide](GUIDE.md#recovery) before starting the original service.

**Preset portability.** All [four imports](VALIDATION.md#presets-rdu-sur-installer9) preserved the live output, draft and startup settings. The two originals and two copies exported from the latest test matched their counterparts from installer.8 and the first installer.9 test byte for byte. Both banks survived a restart. AutoDJ recalled all 17 Sillon 89 and 34 Deep Diastema settings before and after the restart. Presets exclude bypass.

**Shared test host.** Liquidsoap logged four consecutive catch-ups of up to 2.08 s during the latest test. The first installer.9 test recorded eight, with a maximum of 0.57 s. In each test, six Icecast client-list requests returned HTTP 400 before the sources connected, including two before installation. Subsequent requests returned HTTP 200. See the [timings and limits](VALIDATION.md#journaux-du-banc-installer9).

These tests cover a private lab. A 24-hour run, listening tests and validation on the target station remain open. RDU Audio is an independent extension for AzuraCast.

## License

All RDU Audio Lite code, including Deep Diastema, Sillon 89, the console and the installer, is licensed under the [GNU General Public License, version 3 only](LICENSE-DEEP) (`GPL-3.0-only`). See the [operator guide](GUIDE.md#licensing-and-status) for scope and dependencies.
