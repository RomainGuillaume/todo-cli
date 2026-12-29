# Phase 11 — Assistant `todo init`

**Statut :** à faire
**Lot :** [3](../lots/lot-3-initialisation-et-templates.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-11.md`

**Objectif :** implémenter l'assistant interactif `todo init` et la détection automatique d'absence de
configuration sur toute autre commande, avec choix du template d'organisation (`solo`/`solo-multi`/`solo-remote`,
ADR-0004) et de la base de données (SQLite/PostgreSQL).
**Dépend de :** Phases 3, 4, 5, 6, 8, 9, 10.

## Contexte à lire
- `exemples/README.md` Point 2 (exemples `todo init`, avertissement « no configuration founded here ») et Point 3
  (templates d'organisation).
- `docs/planning/adr/ADR-0004-modes-initialisation-et-templates.md` : définition des 3 templates.
- `src/infrastructure/adapters/config/config.service.ts`, `default.ts` : résolution de config, y compris la
  couche projet (Phase 3).
- `src/interfaces/cli/hooks/db-ready.hook.ts`, `utils/database-aware.ts` : hook déclenché avant les commandes
  nécessitant une base, point d'accroche pour la détection d'absence de config.
- `src/interfaces/cli/commands/config/config.command.ts` : commande `config init` existante, à faire coexister
  avec `todo init` sans duplication de logique (favoriser la réutilisation).

## Contraintes
- `todo init` explicite (sans config existante) :
    1. demande le template d'organisation (`solo`/`solo-multi`/`solo-remote`) ;
    2. demande la base de données (SQLite/PostgreSQL) — PostgreSQL reste sélectionnable même si son adaptateur
       n'est pas encore implémenté (Lot 5), auquel cas l'erreur déjà existante (`UnknownException`) apparaîtra
       plus tard à l'usage, pas au moment du choix ;
    3. crée la configuration (projet et/ou générale selon le template) et les entités Organization/Project/User
       correspondantes.
- Toute autre commande lancée sans configuration détectée : avertissement, puis proposition interactive
  `Would you want to initialize a new project? [Y/n]` ; `Y` enchaîne sur le même assistant que `todo init` ; `n`
  interrompt la commande avec un message clair.
- `todo init` relancé alors qu'une configuration existe déjà : ne rien écraser silencieusement, demander
  confirmation.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Détection d'absence de configuration (projet et générale) réutilisable par le hook et par `todo init` | `src/interfaces/cli/utils/` | Tests unitaires |
| 2 | Commande `todo init` (prompts template + BDD, création config + entités) | `src/interfaces/cli/commands/init/init.command.ts` | Vérification manuelle |
| 3 | Intégration dans le hook pré-commande : avertissement + proposition interactive si absence de config | `src/interfaces/cli/hooks/db-ready.hook.ts` ou nouveau hook dédié | Vérification manuelle |
| 4 | Application des templates d'organisation (`solo`/`solo-multi`/`solo-remote`) | `src/interfaces/cli/commands/init/` ou `src/application/use-cases/init/` | Vérification manuelle |
| 5 | Enregistrer la commande dans le programme principal | `src/interfaces/cli/index.ts` | `todo init --help` |

## Critères d'acceptation
- [ ] `todo init` sans configuration propose les 3 templates et crée la configuration + organisation/projet/user
  correspondants.
- [ ] Une commande quelconque sans configuration affiche l'avertissement puis propose l'initialisation
  interactive, conformément à l'exemple du Point 2.
- [ ] `todo init` avec configuration déjà existante demande confirmation avant d'écraser quoi que ce soit.

## Vérification
    npm test
    npm run build
    (dans un répertoire temporaire vide) node dist/index.js init
    (dans un répertoire temporaire vide) node dist/index.js org ls

## Hors périmètre
- Déploiement du mode entreprise (4ᵉ scénario du Point 3), cf. ADR-0004.
- Templates de types de ticket (Phase 12).

## Risques
Le choix PostgreSQL dans l'assistant avant que Lot 5 ne soit livré reste fonctionnellement incomplet (erreur à
l'usage) : documenté comme dette acceptée dans ADR-0004, pas une régression à corriger dans ce ticket.

## Questions / blocage
Aucun.
