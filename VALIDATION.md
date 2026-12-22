# RDU Audio Lite · installer.13

[English](VALIDATION.en.md) · [Guide](GUIDE.md) · [Présentation](README.fr.md)

## Installer.13 · contrôles à reproduire

Le test FIR compare les deux filtres au calcul scalaire, y compris au retour du silence. Le test du navigateur simule les publications GitHub, la perte de réseau et le changement de langue. Les relevés d’endurance ci-dessous concernent les versions précédentes. Consultez la publication GitHub pour les résultats de cette version.

## Installer.12 · essais locaux

- Les 32 tests de l’assistant simulent Docker. Ils couvrent notamment une réponse perdue après écriture, un redémarrage de la copie sans AutoDJ et le refus de restaurer une chaîne modifiée. Les 14 essais du terminal utilisent des téléchargements simulés.
- L’aperçu de Deep indique bien une sortie temporaire à +6 dB et un limiteur coupé, puis le moteur reprend les mêmes réglages. Le test vérifie aussi le rappel des valeurs enregistrées après redémarrage et le rejet d’une ancienne confirmation.
- Les essais du moteur simulent une écriture impossible à l’activation et au retrait, puis vérifient la reprise. La régie et le verrou AutoDJ ont été testés dans Chrome, avec des requêtes interceptées.
- À 44,1 et 48 kHz, le test [protection](tests/protection.py) mesure le signal PCM reconstruit par FFmpeg ×8 dès le premier échantillon de l’activation ou de l’abaissement du plafond. Avec un signal au quart de la fréquence d’échantillonnage et une anticipation de 0, 3 ou 10 ms, le maximum observé est de −6,256 dBTP pour −6 dBTP demandés.

## Installer.12 · Deux heures sur AzuraCast le 21 décembre 2026

Le lanceur a installé Lite sur une station privée neuve, sans réseau externe ni port publié. La sauvegarde à froid a été vérifiée. Le second contrôle a reconnu l’installation sans redémarrage. AzuraCast 0.24.1 et Liquidsoap 2.4.6 ont traité du bruit rose à 44,1 kHz.

| Traitement | Relevés espacés d’une minute | CPU moyen / maximum | Rattrapages Liquidsoap |
| --- | --- | --- | --- |
| Sillon 89 | 60 sur 60 | 21,32 % / 23,63 % | 0 |
| Deep Diastema · RDU Signature Deep Punch | 60 sur 60 | 21,60 % / 23,68 % | 0 |

Les sorties MP3 à 256 et 128 kbit/s ont été décodées en continu, sans erreur ni seconde entière de silence détectée. Les compteurs DSP ont progressé à chaque relevé. Après retour sans traitement, les banques et les fichiers de démarrage correspondaient à l’état initial. Liquidsoap, Icecast et PHP-FPM ont conservé leurs processus.

Le CPU couvre tout le conteneur, décodeurs compris. 100 % représente un cœur. Le maximum est une moyenne sur une minute. La mémoire résidente de Liquidsoap a augmenté de 824 Kio. Seule la documentation embarquée a changé depuis cet essai.

**Limites** — Essai synthétique hors antenne sans métadonnées ICY. Il ne permet pas d’exclure des microcoupures ni de juger la qualité à l’écoute. La récupération après panne AutoDJ et la désinstallation restent à vérifier sur cette version en conditions réelles. Les sections suivantes concernent les versions antérieures.

## Installer.10 · Essai sur AzuraCast 0.24.1 du 21 décembre 2026

Sur une station privée neuve, sans port publié, le lanceur français a vérifié la sauvegarde à froid et installé une seule insertion LADSPA. La réexécution anglaise a conservé les processus. Le retour guidé en anglais a rétabli la configuration d’origine.

Dans Chrome, les deux langues ont été contrôlées dans la régie intégrée et séparée, en plein écran et à des largeurs mobiles simulées. Les essais ont couvert la mémorisation de la langue, les mesures MP3, les droits, la protection CSRF, les 17 réglages Sillon et le contournement, les 35 valeurs Deep et les six modules. Les échanges `.rdu` et JSON ont conservé les paramètres. Les banques et le démarrage ont gardé leurs empreintes après redémarrage. Quatorze opérations de fichier ou de banque invalides ont été refusées.

Les deux sorties MP3 stéréo à 44,1 kHz, 128 et 256 kbit/s ont chacune fourni 88 200 trames en deux secondes, avec un signal non nul sur chaque canal. **La station utilise un bruit synthétique fixe sans liste musicale.** AzuraCast signale l’attente du prochain titre après environ 100 secondes. La même alerte a été reproduite sur la station d’origine sans Lite. Ce test ne couvre ni l’enchaînement réel des titres, ni l’endurance de cette version, ni la qualité à l’écoute.

## Endurance distincte sur installer.9

Du 20 au 21 décembre 2026, 12 h de Sillon 89 puis 6 h de Deep Diastema sur signal synthétique. Les 1 080 relevés ne montrent aucun rattrapage Liquidsoap, aucune erreur de décodage et aucune seconde entière avec un canal nul. L’arrêt demandé à 18 h a rétabli la sortie directe. La durée initialement prévue de 24 h n’a pas été atteinte.

## Contrôle local de la version bilingue installer.10

Essais hors ligne sur macOS avec Chrome, PHP et un moteur de test C++ sur signaux synthétiques. Le navigateur intercepte les requêtes. Les essais de l’assistant simulent Docker et la station.

- Les deux langues ont été vérifiées dans la régie, y compris les six boutons de chaîne, les infobulles, les canaux, les décimales et le basculement pendant les mesures MP3. Les commandes de chaîne tiennent dans les largeurs testées de 320, 390, 768 et 1 400 pixels.
- Après changement de langue, une erreur simulée HTTP 503 masque les anciennes valeurs de la bibliothèque. L’actualisation rétablit les textes dans la bonne langue. Le moteur conserve ses valeurs sans envoi de réglage pendant le changement.
- Les 18 tests de l’assistant couvrent les deux langues, la confirmation, les refus, la nouvelle exécution et le retour. Les 17 diagnostics de station sont recensés dans le dictionnaire bilingue.
- Les suites locales ont vérifié les 17 commandes de Sillon et son contournement, les 35 paramètres de Deep, les échanges de fichiers, les transitions, la synchronisation, les contrôles mémoire et les comportements sur quatre fréquences et huit tailles de bloc.

