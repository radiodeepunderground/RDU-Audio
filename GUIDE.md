# RDU Audio · 0.1.0-beta.1-installer.13

[English](GUIDE.en.md) · [Présentation](README.fr.md) · [Essais](VALIDATION.md)

**Station privée hors antenne uniquement.** L’installation et le retour à l’origine interrompent la station. Cette bêta ne met pas à niveau une installation existante. Utilisez un banc indépendant. Les mesures d’installer.9 sont des résultats historiques.

## Mises à jour

Depuis installer.13, ouvrez **Mises à jour** pour consulter la version installée et choisir **Vérifier maintenant** ou activer une vérification quotidienne dans ce navigateur. La vérification automatique est désactivée par défaut. Quand la régie est visible, le navigateur consulte les 30 publications publiques récentes de GitHub, bêtas incluses, et compare les numéros localement. Un lien apparaît si une version plus récente est disponible. Un échec réseau laisse les commandes et le son disponibles.

GitHub reçoit la requête du navigateur, y compris son adresse IP et l’origine du site. La requête ne contient ni cookie, ni nom de station, ni réglage, ni audio. La préférence et le résultat automatique sont conservés localement. Le serveur AzuraCast n’a pas besoin d’accès Internet. Rien ne s’installe automatiquement. Exportez vos préréglages et utilisez une nouvelle station privée. Conservez votre ancien lanceur pour la restauration.

