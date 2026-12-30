# ADR-0004 — Modes d'initialisation et templates

- **Statut :** accepté
- **Date :** 2026-12-29
- **Phase :** 11, 12, 22 (Lot 6)

## Contexte

`exemples/README.md` (Point 3) décrit quatre scénarios d'usage et demande des templates d'organisation pour éviter
de tout configurer à chaque usage du CLI, ainsi que des templates de types de ticket.

## Décision

### Templates d'organisation (assistant `todo init`)

Trois templates proposés par `todo init`, nommés en anglais :

| Template      | Organisation          | Utilisateur    | Projets                                   | BDD par défaut            |
|---------------|------------------------|----------------|--------------------------------------------|---------------------------|
| `solo`        | une seule, nom fixe `local` | un seul, nom fixe `you` | un seul, lié au repo courant             | SQLite locale au repo      |
| `solo-multi`  | une seule, nom fixe `local` | un seul, nom fixe `you` | plusieurs, déclarés explicitement par l'utilisateur | SQLite (fichier choisi par l'utilisateur) |
| `solo-remote` | une seule, nom saisi   | un seul, nom saisi | plusieurs, déclarés explicitement        | connexion à une API distante (PostgreSQL côté serveur) |

Le 4e scénario du besoin (entreprise, plusieurs organisations/dev, API répliquée, CLI désactivé dans les
pods/containers du moteur) est un mode de **déploiement du moteur/API**, pas un template d'initialisation du CLI :
il est explicitement hors périmètre de `todo init` (Phase 11).

### Templates de types de ticket

Catalogue figé dans le code (pas de téléchargement distant dans cette itération), appliqué au choix de l'utilisateur
lors de l'initialisation d'un projet :

- `default` : aucun type pré-créé.
- `light` : `epic`, `us` (UserStory), `ticket`, `bug`.
- `jira` : `epic`, `story`, `task`, `bug`, `subtask`.

### Templates de statuts (Lot 6)

Catalogue de statuts figé dans le code, sur le même principe que les templates de types de ticket, mais choisi
**indépendamment** dans l'assistant `tea init` (sélection séparée, pas de couplage avec le template de types) :
ce sont deux catalogues qui évoluent à des rythmes différents et qu'il serait artificiel de lier.

- `default` : aucun statut pré-créé.
- `light` : `backlog`, `wip`, `done`, `cancel` (4 statuts, demande initiale du Lot 6).
- `jira` : `backlog`, `todo`, `in-progress`, `in-review`, `done`, `cancelled` (6 statuts, calque simplifié du
  workflow logiciel par défaut de Jira Cloud).

## Alternatives écartées

- Rendre le 4e scénario (entreprise) sélectionnable dans `todo init` : écarté, ce mode désactive justement le CLI
  côté moteur ; il n'y a pas de workflow CLI à outiller pour ce cas.
- Templates de types de ticket téléchargeables/éditables en ligne : écarté pour cette itération (pas de besoin
  explicite de distribution dynamique au Point 3) ; un catalogue en dur suffit et reste simple à étendre plus tard.

## Conséquences

- Phase 11 implémente l'assistant `todo init` et les templates d'organisation.
- Phase 12 implémente les templates de types de ticket.
- Phase 22 (Lot 6) implémente les templates de statuts, avec leur propre question dans l'assistant.
