# V-ZUG

Appareils V-ZUG : état, programme en cours et temps restant, en local

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **V-ZUG** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez **Adresses des appareils** : les adresses IP locales (ou noms d'hôte) de vos appareils V-ZUG, séparées par des virgules (visibles dans l'appli V-ZUG-Home ou sur votre box ; une adresse fixe est préférable). Cliquez sur **Tester la connexion** : le nombre d'appareils ayant répondu s'affiche. L'intégration dialogue directement avec les appareils sur votre réseau (API locale) : ni compte, ni cloud. Ouvrez ensuite l'onglet Découverte et ajoutez les appareils trouvés.

## Appareils

Chaque appareil donne un périphérique avec : **En marche** (on/off), **État** (`running` ou `standby`), **Programme en cours** et **Temps restant** (secondes). Ils sont lus toutes les **Intervalle de rafraîchissement** secondes (5 minutes par défaut, une minute au mieux).

## Scènes et tableaux de bord

- **Déclencheurs** : _Programme démarré_, _Programme terminé_ et _Appareil injoignable_, avec un filtre par appareil et les variables `device_name` et `program`.
- **Action** : _Actualiser un appareil_ le lit tout de suite et renvoie `reachable`, `state`, `program` et `remaining_seconds`.
- **Widget** : _Appareils V-ZUG_ affiche l'état, le programme et le temps restant de chaque appareil, avec un bouton Actualiser.

## Limites

Les appareils sont en lecture seule (pas de démarrage à distance). Les réponses de l'API locale varient selon les modèles et micrologiciels : si un appareil n'est pas trouvé ou n'affiche pas de programme, ouvrez une issue avec les logs de l'intégration.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-v-zug/issues).
