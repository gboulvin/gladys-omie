# OMIE

Prix de l'électricité OMIE Espagne-Portugal : prix actuel, min/max et prix du lendemain.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **OMIE** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

- **Zone de prix** : Espagne ou Portugal (les deux prix diffèrent quand l'interconnexion est saturée).
- **Intervalle de rafraîchissement** : fréquence de lecture du prix (une minute minimum, 60 s par défaut).
- Bouton **Tester la connexion à OMIE** : lit le prix actuel pour vérifier que le service répond.

Les prix viennent des fichiers publics du marché day-ahead OMIE : pas de compte, pas de clé d'API. Le service est uniquement dans le cloud et concerne l'Espagne et le Portugal.

## Utilisation

Découvrez l'appareil **OMIE electricity price** dans Gladys. Ses fonctionnalités, toutes en €/kWh : prix actuel, prix de la période suivante, prix le plus bas, le plus haut et moyen du jour, prix le plus bas et le plus haut de demain (disponibles quand OMIE les publie, vers 13 h heure de Madrid). L'historique est conservé pour les graphiques.

### Scènes et tableaux de bord

- Déclencheur **Nouvelle période de prix** : émis au début de chaque période (toutes les 15 ou 60 minutes). Filtre sur le niveau de prix (le moins cher du jour, sous la moyenne, au-dessus de la moyenne, le plus cher du jour) ; variables : prix, prix suivant, prix le plus bas et le plus haut du jour.
- Déclencheur **Prix de demain publiés** : émis dès qu'OMIE publie le lendemain ; variables : prix le plus bas, le plus haut et moyen.
- Action de scène **Actualiser les prix OMIE** : télécharge à nouveau les prix ; sorties : prix actuel, le plus bas, le plus haut, moyen, niveau, prix de demain disponibles.
- Widget de tableau de bord **Prix OMIE** : prix actuel, niveau, périodes les moins et plus chères, fourchette de demain, courbe des prix et bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-omie/issues).
