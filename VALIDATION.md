# RDU Audio 0.1.0-beta.1 · validation du 19 décembre 2026

**Candidat privé pour tests.** Deux traitements dans la régie, avec un chemin direct. La bêta produit un module Linux et une extension AzuraCast. La configuration et les enregistrements des radios sont exclus. Les résultats ci-dessous concernent cette bêta sauf mention explicite.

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

## Distribution GitHub · installer.7

Les échanges de fichiers .rdu pour Sillon 89 et Deep Diastema complètent installer.6. Le [test navigateur](tests/preset-files.cjs) contrôle le téléchargement, la réimportation, la relecture des valeurs et des métadonnées, les refus de fichiers incompatibles et le maintien de la sortie et du brouillon. Les données proviennent de banques de test locales. Le format exclut le bypass.

La version précédente installer.6 a passé une installation sur AzuraCast 0.24.1 Linux x86-64, une réexécution, un retrait et une réinstallation autonome. Les deux moteurs ont également échangé des presets .rdu dans une régie privée existante. Une installation vierge de la distribution installer.7 reste à vérifier.

La version privée réunit la console UI 4 avec les six boutons de Deep, le lanceur guidé et les deux moteurs. Le script à la racine utilise les sources du dépôt. Le script autonome de `dist/` vérifie puis extrait temporairement ces mêmes sources. Les fichiers de distribution sont exclus de la reconstruction du ZIP.

Les huit tests de l’assistant simulent Docker. Les 53 commandes sont testées sur le banc local avec signaux synthétiques. Le cycle complet sur une copie Linux avec cette distribution reste à confirmer. Aucune installation sur une station publique n’est prévue.

## Lanceur guidé · installer.2

Le [test de l’assistant](tests/installer.py) couvre la détection et le choix de la cible, les ports publics, les hôtes invalides, le refus des confirmations automatiques, l’annulation, l’installation, la réexécution et le retour. Les opérations Docker et la station sont simulées. Les captures des deux panneaux utilisent Chrome sur le banc PHP et C++ local, avec un retour MP3 de bruit synthétique indépendant du signal de test du moteur.

Une version antérieure de l’installateur (installer.1) a passé un cycle installation, réexécution, retrait et réinstallation sur une copie privée AzuraCast 0.24.1 sous Linux x86-64. Le nouveau fichier autonome et son dialogue restent à tester de bout en bout sur une copie Linux dédiée avant diffusion.

## Révision privée UI 2 · identité RDU

Le bandeau affiche le monogramme RDU. Sur les écrans de plus de 1 040 pixels, il porte aussi le nom RESONANCE DYNAMICS UNIT. Le nom complet reste accessible dans le titre du bandeau et apparaît sur la façade de Sillon 89. Le module LADSPA conserve son identifiant et son libellé `rdubeta`. Seul le champ fabricant change dans le descripteur.

Contrôles locaux sur Mac avec Chrome et le banc PHP. Le [test de chargement](tests/abi.cpp) vérifie le fabricant et l’identifiant. Le [test navigateur](tests/ui.cjs) vérifie le logo sur cinq largeurs, les 17 commandes et le bypass de Sillon, les 35 commandes de Deep et le retour sans traitement. La version UI 2 reste à vérifier sur AzuraCast sous Linux.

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

## Avant diffusion publique

- Confirmer les conditions de publication de l’ensemble et le statut de l’identifiant LADSPA.
- Valider Linux x86-64, un essai d’endurance continu de 24 h et le workflow sur l’infrastructure GitHub.
- Écouter à niveau égal des titres autorisés, tester le mono et mesurer les crêtes après les codecs utilisés. La source silencieuse valide le routage et les réponses du moteur. Les tests de signal sont réalisés séparément.
- Vérifier le retour MP3 choisi et l’intégration graphique sur la version de destination. Tester de nouveau après toute mise à jour des routes ou du menu.

[Retour au guide](README.md)
