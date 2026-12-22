<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="rdu-dark.svg">
    <img src="rdu-light.svg" alt="RDU · Resonance Dynamics Unit" width="370">
  </picture>
</p>

<h1 align="center">RDU Audio for AzuraCast</h1>

<p align="center"><strong>Lite · v0.1.0-beta.1-installer.13</strong><br>
<a href="README.fr.md">Français</a> · <a href="GUIDE.en.md">Operator guide</a> · <a href="VALIDATION.en.md">Test results</a></p>

RDU Audio brings **Deep Diastema** and **Sillon 89** into [AzuraCast](https://azuracast.com/) for web radio stations playing deep house and electronic music. Inspect either processor while the other keeps running. The AutoDJ output changes after confirmation.

**Beta for a private, off-air test station only.** Installation and rollback interrupt the station. Use a fresh test instance. The launcher does not upgrade an existing installation.

## Installation

The command below follows `main`. To keep this version, use the [standalone launcher](GUIDE.en.md#standalone-launcher) from the installer.13 pre-release.

Open an interactive terminal on the Linux host of an [existing AzuraCast installation](https://azuracast.com/docs/getting-started/installation/docker/). Check the [requirements](GUIDE.en.md#requirements) and back up private station ID 1. You need local Docker access, `curl` and Python 3.10+.

```bash
(rdu=$(curl -qfsSL --proto '=https' https://raw.githubusercontent.com/radiodeepunderground/RDU-Audio/main/install.sh) && RDU_LANG=en bash -c "$rdu")
```

1. The GitHub script downloads the standalone launcher, verifies its SHA-256 and keeps it in your home directory. No Git clone or manual extraction required.
2. Choose the **original** web container and enter the private HTTPS host. Verify the station and account. **Press Enter to cancel** at confirmation. Type the exact container name to authorize the interruption.
3. The assistant builds offline, stops the original, verifies a cold backup and starts a copy on the same volumes. **Keep the original stopped** and retain the private backup directory.

**New in installer.13** — Faster peak detection in both processors. The console can notify you of newer releases, including betas. Open **Updates** to enable optional daily checks. On older versions, subscribe to [GitHub releases](https://github.com/radiodeepunderground/RDU-Audio/releases) via **Watch → Custom → Releases**.

If AzuraCast’s built-in AutoDJ audio processing is enabled, RDU stays **OFF** and the console locks its controls. To use RDU, set AutoDJ audio processing to **None**, save, restart AutoDJ and refresh the console. Saved RDU processing may resume.

See the [guide](GUIDE.en.md#guided-installation) to check without installing or use offline sources. The previous [installer.10 bilingual package](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.10) remains available with its original documentation.

## Inside AzuraCast

Open **Broadcasting → RDU audio processing**. The **FR / EN** selector saves your choice in the browser independently of the installer language.

1. Verify **No processing** on a fresh install with native processing disabled. **Meters only** measures the decoded MP3 with playback muted.
2. Select the processor, click **Activate** and confirm. Check **AutoDJ output** before making live adjustments.
3. Use **Save for startup** before switching. Reinstalling can recall previously saved processing.

![Deep Diastema in Smart mode with MP3 monitoring](deep-diastema.png)

**Deep Diastema** offers six dials in **Smart** mode. **Expert** exposes the individual settings. Click a chain button to neutralize a module, then reactivate it before leaving the page to recall its settings. Disabling the limiter removes peak protection.

![Sillon 89 and its six metering stages](sillon-89.png)

**Sillon 89** lays out the stages from equalization to output. Four GR meters show gain reduction from the engine. “Held” means the console uses the last reliable delay to align those readings with the MP3 return. Screenshots come from the local test fixture with synthetic signals.

## Share presets and roll back

Use **Export .rdu** in Sillon or **My presets** in Deep. Each file contains settings for one processor. Names, authors and descriptions are readable. Importing adds a bank entry without changing live output. The main Sillon selector applies a preset immediately if the processor is active.

Restore the initial AutoDJ settings. If RDU is available, confirm **No processing**. For a terminal installation, use the same original container and follow the [recovery guide](GUIDE.en.md#rollback-and-emergency-recovery).

```bash
bash "$HOME/RDU-Audio-Lite-v0.1.0-beta.1-installer.13/rdu.sh" --lang en rollback
```

## Beta status

In a [two-hour AzuraCast trial](VALIDATION.en.md), both MP3 outputs decoded without errors and all 120 checks showed zero Liquidsoap catch-ups. This off-air trial used synthetic pink noise. The 18-hour test covered installer.9.

To [report a problem](https://github.com/radiodeepunderground/RDU-Audio/issues), include the Lite and AzuraCast versions, language, installation method and steps to reproduce. Remove secrets, private addresses and station data. Never attach backups or complete configuration files.

All Lite code is licensed under the [GNU General Public License, version 3 only](LICENSE-DEEP) (`GPL-3.0-only`). See the [guide](GUIDE.en.md#license) for dependencies.
