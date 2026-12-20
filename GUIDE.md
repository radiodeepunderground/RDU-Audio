# RDU Audio · 0.1.0-beta.1-installer.9

[Overview](README.md) · [Validation](VALIDATION.md) · [AzuraCast](https://azuracast.com/)

## Installation guidée

Réserver cette bêta à une copie privée et isolée. Vérifier les [prérequis](#requirements) et prévoir une coupure de la station de test. Utiliser un terminal interactif sur la machine Linux qui héberge Docker, hors du dossier Compose. Ne jamais inclure de jeton dans la commande ou dans l’URL.

Les [deux installations autonomes de Lite installer.9](VALIDATION.md#installation-de-lite-installer9) ont réussi le 20 décembre 2026, chacune sur un AzuraCast 0.24.1 vierge. Choisir une seule des trois méthodes. Les derniers essais par archive des sources et par clone Git portaient sur installer.7.

### Archive ZIP

Dans **Assets**, télécharger `RDU-Audio-0.1.0-beta.1-installer.9.zip` et le fichier de même nom terminé par `.sha256`. Dans leur dossier, exécuter `sha256sum -c RDU-Audio-0.1.0-beta.1-installer.9.zip.sha256`. Si le contrôle réussit, extraire toute l’archive, ouvrir un terminal à sa racine et lancer `bash rdu.sh check && bash rdu.sh install`. Le script de la racine utilise les sources qui l’accompagnent. Le copier seul ne suffit pas.

### Clone Git

Sur la machine Linux, ouvrir le répertoire où créer la copie du projet et lancer les commandes suivantes. Le clone testé utilisait SSH. Pour cet exemple en HTTPS, configurer au préalable l’authentification GitHub avec un compte autorisé à lire le dépôt privé.

```bash
git clone --depth 1 --branch v0.1.0-beta.1-installer.9 https://github.com/radiodeepunderground/RDU-Audio.git &&
cd RDU-Audio &&
bash rdu.sh install
```

Pour vérifier la configuration sans installer le plugin, exécuter `bash rdu.sh check` à la racine du dépôt.

### Script autonome

Choisir le téléchargement qui correspond à l’objectif dans les **Assets** de la [préversion installer.9](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.9).

| Objectif | Fichiers à utiliser |
| --- | --- |
| Obtenir le script avec le bilan des deux essais | **RDU-Audio-Lite-installer.9-docs-2.zip** ou la paire de [dist](https://github.com/radiodeepunderground/RDU-Audio/tree/main/dist) via **Download raw file** |
| Reproduire le dernier essai (`39a14ee`) | **RDU-Audio-Lite-installer.9-docs.zip** |
| Reproduire le premier essai (`1d32fda`) | Les deux pièces jointes individuelles **rdu.sh** et **rdu.sh.sha256** |

Pour les deux ZIP ci-dessus, extraire le script et son fichier de contrôle. Chaque mise à jour des documents embarqués change l’empreinte du script. Garder les deux fichiers de la même provenance ensemble.

Transférer les deux fichiers d’une même paire dans un dossier vide de la machine Linux. Le lanceur embarque les sources. Aucune connexion à GitHub depuis le serveur n’est nécessaire.

```bash
sha256sum -c rdu.sh.sha256 && bash rdu.sh check && bash rdu.sh install
```

Si le contrôle échoue, télécharger à nouveau les deux fichiers depuis la même révision avant de poursuivre.

Sur le dernier banc, le script de `39a14ee` a compilé le module hors réseau et vérifié la sauvegarde à froid. Une seconde exécution de `install` puis de `check` a conservé les processus AutoDJ, Icecast et PHP-FPM ainsi que les réglages. Le [rapport](VALIDATION.md#journaux-du-banc-installer9) détaille les quatre rattrapages Liquidsoap et les réponses Icecast au démarrage.

### Confirmation et contrôle

**Installation existante.** Relancer `install` vérifie la copie active et conserve sa version. Pour essayer installer.9 sans perturber un autre essai, choisir un banc vierge distinct.

Conserver le dossier utilisé pour le contrôle et le retour arrière.

Le lanceur repère les conteneurs web AzuraCast, y compris les originaux arrêtés. Si plusieurs apparaissent, choisir le numéro de la copie de test. Vérifier la station détectée, saisir l’adresse HTTPS privée sans chemin et recopier le nom exact du conteneur pour autoriser la coupure. Entrée seule à la confirmation annule l’opération. Le script affiche le lien de la régie après installation. Garder le conteneur initial arrêté, ainsi que le dossier de sauvegarde privé en place.

- **Vérifier** avec `bash rdu.sh check`. Sans argument, le lanceur effectue ce même contrôle.
- **Revenir en arrière** avec `bash rdu.sh rollback` après avoir sélectionné et confirmé **Sans traitement**. Choisir le même conteneur d’origine. La station de test sera interrompue.
- **En cas de détection incomplète**, indiquer le nom exact du conteneur initial, par exemple `bash rdu.sh check MON_CONTENEUR`. Le nom fonctionne aussi pour les deux autres commandes. Ne jamais viser le service temporaire créé par RDU.

Le lanceur autonome contient le ZIP source. Comparer son empreinte à celle reçue par un canal fiable avant exécution avec `sha256sum -c rdu.sh.sha256`. Le petit lanceur dans le ZIP nécessite les autres fichiers extraits. Aucun téléchargement de code par le lanceur.

### Mesurer la charge de Liquidsoap

Pour un premier essai, garder une seule instance de test active sur l’hôte. Vérifier les deux flux et relever les heures des messages `we must catchup`. Examiner en particulier la charge CPU pendant les quatre premières secondes de chaque minute. Une moyenne sur une minute peut masquer ce pic.

Le [test de quatre heures](VALIDATION.md#endurance-de-quatre-heures) a réussi les 242 contrôles de la sonde, avec 355 alertes d’horloge. Lors du [comparatif](VALIDATION.md#comparatif-liquidsoap), le nombre d’alertes en 30 minutes est passé de 45 à zéro après la mise au repos des huit autres bancs. La station principale restait en service. Ce résultat dépend de la charge de cet hôte.

**Sans traitement** envoie le signal direct aux encodeurs. Lite continue de calculer les deux moteurs pour assurer les transitions. Pour mesurer le coût du module, comparer avec une station équivalente dépourvue de l’insertion LADSPA, à source et débits identiques.

## Requirements

- Existing private Linux test host with Bash, Python 3.10+, local Docker Compose v2, tar and sha256sum. Use a trusted writable Compose directory outside Git. Allow disk space for a full cold backup. Pause updates and concurrent edits.
- One unprivileged service named `web`, restart disabled, named data volumes, network mode `none` or `bridge` with loopback-only ports. Use the original local AzuraCast image with g++, LADSPA headers, PHP, Python and Liquidsoap. Arrange private HTTPS access separately.
- One running station (ID 1), one super administrator, public page and API disabled. Icecast, Liquidsoap, shared encoders and a default AutoDJ MP3 mount are required. No live DJ, pending restart, other processing, plugins or occupied pre-broadcast section.

## Régie

**Identifier la version installée.** Le bandeau affiche **Lite · v0.1.0-beta.1-installer.9** dans AzuraCast et **RDU Lite · v0.1.0-beta.1-installer.9** dans la fenêtre séparée. Le [contrôle dans Chrome](VALIDATION.md#installation-de-lite-installer9) a réussi avant et après redémarrage, en français et en anglais, y compris en plein écran. Pour un signalement, recopier ce numéro avec la version d’AzuraCast. Le numéro DSP d’un fichier `.rdu` identifie le processeur du preset.

**Cadrans de Deep Diastema.** En mode Smart et Expert, un cadenas doré sur fond gris indique que la valeur reste consultable. Le message au-dessus des cadrans précise la marche à suivre.

| État de la régie | Action |
| --- | --- |
| Deep désactivé | Sélectionner Deep Diastema. Pour basculer la sortie AutoDJ, cliquer sur **Activer** en haut de la régie et confirmer. Ouvrir le panneau seul préserve le son en cours. |
| Deep actif et commandes verrouillées | Cliquer sur **Déverrouiller**. Après un changement externe, vérifier les nouvelles valeurs avant de reprendre. |
| Moteur hors ligne | Attendre la reconnexion et vérifier la station. Les valeurs figées ne permettent aucun réglage. |
| Cadrans dorés sans cadenas | Glisser verticalement ou utiliser les flèches. Un double-clic rétablit la valeur de départ du cadran. **Verrouiller** bloque les gestes sans désactiver le traitement. |

**[Essai des cadrans](VALIDATION.md#cadenas-deep).** Les six cadenas Smart sont apparus dès l’ouverture de Deep désactivé et après redémarrage. Les six onglets Expert couvraient 34 réglages distincts verrouillés. Aucun envoi lors du glissement ou du double-clic en lecture seule. Après déverrouillage, Chaleur est passée de 45 à 47 % et Clarté de 48 à 50 %. Le double-clic a rétabli chaque valeur de départ.

**Installed version.** The top bar shows the full Lite version in the dashboard, in full screen and in the separate console. Include it with your AzuraCast version when reporting an issue.

**RDU · RESONANCE DYNAMICS UNIT**

**Sillon 89 and Deep Diastema in one AzuraCast station.** This source beta is for web radio operators testing a private copy of their station. The console lives under **Broadcasting → RDU audio processing** and supports English and French, keyboard controls, presets, metering and full screen.

En français, ouvrir **Diffusion → Traitement audio RDU**. La première sortie est **Sans traitement**. Choisir une façade pour la consulter, puis **Activer** et confirmer pour changer le son. Les cadrans de Sillon 89 et de Deep Diastema sont directement utilisables dès que le moteur confirme le traitement en sortie. Dans Deep, **Verrouiller** protège les réglages et **Déverrouiller** permet de les reprendre. Mémoriser les réglages à conserver avant de changer de traitement. **Plein écran** conserve la sélection. Échap rétablit la navigation.

## Preset files

Cette édition accepte les fichiers **Sillon 89** et **Deep Diastema**. La station de destination doit disposer du plugin compatible et des droits de gestion des presets.

- **Sillon 89** · Cliquer sur **Exporter .rdu** et choisir les réglages affichés, le brouillon ou un preset dans la fenêtre. Cette liste permet de parcourir les presets sans les rappeler sur le direct. Donner un nom et cliquer sur **Télécharger .rdu**.
- **Deep Diastema** · Ouvrir **Mes presets**, sélectionner un preset et cliquer sur **Exporter .rdu**. Enregistrer au préalable un réglage temporaire à conserver. Les boutons JSON historiques restent disponibles.
- **Import** · Choisir **Importer .rdu** ou **Importer .rdu / JSON**. Vérifier la banque indiquée et le nom proposé puis confirmer. Les presets existants sont conservés. Le direct, le brouillon et le démarrage restent inchangés. Pour entendre le résultat, rappeler ensuite le preset sur le processeur actif. Sur Sillon, la sélection dans la liste principale agit immédiatement en direct.
- **Confidentialité** · Le nom, l’auteur et la description sont lisibles dans le fichier. Les deux derniers champs sont facultatifs. Ne pas y inscrire de données sensibles.

Le format RDU 1 transporte des paramètres nommés, sans bypass. Il accepte Sillon 89 0.1.0 (17 valeurs) et Deep Diastema 0.10.0 (34 valeurs, schéma 7). Les moteurs absents, les versions incompatibles et les valeurs hors limites sont refusés. Les anciennes banques restent lisibles. Un preset importé avec auteur ou description ajoute un champ facultatif à sa ligne de banque. Avant tout retour à une ancienne version, sauvegarder la banque et vérifier la prise en charge de ce champ.

**Vérifier un transfert entre installations.** Sur une station de test, importer un fichier de chaque processeur, puis réexporter chaque preset sous son nom d’origine. Comparer les fichiers avec `cmp` ou leurs empreintes SHA-256. Réimporter ensuite les téléchargements en acceptant le suffixe `(2)`. Vérifier que les originaux et les copies figurent ensemble dans les banques. Pour comparer une copie, utiliser son propre export de référence puisque le nom fait partie du fichier.

**[Transfert sur installer.9](VALIDATION.md#presets-rdu-sur-installer9).** Deux imports puis deux réimports ont préservé le direct, le brouillon et le démarrage. Chacun des quatre exports correspondait octet pour octet à son équivalent sur installer.8 et sur la première installation d’installer.9. Après redémarrage, chaque banque contenait toujours l’original et sa copie. AutoDJ a rappelé les 17 réglages de Sillon et les 34 de Deep, hors bypass.

**English** · In Sillon 89, open **Export .rdu** and choose the displayed settings, draft or a stored preset in the export dialog. Selecting a preset in Sillon’s main list changes the sound when Sillon is live. In Deep Diastema, save temporary settings first, then open **My presets**, select the preset and use **Export .rdu**. Legacy JSON remains available for Deep.

Use **Import .rdu** or **Import .rdu / JSON**, check the destination processor and confirm a unique name. Importing leaves the live signal, draft and startup unchanged. Recall the preset separately when ready. Each version 1 file stores 17 Sillon values or 34 Deep values without bypass. The optional author and description are readable by anyone with the file. Back up your banks before downgrading. Older releases may reject entries with metadata.

### Chaîne de Deep Diastema

En **Smart** ou **Expert**, clique sur le nom d’un module pour le couper, puis à nouveau pour le rétablir. Un bouton doré indique un module actif. Au clavier, utilise Tab puis Espace ou Entrée. Les boutons sont indisponibles en consultation, en bypass global ou quand les commandes sont verrouillées.

**INPUT** remet le gain d’entrée à 0 dB. **TONE**, **SPACE** et **DYNAMICS** reprennent les réglages neutres du VST3. Le gain de sortie reste inchangé. Modifier un cadran neutralisé réactive son groupe avec les valeurs précédentes et la nouvelle valeur du cadran. **LIMITER** et **RESTORE** utilisent les interrupteurs du mode Expert. Couper le limiteur retire la protection contre les crêtes.

Les valeurs précédentes des quatre premiers groupes restent dans la page. Pour les retrouver, réactive les groupes avant de quitter la façade, de recharger la page ou de rappeler un preset. La mémorisation au démarrage enregistre les valeurs en cours, y compris les valeurs neutralisées.

**Deep chain.** Click a module to switch it off and click again to restore it. You can also use Tab and Space. Input, Tone, Space and Dynamics recall their previous settings while the editor remains open. Adjusting a neutralized dial restores its group and applies the new value. Limiter and Restore share their Expert switches. Disabling Limiter removes peak protection. Re-enable the groups before leaving the editor or saving if you want to keep their previous settings.

**Session AzuraCast.** Après une mise à jour, rouvrir la régie depuis le tableau de bord. Si la session expire, se reconnecter à AzuraCast et vérifier la sortie active avant de poursuivre. Une commande refusée ne sera pas rejouée automatiquement.

## Affichage en direct · UI 4

Avec **Lecture** ou **VU seuls**, les barres **Sortie MP3** de Deep et de Sillon utilisent les crêtes gauche et droite du flux décodé avant le réglage de volume. Le spectre, l’image stéréo et la corrélation de Deep suivent ce même retour. Le vumètre du lecteur conserve son intégration progressive et son maintien des crêtes. Il est donc normal que les barres ne montent pas de façon identique.

Les GR, les niveaux internes de Sillon et les LUFS momentanés et court terme proviennent du moteur. Le navigateur choisit le relevé le plus proche du passage écouté. **GR ~2.80 s estimé** indique le calage initial. Sur un passage contrasté, compter environ 20 à 30 secondes pour Sillon. Sur un rythme répétitif, la première mesure peut prendre plus d’une minute.

- **Mesuré** indique que plusieurs comparaisons concordent. Sillon vérifie deux portions distinctes du signal avant un grand changement de délai.
- **Conservé** indique que Sillon garde la dernière valeur fiable faute de confirmation récente. Les réductions de gain continuent d’évoluer. Le lecteur reprend automatiquement les mesures dès que le signal le permet.
- Un tiret indique un relevé indisponible, notamment au démarrage ou après une coupure. Aucune valeur de GR n’est déduite du niveau du MP3.

Les voyants PCM et TP, le maximum dBTP et le niveau intégré restent des indications directes du moteur avant encodage. À l’arrêt du lecteur, les autres mesures reviennent aussi en direct DSP. Les graphiques sont calculés localement, sans seconde connexion, sans enregistrement sonore et sans modification du signal.

**Player sync.** Output meters follow the decoded MP3 before volume control. Gain reduction, Sillon stage levels and Deep momentary and short-term loudness use actual DSP reports selected by a delay estimator. The initial delay is marked estimated. Sillon checks large changes against two separate time windows. Held means the last confirmed delay is still in use during ambiguous passages. Clip alerts, maximum true peak and integrated loudness stay live. Stopping the player restores live DSP metering.

## Sillon 89 · DSP 2

**GR** indique la réduction de gain en dB sous les vumètres gauche et droit. Dans **Prisme**, **Régie** et **Modulation**, la barre représente la plus forte atténuation nette appliquée à une bande sur le bloc mesuré. Les gains positifs ne sont pas comptés. Dans **Sortie**, elle suit uniquement le limiteur, indépendamment du gain manuel. La barre va de 0 à 12 dB et le chiffre reste lisible au-delà. Une valeur de 0,0 indique une atténuation nulle ou trop faible pour s’afficher au dixième. Un tiret indique un étage coupé, le bypass ou une mesure indisponible. Ne pas additionner ces quatre valeurs.

Pour essayer, ouvrir Sillon 89, vérifier les réglages proposés et activer le bloc. **Impact** agit avec Densité, **Retour** avec Niveau et **Relief** avec Intensité. Les réglages mémorisés restent compatibles. Le plafond de −6 à −2 dBTP porte sur le PCM traité. Le bypass restitue le signal d’entrée après fondu et délai, sans limitation. Reprendre l’écoute à faible volume.

**Gain reduction** shows the largest net cut across the bands of each active stage during the measured block. Output GR tracks the limiter alone. A dash means inactive or unavailable. The 12 dB bar is accompanied by a numeric value. Bypass skips peak protection.

## Deep Diastema · DSP 1

- **GR Comp dB** indique la plus forte réduction appliquée parmi les trois bandes après mélange parallèle. **GR Lim dB** indique la réduction du limiteur. Ce sont deux lectures instantanées en dB. Ne pas les additionner. Elles peuvent rester à zéro si le signal ne déclenche pas le traitement.
- **Plafond** concerne les crêtes reconstruites du PCM avec le limiteur actif. La détection utilise deux filtres, dont un à 8×. À 0 ms, le moteur conserve une courte rampe de sécurité de quelques échantillons. Le délai fixe reste le même. Vérifier séparément le MP3 décodé.
- **Restore** vise les courts sommets écrêtés. **De-Clip** règle la hauteur maximale reconstruite avec une transition progressive, jusqu’à 25 % de la hauteur du plateau à 100 %. **Mix** dose linéairement le signal restauré. L’un ou l’autre à zéro restitue le signal de cette étape. Les mémoires gardent leurs valeurs. Avec Restore actif à intensité intermédiaire, le rendu peut changer.

## Installation détaillée et restauration

Le lanceur utilise le même installateur que les commandes avancées ci-dessous. Le paramètre `--yes` de ces commandes confirme directement la coupure. Elle cible une **copie privée dédiée** déjà démarrée, sur Linux avec Python 3.10+, Docker Compose v2 local, tar et sha256sum. Utiliser un répertoire Compose fiable, accessible en écriture et hors Git. L’image AzuraCast locale doit contenir g++, les en-têtes LADSPA, PHP, Python et Liquidsoap. Aucun paquet système installé. Prévoir assez de disque pour une copie à froid de tous les volumes et une interruption de la station. Suspendre les modifications concurrentes et les mises à jour automatiques pendant le test.

- Un projet Compose avec le seul service web, sans relance automatique, volumes de données nommés, réseau none ou bridge limité aux ports de boucle locale. Les projets publics, multi-services, avec proxy ou volumes personnalisés hors périmètre exigent une copie de test distincte.
- Station 1 privée, page et API publiques désactivées, sans direct ni redémarrage en attente. Un super administrateur, Icecast, AutoDJ Liquidsoap, encodeurs partagés, MP3 par défaut, aucun autre traitement ou plugin et champ personnalisé avant diffusion libre.
- Depuis le dossier extrait, relever le nom exact du conteneur web d’origine avec docker ps. Remplacer MON_CONTENEUR et studio.invalid ci-dessous. Le nom HTTPS doit déjà atteindre cette instance en privé. En réseau none, prévoir un accès par tunnel. Le programme ne publie aucun port et ne configure ni DNS ni certificat.

```bash
python3 tools/install.py check MON_CONTENEUR
python3 tools/install.py install MON_CONTENEUR --host studio.invalid --yes
```

Le contrôle détecte la station, le compte et le MP3. L’installation compile dans un conteneur sans réseau, prépare un service Compose distinct, arrête l’original, vérifie la sauvegarde, démarre la copie sur les mêmes volumes et insère le traitement avant encodage. Le conteneur original reste arrêté. Ne jamais démarrer les deux à la fois. Ne pas lancer le Compose d’origine pendant cet essai. Ouvrir la station avec le compte détecté, puis **Diffusion → Traitement audio RDU**. À la première installation vérifier **Sans traitement**, écouter le retour de test, puis activer et mémoriser. Une réinstallation après retrait peut rappeler le dernier traitement mémorisé.

Répéter la commande install avec le même nom d’origine vérifie le montage actif sans relance. Pour revenir à la station initiale, choisir Sans traitement et confirmer, puis lancer la commande suivante.

```bash
python3 tools/install.py rollback MON_CONTENEUR --yes
```

### Retour guidé et restauration d’urgence

Le lanceur conserve dans le répertoire caché `.rdu-audio-…` du projet Compose le dossier privé de l’installation, la sauvegarde à froid et les fichiers de configuration. Garder cet ensemble confidentiel, hors du dépôt. Exporter aussi les presets `.rdu` et sauvegarder les réglages récents. L’archive initiale précède les imports ultérieurs.

| Situation | Conduite à tenir |
| --- | --- |
| La copie Lite fonctionne | Confirmer **Sans traitement**. Lancer `bash rdu.sh check MON_CONTENEUR` puis `bash rdu.sh rollback MON_CONTENEUR` avec le nom de l’original. Confirmer la coupure. Le lanceur vérifie le graphe, retire la ligne RDU, arrête la copie et démarre l’original. |
| Le lanceur affiche `Start the test candidate before rollback` | Laisser l’original arrêté. Identifier la copie Lite de cette installation, vérifier qu’aucun autre service n’utilise ses volumes et redémarrer uniquement cette copie si elle peut repartir. Contrôler sa sortie avant de reprendre le retour guidé. |
| La copie ne redémarre plus | Utiliser la sauvegarde à froid sur des volumes distincts, selon la procédure ci-dessous. |
| Le graphe ou les montages divergent | Interrompre la procédure et comparer les configurations. Préserver toute modification concurrente. |

**Restauration hors ligne.** Le lanceur crée la sauvegarde pendant l’installation. La récupération de l’archive est une opération manuelle.

1. Identifier le dossier privé de la bonne installation. Depuis ce dossier, vérifier `sha256sum -c SHA256SUMS`. En cas d’échec, interrompre la restauration.
2. Préparer un projet isolé avec l’image et la configuration sauvegardées. Affecter à chaque destination un volume neuf et vide. Vérifier les chemins de l’archive et les montages résolus avant extraction.
3. Restaurer `volumes.tar.gz` hors ligne en préservant les droits et propriétaires. Ne jamais extraire sur une station active. Comparer les données à l’archive avant de démarrer la copie restaurée.
4. Vérifier la station, la base, le graphe Liquidsoap sans insertion RDU et les flux Icecast. N’importer des presets récents que dans une installation compatible.

### Recovery

Keep the original container stopped while Lite uses its volumes. To roll back, select **No processing**, confirm and run `bash rdu.sh check ORIGINAL_CONTAINER` followed by `bash rdu.sh rollback ORIGINAL_CONTAINER`. Both commands take the original container name. Rollback interrupts the test station.

If the installed Lite copy is stopped, the launcher may require it to be running before it can detach the module. Check volume ownership and start only that copy if safe. Stop if the graph or mounts have changed.

If Lite cannot start, keep the installation directory private. Verify `sha256sum -c SHA256SUMS` in the matching backup directory. Restore `volumes.tar.gz` offline to fresh, empty volumes in a separate project using the saved configuration and matching image. Compare the restored files before starting the recovered service. Check the original graph and both streams. Keep recent settings and exported presets separately.

See the [recovery test](VALIDATION.md#restauration-et-retour-guidé) for the two procedures and their limits.

## Try it in a disposable lab

Use a separate Linux test machine with Docker, Bash, Python 3, a C++20 compiler and LADSPA development headers. The following test starts a new, networkless AzuraCast with silent audio. It creates temporary users and station data, tests the HTTPS controls, then stops the container. It leaves the stopped container and its volumes in the disposable lab. No existing instance is used. Use a user with Docker access. Keep the build directory private.

```bash
docker pull ghcr.io/azuracast/azuracast:0.24.1
bash tools/lab.sh
```

For timing tests, run one test instance at a time. **No processing** still runs both engines for transitions. Use a separate station without the module as the baseline. See the [validation report](VALIDATION.md) for the measured limits. Keep this beta off public streams. A live control affects the selected station's actual encoder input. The first activation on a new installation requires an AutoDJ restart.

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
3. Check `liquidsoap -h ladspa.rdubeta` in the container. Use shared encoders and disable other processing for this test. Insert `radio = ladspa.rdubeta(radio)` exactly once in the station's pre-broadcast section. Validate the generated graph and restart the test AutoDJ. Confirm the socket and both audio channels.
4. Reload the dashboard. Verify the station, account and output before enabling a processor. Verify the selected mount, presets and startup recall. The direct authorized view is `/deep-diastema/station/1/rack`.

**Rollback.** Select dry and confirm it. Remove only the module line, validate the restored graph, restart the test AutoDJ and verify the outputs before removing the two mounts. Preserve the settings directory. After an AzuraCast upgrade check mounts, UID, menu, session, graph, audio and recall again. A plugin interface or markup change can require an adaptation.

## Development

The full offline suite needs Bash, C++20, PHP CLI with sockets, intl and mbstring, Python 3, Node.js, npm and FFmpeg with MP3 support. Linux needs LADSPA headers. The browser test uses installed Chrome on macOS and Playwright Chromium on Linux.

```bash
npm ci --ignore-scripts
# On Linux with Chromium dependencies installed
npx --no-install playwright install chromium
bash tools/verify.sh
bash tools/sanitize.sh
```

The engine-only command is `bash tools/verify.sh --engine-only`. Packaging uses the Git index. Review it, stage only intended sources, then run `python3 tools/pack.py`. The packer also writes the standalone Bash installer and checksums to `build/`. Compare or replace both files in `dist/` together after rebuilding. They are excluded from the embedded archive. Do not distribute kit bindings, generated credentials, databases, station archives or compiled SDK files.

## Licensing and status

Tout le code de RDU Audio Lite est distribué sous [licence GNU GPL version 3 uniquement](LICENSE-DEEP) (`GPL-3.0-only`). Cette licence couvre les deux processeurs, la console, le module LADSPA, les outils d’installation et les tests. La bêta est destinée aux stations de test isolées.

The [GNU General Public License, version 3 only](LICENSE-DEEP) (`GPL-3.0-only`) applies to all RDU Audio Lite code, including both processors, the console, the LADSPA module, the installer and the tests. The license text retains its original file name. External dependencies retain their own licenses. AzuraCast, Liquidsoap, the LADSPA SDK and the Steinberg SDK are not bundled.
