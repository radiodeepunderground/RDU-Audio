<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="rdu-dark.svg">
    <img src="rdu-light.svg" alt="RDU · Resonance Dynamics Unit" width="370">
  </picture>
</p>

<h1 align="center">RDU Audio for AzuraCast</h1>

<p align="center"><strong>Lite · v0.1.0-beta.1-installer.10</strong><br>
<a href="README.fr.md">Français</a> · <a href="GUIDE.en.md">Operator guide</a> · <a href="VALIDATION.en.md">Test results</a></p>

RDU Audio brings **Deep Diastema** and **Sillon 89** into [AzuraCast](https://azuracast.com/) for web radio stations playing deep house and electronic music. Inspect either processor while the other keeps running. The AutoDJ output changes after confirmation.

**Beta for a private, off-air test station only.** Installation and rollback interrupt the station. Use a fresh test instance. The launcher does not upgrade an existing installation.

## Installation

[Download the bilingual Lite package](https://github.com/radiodeepunderground/RDU-Audio/releases/download/v0.1.0-beta.1-installer.10/RDU-Audio-Lite-installer.10-FR-EN.zip) and extract it. Open `Documentation.html` for the offline guide.

Use an existing isolated Linux copy with Docker Compose, private station ID 1, Liquidsoap, Icecast, a default MP3 mount and private HTTPS access. Check the [requirements](GUIDE.en.md#requirements) first. [Installing AzuraCast](https://azuracast.com/docs/getting-started/installation/docker/) is a separate step.

In an interactive terminal on the Docker host, open the folder containing the standalone launcher and its matching checksum. Verify the source of the checksum file.

```bash
sha256sum -c rdu.sh.sha256 && bash rdu.sh --lang en check && bash rdu.sh --lang en install
```

For extracted sources, verify the archive before extraction, then run both Bash commands without the standalone checksum step. Select the **original** web container. Check the station and host, then type the exact container name to confirm the interruption. Press Enter at confirmation to cancel.

The assistant builds offline, verifies a cold backup and starts a copy on the same volumes. **Keep the original stopped** and retain the private backup directory. Running the command again checks an existing installation without upgrading it.

## Inside AzuraCast

Open **Broadcasting → RDU audio processing**. The **FR / EN** selector saves your choice in the browser independently of the installer language.

1. Verify **No processing** on a fresh install. **Meters only** measures the decoded MP3 with playback muted.
2. Select the processor, click **Activate** and confirm. Check **AutoDJ output** before making live adjustments.
3. Use **Save for startup** before switching. Reinstalling can recall previously saved processing.

![Deep Diastema in Smart mode with MP3 monitoring](deep-diastema.png)

**Deep Diastema** offers six dials in **Smart** mode. **Expert** exposes the individual settings. Click a chain button to neutralize a module, then reactivate it before leaving the page to recall its settings. Disabling the limiter removes peak protection.

![Sillon 89 and its six metering stages](sillon-89.png)

**Sillon 89** lays out the stages from equalization to output. Four GR meters show gain reduction from the engine. “Held” means the console uses the last reliable delay to align those readings with the MP3 return. Screenshots come from the local test fixture with synthetic signals.

## Share presets and roll back

Use **Export .rdu** in Sillon or **My presets** in Deep. Each file contains settings for one processor. Names, authors and descriptions are readable. Importing adds a bank entry without changing live output. The main Sillon selector applies a preset immediately if the processor is active.

To restore the original, confirm **No processing** and run `bash rdu.sh --lang en rollback` with the same original container. If this fails, follow the [recovery guide](GUIDE.en.md#rollback-and-emergency-recovery).

## Beta status

The [test report](VALIDATION.en.md) covers an isolated installation on AzuraCast 0.24.1. The 18-hour test used installer.9. Test your own station offline before considering any broadcast use.

To [report a problem](https://github.com/radiodeepunderground/RDU-Audio/issues), include the Lite and AzuraCast versions, language, installation method and steps to reproduce. Remove secrets, private addresses and station data. Never attach backups or complete configuration files.

All Lite code is licensed under the [GNU General Public License, version 3 only](LICENSE-DEEP) (`GPL-3.0-only`). See the [guide](GUIDE.en.md#license) for dependencies.
