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

**[Lite · v0.1.0-beta.1-installer.9](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.9)** · **Public beta for off-air testing only.** Use a dedicated, isolated Linux test station. Installation and rollback interrupt the station. Back up your data first.

You need an existing single-service AzuraCast Docker Compose project, private station ID 1, Liquidsoap AutoDJ, Icecast, a default MP3 mount and a private HTTPS address. Check the [full requirements](GUIDE.md#requirements) first. Setting up AzuraCast itself is a [separate step](https://azuracast.com/docs/getting-started/installation/docker/).

### Install the public beta

**[Download Lite installer.9 for Linux](https://github.com/radiodeepunderground/RDU-Audio/releases/download/v0.1.0-beta.1-installer.9/RDU-Audio-Lite-installer.9-public.zip)** · [Release notes](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.9) · [Guide en français](GUIDE.md#script-autonome)

Extract **RDU-Audio-Lite-installer.9-public.zip** into an empty directory on the Docker host. Keep `rdu.sh` and `rdu.sh.sha256` together. In that directory, verify the checksum and check the station before installing.

```bash
sha256sum -c rdu.sh.sha256 && bash rdu.sh check && bash rdu.sh install
```

The standalone script includes the sources and guides. It builds locally. No GitHub account or Git installation is needed for this method. If the checksum fails, stop and download the complete pair again. See [source ZIP](GUIDE.md#archive-zip) or [Git clone](GUIDE.md#clone-git) for alternatives. The smaller script in the root of a source checkout requires that entire checkout.

### What changed in installer.9

**A gold padlock on a grey dial means the value is read-only.** If Deep is off, click **Activate** and confirm the change to AutoDJ. If Deep is active and you locked its controls, click **Unlock controls**. Gold rings return when you can adjust the sound. Opening the panel leaves the output unchanged.

Two [standalone installation tests](VALIDATION.md#installation-de-lite-installer9) passed on fresh AzuraCast 0.24.1 stations. We checked [six Smart dials and 34 distinct Expert controls](VALIDATION.md#cadenas-deep), preset transfers and restart behaviour. The public package updates the documentation. Its executable code matches the last tested build. The previous source ZIP and SSH clone tests covered installer.7.

**Test limits.** On a shared host, Liquidsoap logged catch-ups of up to 2.08 seconds. Use a single test instance where possible and monitor your logs. See [results and limitations](#project-status).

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

## Report a problem

[Open an issue](https://github.com/radiodeepunderground/RDU-Audio/issues) with the Lite version shown in the console, your AzuraCast version, the installation method and steps to reproduce. Remove passwords, tokens, private URLs and station details. Never attach backups, credentials or complete configuration files.

## License

All RDU Audio Lite code, including Deep Diastema, Sillon 89, the console and the installer, is licensed under the [GNU General Public License, version 3 only](LICENSE-DEEP) (`GPL-3.0-only`). See the [operator guide](GUIDE.md#licensing-and-status) for scope and dependencies.
