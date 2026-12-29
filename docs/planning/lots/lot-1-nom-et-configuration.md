# Lot 1 — Nom du produit et configuration en couches

**Statut :** fait **Tickets :** phase-2, phase-3 · **ADR :** ADR-0001, ADR-0002

## Demande initiale

`exemples/README.md`, Points 0, 1 et 4 :

- Point 0 : trouver un nom plus commercial que `todo-cli`, le moteur étant aussi une API.
- Point 1 : configuration modifiable via un fichier (à la racine du répertoire d'usage, ou à l'emplacement
  `TODO_FILE`) ou via des variables d'env.
- Point 4 : configuration générale utilisateur, indépendante des projets, stockée au bon endroit sur la machine.

## Questions et réponses

| Question                                                                                     | Réponse                                                                                                                                |
|----------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|
| Quel nom commercial retenir ?                                                                | **Teapot**, tranché par l'utilisateur (ADR-0001).                                                                                      |
| Faut-il renommer la commande `todo`, les dossiers `todo-cli` et les variables `TODO_CLI_*` ? | Oui : commande `tea`, dossiers `tea`, préfixe `TEA_*`/`TEA_FILE` — choix de l'utilisateur, cf. ADR-0001 (révisé).                        |
| Le fichier de config projet remonte-t-il dans les répertoires parents ?                      | Non, uniquement le répertoire courant, cf. ADR-0002.                                                                                   |

## Analyse

La configuration générale (utilisateur) et la résolution via variables d'env `TODO_CLI_*` existent déjà
(`ConfigService`, `src/infrastructure/adapters/config/`). Il manque la couche « fichier projet » décrite au Point 1.
Le renommage (Point 0) est une question de branding à trancher avant de toucher au code, sans impact sur
l'architecture ni les autres lots.

## Découpage

| Phase | Titre                                                         | Dépend de                      | Niveau (simple / difficile) |
|-------|---------------------------------------------------------------|--------------------------------|-----------------------------|
| 2     | Renommer le produit (ADR-0001)                                | Choix du nom par l'utilisateur | simple                      |
| 3     | Configuration projet en couches (fichier local + `TODO_FILE`) | —                              | simple                      |

## Hors périmètre

- Migration de données ou de configs déjà écrites sous l'ancien nommage (`todo`/`todo-cli`/`TODO_CLI_*`) : pas
  d'utilisateurs en production, aucune compatibilité ascendante à assurer.
- L'enchaînement interactif complet « pas de config trouvée → proposer `tea init` » (cf. Lot 3, Phase 11).

## Critères de livraison

- [x] Le nom commercial choisi (Teapot) apparaît dans `package.json#description`, le README et
  `program.description` ; la commande shell est `tea`.
- [x] Un fichier `.tea.json` dans le répertoire courant surcharge la config globale, lui-même surchargé par
  `TEA_*`.
- [x] `TEA_FILE` pointe vers un fichier de config projet à un emplacement arbitraire.