Pour les versions antérieures ou une régie isolée, choisissez **Watch → Custom → Releases** sur [GitHub](https://github.com/radiodeepunderground/RDU-Audio) ou utilisez [le flux Atom](https://github.com/radiodeepunderground/RDU-Audio/releases.atom).

## Prérequis

- Hôte Linux privé, Bash, Python 3.10 ou supérieur, Docker local avec Compose v2, tar et sha256sum. Utilisez un répertoire Compose fiable, accessible en écriture et hors Git. Prévoyez l’espace nécessaire pour sauvegarder tous les volumes à froid. Suspendez les mises à jour et les modifications simultanées.
- Un seul service non privilégié nommé `web`, redémarrage automatique désactivé, volumes nommés, réseau `none` ou `bridge` avec ports limités à la boucle locale. L’image AzuraCast d’origine doit être présente localement avec g++, les en-têtes LADSPA, PHP, Python et Liquidsoap.
- Une seule station privée démarrée, nº 1, un seul super administrateur, page et API publiques désactivées. Icecast, Liquidsoap, encodeurs partagés et point de montage MP3 AutoDJ par défaut. Aucun DJ en direct, redémarrage en attente, traitement personnalisé concurrent ou autre extension. La section personnalisée avant diffusion doit être libre.
- Préparez l’accès HTTPS privé séparément. En réseau `none`, prévoyez un tunnel. L’assistant ne publie aucun port et ne configure ni DNS ni certificat.

## Installation guidée

Dans un terminal interactif sur l’hôte Docker, lancez `bash rdu.sh --lang fr --help` pour afficher l’aide. L’option `--lang fr` ou `--lang en` a priorité sur `RDU_LANG`, puis sur `LC_ALL`, `LC_MESSAGES` et `LANG`. Les variantes françaises sont reconnues. Les autres langues utilisent l’anglais. Cette préférence reste indépendante de la régie.

La commande ci-dessous suit la branche `main`. Pour conserver cette version, utilisez le [lanceur autonome](GUIDE.md#lanceur-autonome) de la préversion installer.13.

### Depuis GitHub

Après sauvegarde, sur l’hôte Linux avec `curl`, cette commande exécute le fichier [install.sh](https://github.com/radiodeepunderground/RDU-Audio/blob/main/install.sh) de la branche principale. Consultez-le avant exécution. Le premier téléchargement doit réussir en entier. Le script contrôle ensuite l’empreinte SHA-256 du lanceur avant de l’exécuter. Cette empreinte provient du même dépôt.

```bash
(rdu=$(curl -qfsSL --proto '=https' https://raw.githubusercontent.com/radiodeepunderground/RDU-Audio/main/install.sh) && RDU_LANG=fr bash -c "$rdu")
```

Pour contrôler sans installer, ajoutez ` -- check` après `"$rdu"` avant la parenthèse finale. Le script conserve le lanceur de cette version pour les contrôles suivants et le retour. Il refuse un fichier modifié ou un lien symbolique. Relancer la même version vérifie l’installation existante sans la mettre à niveau.

```bash
bash "$HOME/RDU-Audio-Lite-v0.1.0-beta.1-installer.13/rdu.sh" --lang fr check
```

**RDU Audio OFF** indique que le traitement intégré d’AzuraCast est actif. Le module RDU est alors omis de la chaîne générée et la régie refuse les commandes. Pour l’utiliser, choisissez **Aucun** dans le traitement audio AutoDJ, enregistrez, redémarrez AutoDJ et actualisez la régie. Un traitement RDU mémorisé peut reprendre. Les changements en attente verrouillent les commandes. La protection ne détecte pas tous les effets Liquidsoap personnalisés.

### Lanceur autonome

Placez `rdu.sh` et `rdu.sh.sha256` de la même version dans un dossier vide. Vérifiez la provenance de l’empreinte par un canal fiable. Le lanceur intègre les sources et ne télécharge aucun code.

```bash
sha256sum -c rdu.sh.sha256 && bash rdu.sh --lang fr check && bash rdu.sh --lang fr install
```

### Archive source et copie Git

Vérifiez `sha256sum -c RDU-Audio-0.1.0-beta.1-installer.13.zip.sha256` avant d’extraire l’archive. Ouvrez le dossier extrait. Le petit lanceur à la racine a besoin des fichiers voisins. Pour une copie Git, vérifiez que la révision contient bien installer.13 dans le guide et dans les deux bandeaux.

```bash
bash rdu.sh --lang fr check && bash rdu.sh --lang fr install
```

### Confirmation et contrôle

Sans action, le lanceur effectue un contrôle. Si plusieurs conteneurs sont détectés, choisissez le numéro du conteneur web **d’origine**. Pour imposer le nom, ajoutez-le après la commande, par exemple `bash rdu.sh --lang fr check MON_CONTENEUR`. Évitez le conteneur temporaire RDU.

Vérifiez la station, le compte et le MP3. Indiquez l’hôte HTTPS privé sans chemin. Recopiez le nom exact du conteneur pour autoriser la coupure. Entrée seule annule la confirmation.

L’assistant compile dans un conteneur sans réseau, prépare un service Compose distinct, arrête l’original, vérifie la sauvegarde à froid, démarre la copie sur les mêmes volumes et insère RDU avant encodage si le traitement natif est désactivé. Il affiche ensuite l’URL. **Gardez l’original arrêté. Ne lancez jamais les deux services sur les mêmes volumes.** Relancer `install` vérifie la copie active sans la redémarrer. Une réinstallation après retrait peut rappeler le dernier traitement mémorisé. Conservez le dossier privé.

## Régie

Ouvrez **Diffusion → Traitement audio RDU** avec le compte détecté. La régie suit la langue du tableau de bord ou du navigateur à la première visite. **FR / EN** mémorise le choix si le stockage local est disponible. La fenêtre séparée utilise la langue du navigateur en l’absence de préférence. Changer de langue conserve les valeurs et la sortie. Les marques, les noms enregistrés, les clés techniques et les unités gardent leur orthographe.

Le bandeau indique **Lite · v0.1.0-beta.1-installer.13** ou **RDU Lite · v0.1.0-beta.1-installer.13** en fenêtre séparée. Le numéro DSP d’un fichier `.rdu` désigne son processeur. **Plein écran** conserve la sélection. Échap rétablit la navigation.

Avec le traitement natif désactivé, sur une installation vierge, vérifiez **Sans traitement**. Utilisez **VU seuls** ou **Lecture** à faible volume. Sélectionnez la façade, cliquez sur **Activer** puis confirmez. Vérifiez **Sortie AutoDJ**. Le processeur choisi reste mémorisé. Dans Sillon, les valeurs activées sont également conservées. Pour garder les modifications suivantes, utilisez **Mémoriser au démarrage**. Le brouillon et les préréglages personnels sont distincts. Le contournement reste temporaire.

**Avant de réactiver Deep**, vérifiez le gain et le limiteur dans la confirmation. Pendant une même session, les réglages temporaires restent en mémoire, même après un détour par Sillon ou Sans traitement. L’aperçu montre les valeurs que Deep utilisera. Si une autre régie modifie le traitement entre-temps, relisez la station. Un redémarrage rappelle les réglages mémorisés ou les valeurs par défaut.

La régie vérifie que le moteur tourne, puis enregistre le processeur choisi avant de demander la bascule audio. En cas d’échec d’écriture, la sortie reste inchangée. Si la réponse se perd après l’écriture, relisez la station avant de réessayer.

| État de la régie | Action |
| --- | --- |
| Deep désactivé | Sélectionner Deep Diastema. Pour basculer la sortie AutoDJ, cliquer sur **Activer** en haut de la régie et confirmer. Ouvrir le panneau seul préserve le son en cours. |
| Deep actif et commandes verrouillées | Cliquer sur **Déverrouiller**. Après un changement externe, vérifier les nouvelles valeurs avant de reprendre. |
| Moteur hors ligne | Attendre la reconnexion et vérifier la station. Les valeurs figées ne permettent aucun réglage. |
| Cadrans dorés sans cadenas | Glisser verticalement ou utiliser les flèches. Un double-clic rétablit la valeur de départ du cadran. **Verrouiller** bloque les gestes sans désactiver le traitement. |

**Session AzuraCast.** Après une mise à jour, rouvrir la régie depuis le tableau de bord. Si la session expire, se reconnecter à AzuraCast et vérifier la sortie active avant de poursuivre. Une commande refusée ne sera pas rejouée automatiquement.

## Fichiers de préréglages

Cette édition accepte les fichiers **Sillon 89** et **Deep Diastema**. La station de destination doit disposer du plugin compatible et des droits de gestion des préréglages.

- **Sillon 89** · Cliquer sur **Exporter .rdu** et choisir les réglages affichés, le brouillon ou un préréglage dans la fenêtre. Cette liste permet de parcourir les préréglages sans les rappeler sur le direct. Donner un nom et cliquer sur **Télécharger .rdu**.
- **Deep Diastema** · Ouvrir **Mes préréglages**, sélectionner un préréglage et cliquer sur **Exporter .rdu**. Enregistrer au préalable un réglage temporaire à conserver. Les boutons JSON historiques restent disponibles.
- **Import** · Choisir **Importer .rdu** ou **Importer .rdu / JSON**. Vérifier la banque indiquée et le nom proposé puis confirmer. Les préréglages existants sont conservés. Le direct, le brouillon et le démarrage restent inchangés. Pour entendre le résultat, rappeler ensuite le préréglage sur le processeur actif. Sur Sillon, la sélection dans la liste principale agit immédiatement en direct.
- **Confidentialité** · Le nom, l’auteur et la description sont lisibles dans le fichier. Les deux derniers champs sont facultatifs. Ne pas y inscrire de données sensibles.

Le format RDU 1 transporte des paramètres nommés, sans contournement. Il accepte Sillon 89 0.1.0 (17 valeurs) et Deep Diastema 0.10.0 (34 valeurs, schéma 7). Les moteurs absents, les versions incompatibles et les valeurs hors limites sont refusés. Les anciennes banques restent lisibles. Un préréglage importé avec auteur ou description ajoute un champ facultatif à sa ligne de banque. Avant tout retour à une ancienne version, sauvegarder la banque et vérifier la prise en charge de ce champ.

**Vérifier un transfert entre installations.** Sur une station de test, importer un fichier de chaque processeur, puis réexporter chaque préréglage sous son nom d’origine. Comparer les fichiers avec `cmp` ou leurs empreintes SHA-256. Réimporter ensuite les téléchargements en acceptant le suffixe `(2)`. Vérifier que les originaux et les copies figurent ensemble dans les banques. Pour comparer une copie, utiliser son propre export de référence puisque le nom fait partie du fichier.

### Chaîne de Deep Diastema

En **Simple** ou **Expert**, cliquez sur le nom d’un module pour le couper, puis à nouveau pour le rétablir. Un bouton doré indique un module actif. Au clavier, utilisez Tab puis Espace ou Entrée. Les boutons sont indisponibles en consultation, en contournement global ou quand les commandes sont verrouillées.

**ENTRÉE** remet le gain d’entrée à 0 dB. **TONALITÉ**, **ESPACE** et **DYNAMIQUE** reprennent les réglages neutres du VST3. Le gain de sortie reste inchangé. Modifier un cadran neutralisé réactive son groupe avec les valeurs précédentes et la nouvelle valeur du cadran. **LIMITEUR** et **RESTAURATION** utilisent les interrupteurs du mode Expert. Couper le limiteur retire la protection contre les crêtes.

Les valeurs précédentes des quatre premiers groupes restent dans la page. Pour les retrouver, réactivez les groupes avant de quitter la façade, de recharger la page ou de rappeler un préréglage. La mémorisation au démarrage enregistre les valeurs en cours, y compris les valeurs neutralisées.

## Affichage en direct

Avec **Lecture** ou **VU seuls**, les barres **Sortie MP3** de Deep et de Sillon utilisent les crêtes gauche et droite du flux décodé avant le réglage de volume. Le spectre, l’image stéréo et la corrélation de Deep suivent ce même retour. Le vumètre du lecteur conserve son intégration progressive et son maintien des crêtes. Il est donc normal que les barres ne montent pas de façon identique.

Les GR, les niveaux internes de Sillon et les LUFS momentanés et court terme proviennent du moteur. Le navigateur choisit le relevé le plus proche du passage écouté. **GR ~2,80 s estimé** indique le calage initial. Sur un passage contrasté, compter environ 20 à 30 secondes pour Sillon. Sur un rythme répétitif, la première mesure peut prendre plus d’une minute.

- **Mesuré** indique que plusieurs comparaisons concordent. Sillon vérifie deux portions distinctes du signal avant un grand changement de délai.
- **Conservé** indique que Sillon garde la dernière valeur fiable faute de confirmation récente. Les réductions de gain continuent d’évoluer. Le lecteur reprend automatiquement les mesures dès que le signal le permet.
- Un tiret indique un relevé indisponible, notamment au démarrage ou après une coupure. Aucune valeur de GR n’est déduite du niveau du MP3.

Les voyants PCM et TP, le maximum dBTP et le niveau intégré restent des indications directes du moteur avant encodage. À l’arrêt du lecteur, les autres mesures reviennent aussi en direct DSP. Les graphiques sont calculés localement, sans seconde connexion, sans enregistrement sonore et sans modification du signal.

## Sillon 89 · DSP 2

**GR** indique la réduction de gain en dB sous les vumètres gauche et droit. Dans **Prisme**, **Régie** et **Modulation**, la barre représente la plus forte atténuation nette appliquée à une bande sur le bloc mesuré. Les gains positifs ne sont pas comptés. Dans **Sortie**, elle suit uniquement le limiteur, indépendamment du gain manuel. La barre va de 0 à 12 dB et le chiffre reste lisible au-delà. Une valeur de 0,0 indique une atténuation nulle ou trop faible pour s’afficher au dixième. Un tiret indique un étage coupé, le contournement ou une mesure indisponible. Ne pas additionner ces quatre valeurs.

Pour essayer, ouvrir Sillon 89, vérifier les réglages proposés et activer le bloc. **Impact** agit avec Densité, **Retour** avec Niveau et **Relief** avec Intensité. Les réglages mémorisés restent compatibles. Le plafond de −6 à −2 dBTP porte sur le PCM traité. Le contournement restitue le signal d’entrée après fondu et délai, sans limitation. Reprendre l’écoute à faible volume.

## Deep Diastema · DSP 1

- **GR Comp dB** indique la plus forte réduction appliquée parmi les trois bandes après mélange parallèle. **GR Lim dB** indique la réduction du limiteur. Ce sont deux lectures instantanées en dB. Ne pas les additionner. Elles peuvent rester à zéro si le signal ne déclenche pas le traitement.
- **Plafond** concerne les crêtes reconstruites du PCM avec le limiteur actif. La détection utilise deux filtres, dont un à 8×. À 0 ms, le moteur conserve une courte rampe de sécurité de quelques échantillons. Le délai fixe reste le même. Vérifier séparément le MP3 décodé.
- **Restauration** vise les courts sommets écrêtés. **Désécrêtage** règle la hauteur maximale reconstruite avec une transition progressive, jusqu’à 25 % de la hauteur du plateau à 100 %. **Mélange** dose linéairement le signal restauré. L’un ou l’autre à zéro restitue le signal de cette étape. Les mémoires gardent leurs valeurs. Avec Restauration actif à intensité intermédiaire, le rendu peut changer.

## Installation avancée

Depuis les sources extraites, relevez le nom du conteneur web d’origine avec `docker ps -a`. Remplacez `MON_CONTENEUR` et `studio.invalid`. Vérifiez les prérequis. Les commandes Python utilisent le même assistant. L’option `--yes` confirme directement l’interruption. Le lanceur guidé refuse cette option.

```bash
python3 tools/install.py --lang fr check MON_CONTENEUR &&
python3 tools/install.py --lang fr install MON_CONTENEUR --host studio.invalid --yes
```

Pour le retour avancé, rétablissez les réglages AutoDJ initiaux puis, si RDU est disponible, confirmez **Sans traitement**.

```bash
python3 tools/install.py --lang fr rollback MON_CONTENEUR --yes
```

### Retour guidé et restauration d’urgence

Le lanceur conserve dans le répertoire caché `.rdu-audio-…` du projet Compose le dossier privé de l’installation, la sauvegarde à froid et les fichiers de configuration. Après installation depuis GitHub, ouvrir d’abord `cd "$HOME/RDU-Audio-Lite-v0.1.0-beta.1-installer.13"`. Garder cet ensemble confidentiel, hors du dépôt. Exporter aussi les préréglages `.rdu` et sauvegarder les réglages récents. L’archive initiale précède les imports ultérieurs.

| Situation | Conduite à tenir |
| --- | --- |
| La copie Lite fonctionne | Rétablir les réglages AutoDJ initiaux et appliquer les changements. Si RDU est disponible, confirmer **Sans traitement**. Lancer `bash rdu.sh --lang fr check MON_CONTENEUR` puis `bash rdu.sh --lang fr rollback MON_CONTENEUR` avec le nom de l’original. Confirmer la coupure. Le lanceur vérifie le graphe, retire la ligne RDU, arrête la copie et démarre l’original. |
| Installation interrompue ou AutoDJ en panne | Garder l’original arrêté. Lancer `bash rdu.sh --lang fr rollback MON_CONTENEUR` avec le lanceur de cette installation. La récupération vérifie la chaîne via PHP et la base. Elle peut redémarrer la copie pour vérifier et retirer RDU avant de relancer l’original. Si le contrôle échoue, ne pas forcer le démarrage. |
| La copie ne redémarre plus | Utiliser la sauvegarde à froid sur des volumes distincts, selon la procédure ci-dessous. |
| Le graphe ou les montages divergent | Interrompre la procédure et comparer les configurations. Préserver toute modification concurrente. |

**Restauration hors ligne.** Le lanceur crée la sauvegarde pendant l’installation. La récupération de l’archive est une opération manuelle.

1. Identifier le dossier privé de la bonne installation. Depuis ce dossier, vérifier `sha256sum -c SHA256SUMS`. En cas d’échec, interrompre la restauration.
2. Préparer un projet isolé avec l’image et la configuration sauvegardées. Affecter à chaque destination un volume neuf et vide. Vérifier les chemins de l’archive et les montages résolus avant extraction.
3. Restaurer `volumes.tar.gz` hors ligne en préservant les droits et propriétaires. Ne jamais extraire sur une station active. Comparer les données à l’archive avant de démarrer la copie restaurée.
4. Vérifier la station, la base, le graphe Liquidsoap sans insertion RDU et les flux Icecast. N’importer des préréglages récents que dans une installation compatible.

### Mesurer la charge de Liquidsoap

Pour un premier essai, garder une seule instance de test active sur l’hôte. Vérifier les deux flux et relever les heures des messages `we must catchup`. Examiner en particulier la charge CPU pendant les quatre premières secondes de chaque minute. Une moyenne sur une minute peut masquer ce pic.

Le [test de quatre heures](VALIDATION.md#endurance-de-quatre-heures) a réussi les 242 contrôles de la sonde, avec 355 alertes d’horloge. Lors du [comparatif](VALIDATION.md#comparatif-liquidsoap), le nombre d’alertes en 30 minutes est passé de 45 à zéro après la mise au repos des huit autres bancs. La station principale restait en service. Ce résultat dépend de la charge de cet hôte.

**Sans traitement** envoie le signal direct aux encodeurs. Lite continue de calculer les deux moteurs pour assurer les transitions. Pour mesurer le coût du module, comparer avec une station équivalente dépourvue de l’insertion LADSPA, à source et débits identiques.

## Banc jetable

Sur une machine Linux distincte, prévoyez l’accès à Docker, Bash, Python 3, un compilateur C++20 et les en-têtes LADSPA. L’essai démarre un nouvel AzuraCast sans réseau avec une source silencieuse. Il crée des utilisateurs temporaires et une station, teste les commandes HTTPS, puis arrête le conteneur. Le conteneur arrêté et ses volumes restent sur le banc. Aucune instance existante n’est utilisée. Gardez le dossier de compilation privé.

```bash
docker pull ghcr.io/azuracast/azuracast:0.24.1
bash tools/lab.sh
```

## Fonctionnement

Un seul module LADSPA calcule les deux traitements sur la même entrée stéréo. Les deux sorties et le chemin direct partagent un délai fixe de 60 échantillons plus 10 ms arrondies à l’échantillon. Le sélecteur effectue une transition de 10 ms entre ces chemins alignés. Les deux moteurs consomment du processeur même en mode direct.

| Chemin | Commandes | Comportement |
| --- | --- | --- |
| Sillon 89 | 12 réglages continus, 5 interrupteurs et contournement temporaire | Réglage en direct sur le chemin actif. Protection permanente en traitement, plafond maximal de −2 dBTP. |
| Deep Diastema | 35 paramètres dont le contournement et 6 boutons de chaîne | Gains d’entrée et de sortie indépendants. Les commandes deviennent accessibles après confirmation du moteur. Verrouillez-les pour éviter les gestes involontaires. |
| Sans traitement | Aucun processeur sélectionné | Entrée stéréo retardée sans limitation. |

Certains paramètres dépendent de leur étage. La cible de niveau suppose un gain automatique actif et une marge suffisante. Le lecteur ouvre une connexion au MP3 de la même origine, y compris en mode VU seuls. Ce retour peut avoir du retard sur les mesures du moteur.

## Préparation manuelle du kit

Vérifiez les droits, le numéro de station, son identifiant court, le compte, le domaine et le chemin MP3 sur une instance de test vierge. Sauvegardez Compose, la base, les données de station et les réglages Liquidsoap. Vérifiez l’absence de conflit avec l’identifiant LADSPA local. Compilez sous Linux avec une architecture et une libc compatibles. Les valeurs sont des exemples.

```bash
bash tools/build-linux.sh test studio.invalid 1 test.mp3
```

La commande affiche le chemin du kit privé dans `build/`. Elle attend l’identifiant court de la station, l’hôte HTTPS sans protocole, le numéro de compte et le montage MP3 sans barre oblique initiale. La station reste inchangée.

| Fichier | Destination |
| --- | --- |
| `plugin/` | Montage en lecture seule sur `/var/azuracast/www/plugins/rdu-beta` |
| `rdubeta.so` | Montage en lecture seule sur `/usr/lib/ladspa/rdubeta.so` |
| `processor.liq` | Une ligne dans la section personnalisée avant diffusion, après le fondu et avant l’encodage |
| `SHA256SUMS` | Vérifier depuis le dossier du kit avec `sha256sum -c SHA256SUMS` |

1. Garder le kit hors du conteneur à un emplacement durable et privé. Ajouter les deux montages au service web dans un fichier complémentaire Compose. Préserver les montages existants et contrôler la configuration effective avant de recréer le conteneur de test.
2. Dans le dossier persistant `config` de la station, créer `.rdu-beta` en mode 0700 sous le compte AzuraCast. Vérifier que Liquidsoap et PHP utilisent ce même UID. Garder ce dossier hors Git.
3. Contrôler `liquidsoap -h ladspa.rdubeta` dans le conteneur. Utiliser les encodeurs partagés sans autre traitement. Insérer `# RDU Audio Lite - managed` une seule fois dans la section avant diffusion. Valider le graphe généré, redémarrer l’AutoDJ de test et vérifier le socket et les deux canaux.
4. Recharger le tableau de bord. Vérifier la station, le compte, la sortie, le montage MP3, les préréglages et le rappel au démarrage. La régie séparée autorisée se trouve sur `/deep-diastema/station/1/rack`.

**Retour manuel.** Confirmer **Sans traitement**. Retirer uniquement le commentaire de gestion RDU, valider le graphe rétabli, redémarrer l’AutoDJ de test et vérifier les sorties avant de retirer les deux montages. Conserver le répertoire des réglages. Après une mise à jour AzuraCast, revérifier montages, UID, menu, session, graphe, son et rappel. Une modification de l’interface peut nécessiter une adaptation.

## Développement

La suite locale utilise Bash, C++20, PHP en ligne de commande avec sockets, intl et mbstring, Python 3, Node.js, npm et FFmpeg avec le MP3. Sous Linux, prévoir les en-têtes LADSPA. Le test utilise Chrome installé sous macOS ou Chromium de Playwright sous Linux.

```bash
npm ci --ignore-scripts
# Sous Linux avec les dépendances Chromium installées
npx --no-install playwright install chromium
bash tools/verify.sh
bash tools/sanitize.sh
```

La commande sans navigateur est `bash tools/verify.sh --engine-only`. Le paquet provient de l’index Git. Vérifier les fichiers, indexer uniquement les sources prévues, puis lancer `python3 tools/pack.py`. Le paquet, le lanceur autonome et les empreintes arrivent dans `build/`. Comparer ou remplacer ensemble les deux fichiers de `dist/`, exclus de l’archive embarquée. Mettre à jour la version et le SHA-256 dans `install.sh`, également exclu, puis lancer `python3 tests/github.py` depuis la copie Git pour tester les deux commandes sans réseau. Ne jamais distribuer les données de liaison de station, identifiants générés, bases, sauvegardes ou fichiers compilés des kits de développement.

## Licence

Tout le code de RDU Audio Lite est distribué sous [licence GNU GPL version 3 uniquement](LICENSE-DEEP) (`GPL-3.0-only`). Cette licence couvre les deux processeurs, la console, le module LADSPA, les outils d’installation et les tests. La bêta est destinée aux stations de test isolées. Les dépendances gardent leur licence. AzuraCast, Liquidsoap et les kits de développement LADSPA et Steinberg sont exclus du paquet. Le texte de référence de la licence reste en anglais.
