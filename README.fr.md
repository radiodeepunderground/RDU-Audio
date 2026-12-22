<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="rdu-dark.svg">
    <img src="rdu-light.svg" alt="RDU · Resonance Dynamics Unit" width="370">
  </picture>
</p>

<h1 align="center">RDU Audio pour AzuraCast</h1>

<p align="center"><strong>Lite · v0.1.0-beta.1-installer.13</strong><br>
<a href="README.md">English</a> · <a href="GUIDE.md">Guide complet</a> · <a href="VALIDATION.md">Résultats des essais</a></p>

RDU Audio réunit **Deep Diastema** et **Sillon 89** dans [AzuraCast](https://azuracast.com/) pour les webradios de deep house et de musique électronique. Vous pouvez examiner un processeur pendant que l’autre reste actif. La sortie AutoDJ change après confirmation.

**Bêta réservée à une station privée de test hors antenne.** L’installation et le retour arrière interrompent la station. Utilisez une instance de test vierge. Le lanceur ne met pas à niveau une installation existante.

## Installation

La commande ci-dessous suit la branche `main`. Pour conserver cette version, utilisez le [lanceur autonome](GUIDE.md#lanceur-autonome) de la préversion installer.13.

Sur l’hôte Linux d’un [AzuraCast déjà installé](https://azuracast.com/docs/getting-started/installation/docker/), ouvrez un terminal interactif avec accès à Docker local. Vérifiez les [prérequis](GUIDE.md#prérequis) et sauvegardez la station privée nº 1. La commande nécessite `curl` et Python 3.10 ou supérieur.

```bash
(rdu=$(curl -qfsSL --proto '=https' https://raw.githubusercontent.com/radiodeepunderground/RDU-Audio/main/install.sh) && RDU_LANG=fr bash -c "$rdu")
```

1. Le script GitHub télécharge le lanceur autonome, vérifie son SHA-256 et le conserve dans votre dossier personnel. Aucun clonage ni décompactage manuel.
2. Choisissez le conteneur web **d’origine** et indiquez l’hôte HTTPS privé. Vérifiez la station et le compte. **Entrée annule** à la demande de confirmation. Recopier le nom exact du conteneur autorise la coupure.
3. L’assistant compile hors réseau, arrête l’original, vérifie la sauvegarde à froid et démarre la copie sur les mêmes volumes. **Gardez l’original arrêté** et conservez le dossier privé de sauvegarde.

**Nouveautés d’installer.13** — Calcul des crêtes optimisé pour les deux moteurs. La régie peut signaler une nouvelle version, y compris les bêtas. Ouvrez **Mises à jour** pour activer la vérification quotidienne facultative. Sur une ancienne version, abonnez-vous aux [publications GitHub](https://github.com/radiodeepunderground/RDU-Audio/releases) via **Watch → Custom → Releases**.

Si le traitement audio intégré à AutoDJ est actif, RDU reste **OFF** et la régie verrouille les commandes. Pour utiliser RDU, choisissez **Aucun** dans le traitement audio AutoDJ, enregistrez, redémarrez AutoDJ puis actualisez la régie. Un traitement RDU mémorisé peut reprendre.

Consultez le [guide](GUIDE.md#installation-guidée) pour vérifier sans installer ou utiliser les sources hors ligne. Le [paquet bilingue installer.10](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.10) reste disponible avec sa documentation d’origine.

## Dans AzuraCast

Ouvrez **Diffusion → Traitement audio RDU**. Le sélecteur **FR / EN** garde votre choix dans le navigateur, indépendamment de la langue de l’assistant.

1. Si le traitement natif est désactivé, vérifiez **Sans traitement** sur une installation vierge. **VU seuls** mesure le retour MP3 sans le faire entendre.
2. Choisissez le processeur, cliquez sur **Activer** puis confirmez. Vérifiez **Sortie AutoDJ** avant de régler le direct.
3. Utilisez **Mémoriser au démarrage** avant de basculer. Une réinstallation peut rappeler le dernier traitement mémorisé.

![Deep Diastema en mode Simple avec les mesures du retour MP3](deep-diastema-fr.png)

**Deep Diastema** propose six cadrans en mode **Simple**. Le mode **Expert** donne accès aux réglages détaillés. Cliquez sur un bouton de la chaîne pour neutraliser un module, puis réactivez-le avant de quitter la page pour retrouver ses valeurs. Couper le limiteur retire la protection contre les crêtes.

![Sillon 89 et ses six étages de mesure](sillon-89-fr.png)

**Sillon 89** présente ses étages de haut en bas, de l’égalisation à la sortie. Les quatre indicateurs GR suivent les réductions de gain du moteur. « Conservé » indique que la régie utilise le dernier délai fiable pour les aligner sur le retour MP3. Les captures proviennent du banc local sur signaux synthétiques.

## Échanger et restaurer

Utilisez **Exporter .rdu** dans Sillon ou **Mes préréglages** dans Deep. Chaque fichier contient les réglages d’un processeur. Le nom, l’auteur et la description sont lisibles. Un import ajoute une entrée sans changer le direct. Dans Sillon, la liste principale applique immédiatement le choix si le processeur est actif.

Pour revenir à l’original, rétablissez les réglages AutoDJ initiaux. Si RDU est disponible, confirmez **Sans traitement**. Après l’installation par terminal, utilisez le même conteneur d’origine et suivez le [guide de restauration](GUIDE.md#retour-guidé-et-restauration-durgence).

```bash
bash "$HOME/RDU-Audio-Lite-v0.1.0-beta.1-installer.13/rdu.sh" --lang fr rollback
```

## État de la bêta

Lors de [deux heures sur AzuraCast](VALIDATION.md), les deux sorties MP3 ont été décodées sans erreur. Aucun rattrapage Liquidsoap sur 120 relevés. Essai hors antenne sur bruit rose. Le test de 18 h concerne installer.9.

Pour [signaler un problème](https://github.com/radiodeepunderground/RDU-Audio/issues), indiquez les versions de Lite et d’AzuraCast, la langue, la méthode d’installation et les étapes de reproduction. Retirez les secrets, adresses privées et données de station. Ne joignez ni sauvegarde ni configuration complète.

Tout le code Lite est sous [GNU GPL version 3 uniquement](LICENSE-DEEP) (`GPL-3.0-only`). Voir le [guide](GUIDE.md#licence) pour les dépendances.
