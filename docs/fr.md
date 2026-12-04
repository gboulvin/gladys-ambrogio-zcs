# Ambrogio (ZCS)

Pilotez vos robots tondeuses Ambrogio (ZCS) depuis Gladys, via le cloud ZCS.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Ambrogio (ZCS)** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Clé client ZCS** et **Jeton d'application** : les identifiants de votre compte cloud ZCS (le service des applications Connect Ambrogio / Techline / Wiper) ;
- **IMEI des tondeuses** : l'IMEI du module Connect de chaque tondeuse, séparés par des virgules ;
- **Intervalle de rafraîchissement** : fréquence de lecture des tondeuses (60 s minimum, 300 s par défaut).

Le bouton **Tester le cloud ZCS** vérifie les identifiants. L'intégration passe uniquement par le cloud : il n'existe pas de connexion locale.

## Utilisation

Ouvrez l'onglet Découverte : un appareil par IMEI est proposé. Chaque tondeuse a trois fonctionnalités : **Tonte** (interrupteur : activé lance la tonte, désactivé renvoie la tondeuse à la station), **État** (charge, work, pause, fail...) et **Code erreur** (`0` si aucun). Une tondeuse en veille est réveillée par SMS avant une commande ; cela peut prendre quelques minutes. Le bouton **Réveiller une tondeuse** de l'onglet Configuration le fait à la demande.

## Scènes et tableaux de bord

**Déclencheurs** : _État de la tondeuse modifié_ (filtre par tondeuse et nouvel état), _Erreur de la tondeuse_ (nouveau code erreur) et _Tondeuse hors ligne_. La première lecture après un démarrage sert de référence et ne déclenche rien.

**Actions** : _Envoyer une commande à une tondeuse_ (tondre maintenant, retour à la station, tondre la bordure, réveiller ; sortie `sent`) et _Rafraîchir une tondeuse_ (sorties `state`, `error_code`, `connected`).

**Widget** : _Tondeuse_ affiche l'interrupteur de tonte en direct, l'état, la connexion, le code erreur et la position, avec les boutons _Tondre maintenant_ et _Retour à la station_. Choisissez la tondeuse dans les réglages du widget (la première par défaut).

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-ambrogio-zcs/issues).
