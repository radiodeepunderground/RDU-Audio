<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="rdu-dark.svg">
    <img src="rdu-light.svg" alt="RDU · Resonance Dynamics Unit" width="370">
  </picture>
</p>

<h1 align="center">RDU Audio pour AzuraCast</h1>

<p align="center"><strong>Lite · v0.1.0-beta.1-installer.10</strong><br>
<a href="README.md">English</a> · <a href="GUIDE.md">Guide complet</a> · <a href="VALIDATION.md">Résultats des essais</a></p>

RDU Audio réunit **Deep Diastema** et **Sillon 89** dans [AzuraCast](https://azuracast.com/) pour les webradios de deep house et de musique électronique. Vous pouvez examiner un processeur pendant que l’autre reste actif. La sortie AutoDJ change après confirmation.

**Bêta réservée à une station privée de test hors antenne.** L’installation et le retour arrière interrompent la station. Utilisez une instance de test vierge. Le lanceur ne met pas à niveau une installation existante.

## Installation

[Téléchargez le paquet bilingue Lite](https://github.com/radiodeepunderground/RDU-Audio/releases/download/v0.1.0-beta.1-installer.10/RDU-Audio-Lite-installer.10-FR-EN.zip) et décompressez-le. Ouvrez `Documentation.html` pour consulter le guide hors ligne.

Utilisez une copie isolée existante sous Linux, avec Docker Compose, une station privée nº 1, Liquidsoap, Icecast, un MP3 par défaut et un accès HTTPS privé. Consultez les [prérequis](GUIDE.md#prérequis) avant de commencer. L’[installation d’AzuraCast](https://azuracast.com/docs/getting-started/installation/docker/) est distincte.

Dans un terminal interactif sur l’hôte Docker, ouvrez le dossier contenant le lanceur autonome et son empreinte de même version. Vérifiez la provenance du fichier de contrôle.

```bash
sha256sum -c rdu.sh.sha256 && bash rdu.sh --lang fr check && bash rdu.sh --lang fr install
```

Depuis les sources extraites, vérifiez l’archive avant extraction, puis lancez les deux commandes Bash sans le contrôle du lanceur autonome. Choisissez le conteneur web **d’origine**. Vérifiez la station et l’hôte, puis recopiez le nom exact du conteneur pour autoriser la coupure. Entrée seule annule la confirmation.

L’assistant compile hors réseau et vérifie une sauvegarde à froid. Il lance une copie sur les mêmes volumes. **Gardez l’original arrêté** et conservez le dossier privé de sauvegarde. Relancer la commande vérifie une installation existante sans la mettre à niveau.

## Dans AzuraCast

Ouvrez **Diffusion → Traitement audio RDU**. Le sélecteur **FR / EN** garde votre choix dans le navigateur, indépendamment de la langue de l’assistant.

1. Vérifiez **Sans traitement** sur une installation vierge. **VU seuls** mesure le retour MP3 sans le faire entendre.
2. Choisissez le processeur, cliquez sur **Activer** puis confirmez. Vérifiez **Sortie AutoDJ** avant de régler le direct.
3. Utilisez **Mémoriser au démarrage** avant de basculer. Une réinstallation peut rappeler le dernier traitement mémorisé.

![Deep Diastema en mode Simple avec les mesures du retour MP3](deep-diastema-fr.png)

**Deep Diastema** propose six cadrans en mode **Simple**. Le mode **Expert** donne accès aux réglages détaillés. Cliquez sur un bouton de la chaîne pour neutraliser un module, puis réactivez-le avant de quitter la page pour retrouver ses valeurs. Couper le limiteur retire la protection contre les crêtes.

![Sillon 89 et ses six étages de mesure](sillon-89-fr.png)

**Sillon 89** présente ses étages de haut en bas, de l’égalisation à la sortie. Les quatre indicateurs GR suivent les réductions de gain du moteur. « Conservé » indique que la régie utilise le dernier délai fiable pour les aligner sur le retour MP3. Les captures proviennent du banc local sur signaux synthétiques.

## Échanger et restaurer

Utilisez **Exporter .rdu** dans Sillon ou **Mes préréglages** dans Deep. Chaque fichier contient les réglages d’un processeur. Le nom, l’auteur et la description sont lisibles. Un import ajoute une entrée sans changer le direct. Dans Sillon, la liste principale applique immédiatement le choix si le processeur est actif.

Pour revenir à l’original, confirmez **Sans traitement** et lancez `bash rdu.sh --lang fr rollback` avec le même conteneur d’origine. En cas d’échec, suivez le [guide de restauration](GUIDE.md#retour-guidé-et-restauration-durgence).

## État de la bêta

Le [rapport de test](VALIDATION.md) décrit une installation isolée sur AzuraCast 0.24.1. L’essai de 18 h concerne installer.9. Testez votre station hors antenne avant d’envisager toute diffusion.

Pour [signaler un problème](https://github.com/radiodeepunderground/RDU-Audio/issues), indiquez les versions de Lite et d’AzuraCast, la langue, la méthode d’installation et les étapes de reproduction. Retirez les secrets, adresses privées et données de station. Ne joignez ni sauvegarde ni configuration complète.

Tout le code Lite est sous [GNU GPL version 3 uniquement](LICENSE-DEEP) (`GPL-3.0-only`). Voir le [guide](GUIDE.md#licence) pour les dépendances.