Les résultats suivants concernent les versions indiquées. Les anciens noms de commandes et messages sont conservés à titre historique.

---

# RDU Audio 0.1.0-beta.1 · historique de validation des 19 et 20 décembre 2026

**Bêta pour stations de test isolées.** Deux traitements dans la régie, avec un chemin direct. La bêta produit un module Linux et une extension AzuraCast. La configuration et les enregistrements des radios sont exclus. Les résultats ci-dessous concernent cette bêta sauf mention explicite.

[Installation installer.9](#installation-de-lite-installer9) · [Cadenas Deep](#cadenas-deep) · [Presets .rdu](#presets-rdu-sur-installer9) · [Journaux](#journaux-du-banc-installer9) · [Essais antérieurs](#installation-autonome-du-20-décembre) · [Endurance](#endurance-de-quatre-heures) · [Comparatif Liquidsoap](#comparatif-liquidsoap) · [Restauration](#restauration-et-retour-guidé) · [Guide](GUIDE.md)

Les essais d’endurance, de restauration et de charge portent sur le code de la révision 833ff40. Les mises à jour de la documentation modifient l’empreinte du lanceur autonome. Vérifier chaque téléchargement avec le fichier de contrôle de la même révision.

## Installation de Lite installer.9

**Deux installations autonomes réussies le 20 décembre 2026.** Le dernier essai a utilisé le ZIP documentaire de la [préversion installer.9](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.9), téléchargé à nouveau depuis GitHub. Seuls `rdu.sh` et `rdu.sh.sha256` ont été transférés dans un dossier vide pour chaque installation. Les derniers essais par archive des sources et par clone Git portaient sur installer.7.

| Vérification | Dernier essai · [39a14ee](https://github.com/radiodeepunderground/RDU-Audio/commit/39a14ee5a8eb9ed522270ebf26248505fd823b6f) | Premier essai · [1d32fda](https://github.com/radiodeepunderground/RDU-Audio/commit/1d32fda49f413c83c541ee24b075084440b5f0d2) |
| --- | --- | --- |
| Provenance | `RDU-Audio-Lite-installer.9-docs.zip` | Fichiers individuels de la préversion |
| Taille du script | 831 787 octets | 829 681 octets |
| Sauvegarde à froid vérifiée | 5 003 326 octets | 5 007 275 octets |
| Installation et redémarrage | Réussis | Réussis |

**Conditions communes.** AzuraCast 0.24.1 sous Linux x86-64, Docker Compose, Liquidsoap 2.4.6 et Icecast. Chaque station de test utilisait sa propre base neuve, dix volumes dédiés et un signal de bruit rose hors antenne. Avant chaque installation, deux sources Icecast étaient actives. Aucun module RDU, plugin ou réglage antérieur n’était présent.

| Étape | Résultat observé |
| --- | --- |
| Téléchargement | Contrôle SHA-256 réussi avant et après transfert dans un dossier vide. Les 96 fichiers embarqués correspondaient aux sources publiées. |
| Installation | Contrôle initial, compilation hors réseau et vérification de la sauvegarde à froid réussis. Les 18 fichiers du plugin correspondaient à l’archive. Le conteneur d’origine est resté arrêté. |
| Premier accès | Un seul menu dans AzuraCast. Sortie **Sans traitement** et banques personnelles vides. |
| AutoDJ | 17 commandes Sillon 89 et son bypass, puis 35 commandes Deep Diastema vérifiées. Retour sans traitement. |
| Nouvelle exécution | `install` puis `check` ont conservé les processus PHP-FPM, AutoDJ et Icecast, les banques et les réglages de démarrage. |
| Redémarrage volontaire | Les empreintes des banques et du démarrage sont restées identiques. Les deux flux MP3 stéréo à 44,1 kHz, 128 et 256 kbit/s, ont fourni chacun 88 200 trames décodées en deux secondes. |

**Version dans Chrome.** Avant et après le redémarrage, la régie intégrée affichait `Lite · v0.1.0-beta.1-installer.9` et la fenêtre séparée `RDU Lite · v0.1.0-beta.1-installer.9`. Les contrôles ont couvert le français, l’anglais, les trois sélections du rack, le plein écran natif et des fenêtres réduites à 390 et 360 px sur ordinateur.

**Empreintes SHA-256 des scripts testés**

- Dernier essai, `39a14ee` · `f8bd807c6888333c75327455614783617ff55d281e8cc678bc872922a823133e`
- Premier essai, `1d32fda` · `80916c2c99dbf83924e154b2620a372e803fbd2097003bd146b3d5685376f096`

**[Téléchargement de la bêta publique](https://github.com/radiodeepunderground/RDU-Audio/releases/download/v0.1.0-beta.1-installer.9/RDU-Audio-Lite-installer.9-public.zip)** · `RDU-Audio-Lite-installer.9-public.zip` contient le lanceur avec le guide public. La version `RDU-Audio-Lite-installer.9-docs-2.zip` conserve le bilan précédent. Depuis l’essai de `39a14ee`, seuls le README, le guide et le rapport ont changé dans les archives embarquées. Les essais sur AzuraCast concernent les deux scripts identifiés ci-dessus. Voir le [guide du script autonome](GUIDE.md#lanceur-autonome).

## Cadenas Deep

| État de Deep | Vérification dans Chrome |
| --- | --- |
| Désactivé | Six cadenas Smart visibles, y compris à 390 px. Lors du dernier essai, les six onglets Expert affichaient chacun six cadenas, soit 34 réglages distincts puisque certains figurent dans plusieurs onglets. La consigne en français et en anglais renvoyait au bouton **Activer**. L’ouverture du panneau a conservé la sortie. |
| Actif et verrouillé manuellement | Six cadenas et consigne **Déverrouiller**. Dans les deux états verrouillés, glisser sur Chaleur et double-cliquer sur Clarté n’a envoyé aucune commande de réglage. |
| Actif et déverrouillé | Six cadrans disponibles. AutoDJ a confirmé le passage de Chaleur de 45 à 47 % et de Clarté de 48 à 50 %. Les deux aiguilles ont tourné de 5,4° chacune. |
| Retour aux valeurs initiales | Après le double-clic sur chaque cadran, les 35 valeurs correspondaient au relevé initial. Retour **Sans traitement** et banques inchangées. Les six cadenas Smart étaient encore visibles après redémarrage. |

Voir les [gestes de réglage et les états de la régie](GUIDE.md#régie).

## Presets RDU sur installer.9

1. **Importer et réexporter.** Dans les banques vides, importer un preset Sillon 89 et un preset Deep Diastema, puis les réexporter. Le test a conservé les valeurs et les métadonnées, avec un nouveau nom choisi pour Deep à l’import.
2. **Réimporter comme copies.** Le suffixe `(2)` a permis de conserver les deux originaux. Les quatre imports ont préservé la sortie, le brouillon, la session, la révision et le démarrage. Les quatre exports du dernier essai correspondaient octet pour octet à leurs équivalents sur installer.8 et sur installer.9 d’origine.
3. **Vérifier les refus.** La régie a rejeté les fichiers VZ et Quadran. L’API a refusé les 14 essais de doublons, conflits de version et données incompatibles ou hors limites, sans modifier les banques ni la révision.
4. **Rappeler et redémarrer.** Après modification volontaire, AutoDJ a rappelé 17/17 réglages Sillon et 34/34 réglages Deep avant et après redémarrage. Le format exclut le bypass. Les deux originaux et leurs copies étaient toujours présents. Les copies réexportées après redémarrage étaient identiques aux précédentes.

## Journaux du banc installer.9

| Journal | Dernier essai · 39a14ee | Premier essai · 1d32fda |
| --- | --- | --- |
| Liquidsoap | 4 rattrapages consécutifs de 0,26, 0,83, 1,42 et 2,08 s | 8 rattrapages de 0,20 à 0,57 s |
| Icecast | 6 réponses HTTP 400, puis HTTP 200 après 13, 12 et 14 s selon le démarrage | 6 réponses HTTP 400, puis HTTP 200 après 12, 13 et 14 s |
| AzuraCast | 13 messages `No track to update` | 14 messages `No track to update` |

À chacun des trois démarrages de chaque banc, les requêtes `/admin/listclients` ont précédé la connexion des deux sources. Deux des six réponses HTTP 400 sont donc survenues avant installation de Lite sur chaque banc. Aucune erreur PHP fatale, réponse HTTP 5xx ou erreur RDU relevée dans les journaux Docker contrôlés.

Les décomptes proviennent du journal Liquidsoap de chaque station. Lors du premier essai, Docker ne reprenait que cinq des huit rattrapages. La charge de l’hôte partagé n’a pas été contrôlée. Ces relevés ne permettent ni d’attribuer les retards au plugin ni d’établir une coupure audible. Après le dernier contrôle, le banc temporaire a été arrêté proprement. Les 19 autres conteneurs suivis ont conservé leurs processus.

Cet essai fonctionnel ne mesure ni l’endurance d’installer.9 ni la qualité à l’écoute. Les sections suivantes conservent les résultats des révisions antérieures.

## Version affichée dans installer.8

**Numéro complet vérifié dans AzuraCast, avant et après redémarrage.** La régie intégrée affichait `Lite · v0.1.0-beta.1-installer.8`. Dans la fenêtre séparée, le bandeau affichait `RDU Lite · v0.1.0-beta.1-installer.8`. Le changement de langue et la consultation des trois vues ont laissé la sortie sur **Sans traitement**, sans commande audio.

| Vue contrôlée dans Chrome | Langue | Largeur du navigateur |
| --- | --- | ---: |
| Sillon 89 dans AzuraCast | Français | 1 440 px |
| Deep Diastema dans AzuraCast et en plein écran natif | Anglais | 1 440 px |
| Sans traitement dans AzuraCast | Français | 390 px |
| Régie séparée | Français puis anglais | 1 150 puis 360 px |

Les largeurs mobiles ont été simulées dans Chrome sur Mac. Les tests locaux complémentaires ont couvert des largeurs de 320 à 1 130 pixels.

La suite locale couvre le menu, les deux processeurs, les fichiers `.rdu` et les huit tests de l’installateur. La fabrication du paquet refuse une version incohérente dans le guide ou dans l’un des deux bandeaux. Le format des presets est inchangé.

## Installation autonome du 20 décembre

**Installation complète réussie avec les deux pièces jointes de la [préversion installer.8](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.8), commit [8795b72](https://github.com/radiodeepunderground/RDU-Audio/commit/8795b72680a1544aa2f1f11cae36c3fbd6268c45).** Les quatre imports `.rdu` ont réussi. Les deux originaux et leurs copies ont été retrouvés après redémarrage. Chacun des quatre exports correspond à son équivalent sur huit installations.

**Identifier le script testé.** Le fichier `rdu.sh` d’origine pèse 826 805 octets. Son empreinte SHA-256 est `4acce8cd6199907b90ed0a83a6a5607c78519f0f5f75ccd228bb50daaae01353`. Le lanceur documentaire de cette révision a été reconstruit après l’essai. Seuls les trois documents ont changé dans son archive interne. Vérifier chaque téléchargement avec le fichier `rdu.sh.sha256` fourni à ses côtés.

### Du téléchargement au premier démarrage

Les quatre essais du tableau ci-dessous ont utilisé chacun un AzuraCast 0.24.1 vierge sous Linux x86-64, avec Docker Compose 2.4.1, Liquidsoap 2.4.6 et Icecast. Chaque banc disposait de dix volumes neufs, sans réseau ni port publié. La base était vide avant la création de la station privée et des deux comptes de test. Aucune banque ni extension RDU n’était présente.

Seuls `rdu.sh` et `rdu.sh.sha256` ont été transférés dans un dossier vide. Le contrôle SHA-256 a réussi avant et après le transfert. Sur installer.8, l’archive embarquée était identique au ZIP joint à la préversion. Après `bash rdu.sh check`, l’assistant `bash rdu.sh install` a demandé de sélectionner puis de confirmer le conteneur de test.

| Vérification | Installer.8 · 8795b72 | [Installer.7 · 749bfdb](https://github.com/radiodeepunderground/RDU-Audio/releases/tag/v0.1.0-beta.1-installer.7) | [Dépôt · 56c512a](https://github.com/radiodeepunderground/RDU-Audio/tree/56c512a2f503d4cdc0e1abae7ced19bfe22c9e03/dist) | [Dépôt · 2db75d4](https://github.com/radiodeepunderground/RDU-Audio/tree/2db75d4ecfa8d9f5da007ade88320c3ca431c9b5/dist) |
| --- | --- | --- | --- | --- |
| Taille de `rdu.sh` | 826 805 octets | 825 199 octets | 824 365 octets | 822 325 octets |
| Sauvegarde à froid vérifiée | 4 999 191 octets | 5 001 363 octets | 5 001 104 octets | 7 439 526 octets |
| Provenance des deux presets importés | `749bfdb` | `56c512a` | `2db75d4` | `833ff40` |
| Installations comparées, banc testé compris | 8 | 7 | 6 | 5 |
| Retour HTTP 200 après les deux démarrages | 15 puis 12 secondes | 13 puis 12 secondes | 12 puis 13 secondes | 13 puis 11 secondes |
| Rattrapages Liquidsoap avec les autres bancs actifs | 5 de 0,20 à 0,96 s | 2 de 0,20 et 0,38 s | 6 de 0,20 à 0,35 s | 2 de 0,20 et 0,36 s |

Empreintes SHA-256 des trois lanceurs précédents

- `749bfdb` · `dd72de55dc37c99601621362ac801cdc3b2c86242d149cdca10a17ed7cc37836`
- `56c512a` · `ae59002a2ecc32db73889015b64d1edea145c3da55c3103a9212283e8bf708d3`
- `2db75d4` · `7a4cb0301bccc30a8408b90cdf87baf0b649dae0d28e0abe15839ff627a034e5`

Les 96 fichiers embarqués correspondaient à chaque révision. L’installation guidée a compilé le module hors réseau et vérifié la sauvegarde à froid. Les 18 fichiers du plugin correspondaient à l’archive. Sur les 21 fichiers du kit Linux, seuls `plugin/rack.html`, `plugin/rack.js` et `plugin/workspace.html` différaient entre les préversions installer.7 et installer.8. Le module DSP compilé avait la même empreinte. La copie Lite présentait deux montages en lecture seule et une seule insertion LADSPA. Un nouvel appel à `install`, suivi de `check`, a conservé les PID de PHP-FPM, AutoDJ et Icecast.

### Presets en régie et rappel sur AutoDJ

| Étape sur 8795b72 | Résultat observé |
| --- | --- |
| Import dans les banques vides | Un fichier RDU 1 par processeur. Deux réponses HTTP 200. Nom, auteur, description et valeurs conservés à la réexportation. Le format exclut le bypass. |
| Réimport dans une nouvelle session | Deux réponses HTTP 200. Les noms proposés avec `(2)` ont permis de conserver les originaux. Aucun des quatre imports n’a modifié le direct, le brouillon, la session, la révision audio ou le démarrage. |
| Comparaison entre huit installations | Chacun des quatre exports était identique octet par octet à son équivalent sur les sept autres bancs, issus du ZIP GitHub, du clone SSH et de cinq lanceurs autonomes antérieurs. |
| Refus attendus | L’interface a bloqué VZ et Quadran. Le serveur a refusé les 14 cas négatifs, avec quatre HTTP 409 et dix HTTP 422. Banques et révisions inchangées. |
| Redémarrage de la copie Lite | Empreintes inchangées pour les deux banques et les deux fichiers de démarrage. Deux entrées par banque. Après reconnexion, les copies réexportées étaient identiques aux téléchargements précédents. |
| Rappel distinct de l’import | Avant et après redémarrage, depuis des réglages différents de ceux des presets, AutoDJ a rétabli **17/17** valeurs Sillon 89 et **34/34** valeurs Deep Diastema, bypass désactivé. Retour à **Sans traitement** confirmé. |

Le preset Deep dérivé de Neutral avait le limiteur désactivé pour ce contrôle technique. Ce réglage ne constitue pas une recommandation de diffusion. La sonde embarquée a aussi contrôlé les sessions simultanées, les droits, le rejet des requêtes CSRF et les 53 commandes des deux processeurs, bypass compris.

### Flux et journaux du nouvel essai

Sur bruit rose stéréo à 44,1 kHz, les sorties MP3 à 256 et 128 kbit/s ont chacune fourni 88 200 trames stéréo en deux secondes. Le signal était non nul et toutes les valeurs étaient finies. Les journaux examinés ne montrent aucune erreur RDU, erreur fatale PHP ou réponse HTTP 5xx.

- **Icecast** a renvoyé quatre HTTP 400 sur `/admin/listclients`. À chacun des deux démarrages, les demandes de liste d’auditeurs ont précédé la connexion des deux sources. Les interrogations suivantes ont renvoyé HTTP 200.
- **AzuraCast** a inscrit 13 messages `No track to update`. Dans cette version, la mise à jour des statistiques d’auditeurs produit ce message en l’absence de titre courant. Le bruit de test était injecté directement sans catalogue musical. L’historique d’une station avec titres reste à vérifier.
- **Liquidsoap** a signalé cinq rattrapages de 0,20, 0,29, 0,20, 0,61 et 0,96 seconde. Les autres bancs étaient en service. Ce test fonctionnel ne permet pas d’attribuer les retards à un processeur.

Ces essais sur signal synthétique ne couvrent pas l’écoute. L’endurance et la restauration n’ont pas été répétées.

## Endurance de quatre heures

Les **242 relevés sur 242** sont conformes aux critères de la sonde. Du 19 au 20 décembre 2026, la [révision 833ff40](https://github.com/radiodeepunderground/RDU-Audio/commit/833ff409f6048d6cf80df726bbc10c065ff7ea00) a traité du bruit rose stéréo à 44,1 kHz sur AzuraCast 0.24.1 avec Liquidsoap 2.4.6. Chaque phase comprend un relevé par minute et les deux bornes. Les décodeurs des deux sondes se sont chevauchés au changement de processeur. Le décompte exclut ce chevauchement.

| Mesure | Sillon 89 | Deep Diastema |
| --- | ---: | ---: |
| Durée du traitement | 7 200,02 s | 7 200,14 s |
| Relevés conformes | 121/121 | 121/121 |
| Durée décodée sur chacun des deux flux MP3 | 7 200 s | 7 200 s |
| Intervalle maximal entre blocs décodés de 1 s à 256 puis 128 kbit/s | 1,98 s et 2,07 s | 2,42 s et 2,74 s |
| CPU moyen du conteneur, sondes comprises, en proportion d’un cœur | 19,91 % | 19,87 % |
| Mémoire maximale relevée dans le conteneur | 971,4 Mio | 968,9 Mio |
| Rattrapages d’horloge Liquidsoap | 179 | 176 |
| Retard maximal signalé | 1,27 s | 1,44 s |

Les deux sorties ont fourni chacune 14 400 secondes de décodage. Aucun décodeur ne s’est arrêté pendant sa période de mesure. Aucun canal entièrement nul sur une seconde, blocage du compteur DSP ou redémarrage des services surveillés n’a été observé. Les 5 062 requêtes Icecast ont reçu une réponse HTTP 200. La sortie est revenue à **Sans traitement**. Les empreintes des deux banques et des deux fichiers de démarrage sont restées identiques.

**Interprétation.** Les 355 rattrapages se concentrent dans les quatre premières secondes de 197 minutes. Le retard médian atteint 0,22 s et 15 alertes atteignent au moins une seconde. Les intervalles entre blocs incluent la mise en mémoire tampon et le travail de la sonde. Le décodage continu ne suffit pas à exclure des microcoupures audibles.

La durée initialement prévue a été ramenée à deux heures par processeur. Le premier journal porte la mention `REVIEW` et le code 130 car la première sonde a été arrêtée volontairement après la bascule vers Deep. Le relais a terminé avec `PASS` et le code 0. La mémoire résidente de Liquidsoap a augmenté de 860 Kio en quatre heures. Cet essai ne permet pas d’écarter une fuite lente. Aucune écoute musicale ni qualification de 24 h.

## Comparatif Liquidsoap

**Avec un seul banc de test actif, Liquidsoap n’a signalé aucun rattrapage en 30 minutes.** Le 20 décembre 2026, deux essais ont utilisé la même station Lite, le même bruit rose stéréo à 44,1 kHz et les mêmes flux à 256 et 128 kbit/s. La station principale est restée en service. Cinq cycles de deux minutes par mode donnent dix minutes par mode et par essai. Les 30 passages sont appariés par position dans le cycle de dix minutes.

| Sortie | Alertes avec neuf bancs | Alertes avec un banc | Attente CPU avec neuf bancs | Attente CPU avec un banc |
| --- | ---: | ---: | ---: | ---: |
| Sans traitement | 14 | 0 | 1 700 ms | 45 ms |
| Sillon 89 | 14 | 0 | 1 729 ms | 49 ms |
| Deep Diastema | 17 | 0 | 1 715 ms | 43 ms |

L’attente CPU est le temps cumulé pendant lequel le thread d’horloge Liquidsoap, prêt à travailler, attend le processeur. Le tableau donne sa moyenne sur les quatre premières secondes de chaque minute. Le retard signalé par Liquidsoap et la durée d’une coupure audible sont des mesures distinctes.

- **Neuf bancs.** Les 45 alertes se répartissent sur 24 minutes, huit par mode. Le retard maximal atteint 0,95 s. Les trois alertes supplémentaires de Deep ne suffisent pas à classer les moteurs.
- **Un banc.** Après mise au repos des huit autres copies, la charge moyenne de l’hôte dans ces fenêtres passe de 66,59 % à 11,25 %. L’attente moyenne baisse de 1 714,74 à 45,76 ms, soit 97,3 %. Les deux indicateurs baissent dans les 30 paires. La commande `azuracast:sync:run` reste observable à chaque changement de minute dans les deux essais.
- **Après remise en service.** Sept alertes réapparaissent sur quatre des cinq minutes suivantes, avec un maximum de 1,00 s. Cette courte observation inclut la charge du redémarrage.

Les deux MP3 ont fourni chacun 1 800 secondes décodées par essai. Avec le banc unique, les 638 réponses Icecast étaient HTTP 200. Aucun redémarrage des services de Lite, aucune modification persistante des banques ou des réglages de démarrage.

### Témoin sans module

En sortie directe, la [boucle audio](plugins/ladspa/console.hpp) calcule encore les deux moteurs pour assurer les transitions. Un essai distinct de dix minutes a donc comparé simultanément deux stations, avec la même image AzuraCast et le même bruit rose.

| Mesure | AzuraCast sans module | Lite en sortie directe |
| --- | ---: | ---: |
| Rattrapages | 0 | 23 |
| Minutes avec alerte | 0/10 | 9/10 |
| Retard maximal signalé | Aucun | 1,26 s |
| CPU moyen du thread d’horloge hors pic, en part d’un cœur | 3,34 % | 8,77 % |
| Attente CPU moyenne en début de minute | 0,85 s | 1,97 s |

La mesure hors pic couvre les dix secondes entre 15 et 5 secondes avant chaque minute. Le témoin venait de redémarrer. Son journal signale un délai d’initialisation AutoDJ dépassé sur ce banc sans playlist. Le fichier de contrôle était lu en boucle et les quatre flux ont continué à se décoder.

**Conclusion pour cet hôte.** Les pointes de charge simultanées des copies sont le facteur dominant observé. Le module réduit aussi la marge CPU disponible. Ces essais ne fixent aucun nombre maximal de stations et ne permettent pas d’isoler la part exacte de chaque tâche. Pour reproduire la mesure, commencer avec un seul banc, puis comparer avec une station sans module à charge équivalente.

## Lite · trois installations depuis GitHub

**3 installations réussies sur 3** avec [0.1.0-beta.1-installer.7 · c302521](https://github.com/radiodeepunderground/RDU-Audio/commit/c30252116b3c6fb206b300cddec102f8b888b4a6). Le 19 décembre 2026, chaque méthode a été testée sur une instance AzuraCast 0.24.1 vierge, avec ses propres volumes, sur le même hôte Linux x86-64. Chaque station a accepté quatre imports `.rdu` et conservé ses banques après redémarrage.

| Méthode | Fichiers utilisés pour la première installation | Résultat |
| --- | --- | --- |
| ZIP GitHub | Archive complète extraite, lanceur à la racine | Réussite · 98 fichiers vérifiés |
| Clone Git depuis l’hôte | Clone SSH de `main`, lanceur à la racine | Réussite · arbre Git propre, même révision que le ZIP |
| Téléchargement autonome | Uniquement `dist/rdu.sh` et `dist/rdu.sh.sha256` dans un dossier vide | Réussite · empreinte vérifiée et 96 fichiers embarqués conformes |

Le dépôt était privé lors des essais. Le premier clone HTTPS a échoué avant téléchargement faute d’authentification GitHub sur l’hôte. Le clone SSH a utilisé une clé temporaire en lecture seule, révoquée après le transfert.

**Reproduire l’essai.** Suivre le [guide](GUIDE.md#installation-guidée) avec la révision liée ci-dessus. L’empreinte SHA-256 du lanceur autonome testé est `3c945edad9bf327cee10ba80fde16c1caea6a72be05fbb3882251bc63d7f576e`. Cette empreinte identifie la révision testée. Pour vérifier le téléchargement courant, utiliser le fichier `rdu.sh.sha256` de la même révision que le script.

### Contrôles sur chaque station

- Docker Compose 2.4.1, Liquidsoap 2.4.6 et Icecast. Station privée sur bruit rose stéréo à 44,1 kHz, sans plugin ni banque RDU au départ, aucun port publié.
- Contrôle préalable, installation guidée, compilation hors réseau et vérification de la sauvegarde à froid. Les 18 fichiers du plugin correspondaient aux sources et les trois manifestes du kit étaient identiques. Une seule insertion LADSPA dans le graphe.
- Une seconde exécution de `install` a reconnu l’installation sans redémarrer AutoDJ ni Icecast. La [sonde d’intégration](tests/azuracast/probe.py) a vérifié les droits, les sessions parallèles, le refus d’un jeton CSRF invalide et les 53 commandes AutoDJ, bypass compris.

### Import, export et rappel des presets .rdu

Les premiers fichiers Sillon 89 et Deep Diastema provenaient du rack complet. La station du ZIP les a importés, puis ses exports ont alimenté la station du clone. Les exports du clone ont ensuite servi à la station autonome. Au premier import Deep, le nom d’usine réservé `Neutral` a été remplacé par `Échange · Deep`. Seul ce nom a changé.

| Contrôle répété sur chaque station | Résultat |
| --- | --- |
| Import dans les deux banques vides | Deux réponses HTTP 200. Sortie, révision audio, brouillon et démarrage inchangés. |
| Réimport des deux fichiers téléchargés dans une nouvelle session | Deux réponses HTTP 200. Le suffixe `(2)` a permis de conserver les originaux. |
| Réexport des deux presets et des deux copies | Chacun des quatre fichiers était identique octet par octet à son équivalent sur les deux autres stations. Nom, auteur, description, versions et valeurs conservés. Bypass exclu du format. |
| Redémarrage du conteneur Lite puis reconnexion | Empreintes SHA-256 des banques et des réglages de démarrage inchangées. Les deux copies réexportées étaient identiques aux fichiers d’avant redémarrage. |
| Rappel sur AutoDJ après modification volontaire de Corps puis de Chaleur | Sillon **17/17** et Deep **34/34** rétablis. Le bypass de Deep a été lu séparément à zéro. Retour à **Sans traitement** avec les banques intactes. |

**Fichiers refusés.** L’interface Lite a rejeté les presets VZ et Quadran. Sur chaque station, les 14 essais de refus côté serveur ont préservé les banques et les révisions. Les doublons imposés et les révisions périmées ont renvoyé HTTP 409. Une version de format ou de DSP incompatible, un autre processeur, un bypass ajouté au fichier ou un plafond de sortie invalide ont renvoyé HTTP 422.

### Démarrage, flux et limites

Sur chaque banc, les quatre réponses HTTP 400 provenaient de la route Icecast `/admin/listclients`. À deux démarrages, les requêtes ont précédé la connexion des deux sources. Les interrogations suivantes ont renvoyé HTTP 200 en 11 à 15 secondes. Ces réponses concernaient la liste des auditeurs. Les imports valides ont tous renvoyé HTTP 200. Les journaux examinés ne signalent aucune erreur RDU ni erreur fatale PHP.

Les deux sorties MP3 à 256 et 128 kbit/s ont chacune fourni 88 200 trames stéréo décodées en deux secondes. Ces trois essais d’installation sur signal synthétique ne couvrent ni l’écoute, ni une migration, ni la diffusion publique. L’endurance et la restauration ont fait l’objet des essais distincts décrits dans ce rapport.

## Restauration et retour guidé

Le 19 décembre 2026, le lanceur autonome de la [révision 833ff40](https://github.com/radiodeepunderground/RDU-Audio/commit/833ff409f6048d6cf80df726bbc10c065ff7ea00) a été testé sur une station isolée. Son empreinte SHA-256 est `4355804de995d3fa8ecc8248d5f9a8dc7239ccec19dfa102a55f2c4b12973380`.

- **Restauration d’urgence hors ligne.** Après contrôle de `SHA256SUMS`, l’archive de 7 439 346 octets a été extraite dans dix volumes neufs et vides. Les 326 entrées correspondaient avant démarrage. La base, la station, le signal de contrôle et le graphe Liquidsoap initial sans insertion RDU ont été retrouvés. Cette archive précède les imports de presets.
- **Retour guidé après incident simulé.** Après installation sur la copie restaurée et import d’un preset par moteur, la copie Lite a été arrêtée. Le lanceur a refusé le retour avec le code 1 et le message `Start the test candidate before rollback`. Après redémarrage de la seule copie Lite, contrôle et confirmation de la sortie directe, `rollback` a terminé avec le code 0 et l’état `restored`. Le graphe initial et les empreintes des deux banques ont été vérifiés. Les fichiers de banque restent sur les volumes après le retrait de l’interface.
- Après chaque restauration, les sorties MP3 à 256 et 128 kbit/s ont chacune fourni 88 200 trames stéréo en deux secondes. Le signal de test était synthétique.

La [procédure de secours](GUIDE.md#retour-guidé-et-restauration-durgence) utilise les fichiers produits par le lanceur. La restauration de l’archive reste manuelle. Vérifier la sauvegarde de chaque station cible avant de compter sur cette procédure.

## Première ouverture de la régie

La protection CSRF de RDU est initialisée dans la session de l’administrateur autorisé dès le chargement du tableau de bord AzuraCast. La régie et l’éditeur réutilisent cette valeur. Le serveur vérifie toujours la session, les droits, l’origine et le jeton à chaque commande. Aucune commande refusée n’est renvoyée automatiquement.

Le [test d’intégration](tests/azuracast/probe.py) ouvre deux vues en parallèle après connexion sur une station de test vierge en sortie directe. Il vérifie la cohérence de la protection, le premier aperçu, le refus d’un jeton invalide et l’absence de changement de sortie. Il nécessite la fixture isolée et reste distinct de la suite hors ligne.

## Chaîne de Deep Diastema

Le [test navigateur](tests/ui.cjs) vérifie les six boutons en Smart et Expert, le clavier, le rappel indépendant de deux groupes, le verrouillage, le bypass et le retour aux valeurs de départ. Le format des 35 paramètres et le traitement audio restent inchangés.

Sur une copie privée AzuraCast, le moteur a confirmé 12 commandes pour les six allers-retours. Les 35 paramètres ont été relus après chaque clic. Au dernier contrôle, les valeurs temporaires, les banques et les mémoires de démarrage étaient identiques à leur état initial. Cet essai portait sur la vue web mise à jour sans redémarrage. Il ne valide ni une nouvelle installation Linux de cette distribution ni la qualité sonore à l’écoute.

## Révision privée UI 4 · calage de Sillon 89

Le [test de calage](tests/sync.cjs) oppose un faux accord initial de 7,4 s à un délai réellement stable de 0,84 s. Il vérifie aussi le maintien du calage pendant une séquence répétitive, la poursuite des GR et la réinitialisation de session. Sillon conserve au maximum 30 s de mesures numériques. Une variation supérieure à 240 ms doit être confirmée sur deux portions disjointes de l’historique récent. Sans confirmation pendant 15 s, le dernier délai mesuré est signalé comme conservé. La cadence des rapports et les périphériques d’écoute limitent toujours la précision.

## Révision privée UI 3 · synchronisation

Le [test de calage](tests/sync.cjs) simule deux retards successifs de 1,56 et 4,12 s, une entrée uniforme et des motifs périodiques. Il vérifie la sélection de vraies mesures et l’invalidation à la coupure ou au changement de session. Le [test navigateur](tests/ui.cjs) contrôle la sortie gauche et droite par rapport aux crêtes décodées, l’affichage des GR, le flux unique et le retour DSP.

Le retard est estimé sur une plage de 0 à 8 s, par pas de 40 ms. La précision des GR reste limitée par la cadence des rapports moteur, environ un toutes les 350 ms plus le temps de requête sur Deep, 400 ms sur Sillon. Sur une horloge synthétique à 400 ms, erreur maximale de 200 ms après calage. L’affichage ne mesure pas le délai acoustique des périphériques.

## Essais complémentaires et versions antérieures

Le [test navigateur local](tests/preset-files.cjs) couvre les téléchargements, les réimports, les métadonnées et les refus. Les huit tests de l’assistant simulent Docker. Les trois méthodes d’installation ont également été vérifiées sur des instances Linux réelles et isolées.

La version installer.6 avait aussi passé un retrait et une réinstallation autonome sur AzuraCast 0.24.1 sous Linux x86-64. Le retour guidé d’installer.7 est documenté ci-dessus. Une nouvelle installation autonome après ce retrait reste à vérifier.

## Lanceur guidé · installer.2

Le [test de l’assistant](tests/installer.py) couvre la détection et le choix de la cible, les ports publics, les hôtes invalides, le refus des confirmations automatiques, l’annulation, l’installation, la réexécution et le retour. Les opérations Docker et la station sont simulées. Les captures des deux panneaux utilisent Chrome sur le banc PHP et C++ local, avec un retour MP3 de bruit synthétique indépendant du signal de test du moteur.

Une version antérieure de l’installateur (installer.1) a passé un cycle installation, réexécution, retrait et réinstallation sur une copie privée AzuraCast 0.24.1 sous Linux x86-64. Le test du lanceur autonome décrit en tête de ce rapport concerne installer.7.

## Révision privée UI 2 · identité RDU

Le bandeau affiche le monogramme RDU. Sur les écrans de plus de 1 040 pixels, il porte aussi le nom RESONANCE DYNAMICS UNIT. Le nom complet reste accessible dans le titre du bandeau et apparaît sur la façade de Sillon 89. Le module LADSPA conserve son identifiant et son libellé `rdubeta`. Seul le champ fabricant change dans le descripteur.

Contrôles locaux sur Mac avec Chrome et le banc PHP. Le [test de chargement](tests/abi.cpp) vérifie le fabricant et l’identifiant. Le [test navigateur](tests/ui.cjs) vérifie le logo sur cinq largeurs, les 17 commandes et le bypass de Sillon, les 35 commandes de Deep et le retour sans traitement. Ces essais de la révision UI 2 se limitaient au banc local.

## Révision privée UI 1 · affichage

Le [test navigateur](tests/ui.cjs) utilise deux bruits synthétiques indépendants, encodés en MP3 en mémoire. Il contrôle l’arrivée de trames locales distinctes (96 bandes et grille 41 × 41), la corrélation, la connexion unique, le mode VU seuls, le retour aux mesures DSP et les commandes des deux traitements.

Sur le banc Chrome local à 60 Hz, en mode VU seuls, environ 60 dessins/s sur chaque graphique Deep et le lecteur, environ 56 sur les barres Sillon. Ces dernières sont animées entre les relevés. Les mesures dépendent de la machine, de la fenêtre et des préférences d’animation. Elles ne mesurent ni le retard acoustique ni la fréquence des relevés moteur. Les intervalles réseau restent inchangés.

## Révision privée DSP 2 · Sillon 89

Le [limiteur](sillon/peak.hpp) combine deux interpolations à 4× et 8× (32 et 128 coefficients). Les deux moteurs partagent le calcul des coefficients dans [peak_fir.hpp](dsp_core/peak_fir.hpp). Deux fenêtres successives gardent la trace des crêtes encore en transit. La réduction peut se relâcher quand une crête très forte est suivie d’une surcharge moindre. Même délai, même commande de plafond, mêmes mémoires.

- [Tests de niveau](tests/effects.cpp) sur plateaux à 44,1, 48, 96 et 192 kHz. Les quatre indicateurs sont comparés aux gains prédits puis au signal mesuré. Contrôle du relâchement après surcharge et du bypass.
- [Crêtes](tests/peaks.py) sur signaux synthétiques avec deux mesures FFmpeg aux plafonds −2, −4 et −6 dBTP. Banc complémentaire à 44,1 et 48 kHz, plafond −2 dBTP, 300 rendus pleine bande avec gain −6 dB, réglage usine et limiteur seul. Aucun dépassement observé. Ces essais ne couvrent pas tous les signaux, les changements rapides, ni les codecs.
- [API](tests/api.cjs) et [panneau](tests/ui.cjs) avec douze crêtes de niveau et quatre réductions distinctes. Les anciennes réponses restent lisibles. Un ancien moteur ne fournit aucune valeur GR.

## Révision privée DSP 1

Les résultats historiques ci-dessous portent sur la bêta 1. La révision DSP 1 conserve les délais et le format des 35 paramètres Deep. Elle complète la suite de tests avec les contrôles suivants.

- [Réduction de gain](tests/web_meters.cpp) et [lecture des mesures](tests/reader-test.php) avec compression seule, limitation seule et compatibilité des anciennes trames.
- [Crêtes](tests/peaks.py) sur bruit déterministe stéréo lié, analysé sur le canal fort à 44,1 et 48 kHz, anticipation 0, 3 et 10 ms. Pour −2,7 dBTP demandés, les six mesures locales restent au plus à −3,1 dBTP avec FFmpeg EBU et à −3,141 dBTP avec SWR 8×. Le test porte sur le PCM du limiteur établi. Il ne garantit pas les transitions, le bypass ou les codecs.
- [Restore](tests/restore.cpp) sur crêtes écrêtées, signal propre, blocs et mélange à 50 %. L’erreur RMS par rapport au signal synthétique avant écrêtage baisse de 8,82 à 9,63 dB entre 44,1 et 192 kHz sur ce test.

## Du réglage au signal

| Contrôle | Résultat et portée |
| --- | --- |
| [Effet du DSP](tests/effects.cpp) | 53 commandes sur 53 changent le signal avec un stimulus adapté. Chaque essai compare des signaux déterministes, seuil de différence de 10⁻⁷. |
| [Interface](tests/ui.cjs) | 17 réglages Sillon et bypass, 35 commandes Deep avec bypass. Le navigateur envoie chaque commande à PHP. Le moteur C++ confirme les révisions. La session AzuraCast est simulée dans cette partie. |
| [Sessions](tests/api.cjs) | Refus des versions périmées, noms dupliqués, bornes invalides, prévisualisation, mémoire de démarrage, deux relances et retour direct. |
| [Transport](tests/driver.php) | Sous Linux, socket Unix de type SOCK_SEQPACKET. Sur Mac, entrée et sortie standard pour le même interpréteur de commandes. |
| [Rendu du menu](tests/menu-test.cjs) | Entrée unique, navigation interne, plein écran natif, repli dans la fenêtre, Échap et retour à la station. |
| [Sortie et délai](tests/abi.cpp) | Chargement dynamique, chemin direct à 44,1, 48, 96 et 192 kHz, en place. Délai de 501 échantillons à 44,1 kHz et 540 à 48 kHz. |
| [Matrice numérique](tests/effects.cpp) | 44,1, 48, 88,2, 96 et 192 kHz. Impulsion, NaN, infini, gauche et droite, bypass et tailles de 1, 7, 64, 127, 512, 1 024 et 4 096 échantillons. |
| [Charge](tests/rt.cpp) | 30 secondes synthétiques par fréquence, alternance de blocs 127 et 1 024. 487 demandes de changement sur quatre fréquences. Contrôle des allocations via l’opérateur new dans le rappel. |
| [Sanitizers](tools/sanitize.sh) | AddressSanitizer et UndefinedBehaviorSanitizer sur la matrice numérique et les essais d’effet. |
| [Affichage](tests/ui.cjs) | 1 920, 1 280, 1 024, 768 et 390 px, FR/EN, persistance du panneau au retour du plein écran. Retour MP3 simulé en bruit, vumètres et fin de session. |

La cible LUFS nécessite le gain automatique et une marge disponible. Les premiers niveaux testés saturaient la commande ou ne sollicitaient aucune correction. Un bruit à amplitude intermédiaire donne une différence maximale de 0,02297 entre deux consignes. La désactivation du gain automatique relâche progressivement la correction. La protection de sortie Sillon est imposée, son interrupteur reste verrouillé. La commande de bypass aligne le signal direct en délai.

## Intégration Linux ARM64

La machine virtuelle Ubuntu 24.04 ARM64 dispose de quatre processeurs virtuels et de 4 Gio. Le conteneur AzuraCast utilise le réseau `none`. La [station éphémère](tests/azuracast/fixture.php) emploie une source silencieuse et deux encodeurs MP3. Les commandes de la [sonde](tests/azuracast/probe.py) passent par un vrai serveur HTTPS de boucle locale. Elles ne nécessitent aucune donnée personnelle.

| Étape | Observation |
| --- | --- |
| AzuraCast 0.24.1, Liquidsoap 2.4.6 | Module LADSPA détecté, présent une fois dans le graphe. 53 commandes confirmées. Chemin direct → Sillon 89 → Deep Diastema → direct. |
| Recréation du conteneur | Deux montages en lecture seule et empreintes des deux fichiers de démarrage conservés. Cycle complet rejoué. |
| Migration vers la révision 9c93f17, Liquidsoap 2.4.7 | Migration terminée avec code 0, deux empreintes identiques, cycle HTTPS complet rejoué. |
| Recompilation du kit à partir de l’index | Nouvel essai par [le lanceur de laboratoire](tools/lab.sh) sur 0.24.1 avec masque initial 077. Vérification du démarrage, des commandes et des sorties. |

Pour chaque cycle, les identifiants des processus AutoDJ et Icecast sont restés identiques pendant les changements de traitement. La sonde a lu 512 octets par sortie avant et après. Les accès anonyme et lecteur, la requête sans jeton valide et le cadre provenant de la mauvaise page ont été refusés. Les contrôles de menu sur un navigateur utilisent un gabarit local. La sonde vérifie la présence de l’extension sur la vraie page du propriétaire.

## Mesures de calcul

Sur une exécution Linux ARM64 de la boucle synthétique, les facteurs de vitesse étaient de 33,21 à 44,1 kHz, 29,53 à 48 kHz, 14,56 à 96 kHz et 7,44 à 192 kHz. Le maximum observé sur ce scénario était de 0,95 en amplitude d’échantillon. Ces mesures décrivent un banc précis avec les deux moteurs actifs. Elles ne garantissent pas la charge d’un hébergeur, les crêtes après encodage, le temps maximal d’un rappel ou la qualité d’écoute.

## Avant toute utilisation à l’antenne

- Vérifier le statut de l’identifiant LADSPA local `5391458` et l’absence de conflit sur chaque hôte.
- Prévoir une qualification continue de 24 h avant tout usage à l’antenne et tester la restauration de la station cible sur des volumes distincts.
- Écouter à niveau égal des titres autorisés, tester le mono et mesurer les crêtes après les codecs utilisés. La source silencieuse valide le routage et les réponses du moteur. Les tests de signal sont réalisés séparément.
- Vérifier le retour MP3 choisi et l’intégration graphique sur la version de destination. Tester de nouveau après toute mise à jour des routes ou du menu.

[Retour au guide](GUIDE.md)
