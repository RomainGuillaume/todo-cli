# ADR-0004 — Modes d'initialisation et templates

- **Statut :** accepté
- **Date :** 2026-12-29
- **Phase :** 11, 12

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

## Alternatives écartées

- Rendre le 4e scénario (entreprise) sélectionnable dans `todo init` : écarté, ce mode désactive justement le CLI
  côté moteur ; il n'y a pas de workflow CLI à outiller pour ce cas.
- Templates de types de ticket téléchargeables/éditables en ligne : écarté pour cette itération (pas de besoin
  explicite de distribution dynamique au Point 3) ; un catalogue en dur suffit et reste simple à étendre plus tard.

## Conséquences

- Phase 11 implémente l'assistant `todo init` et les templates d'organisation.
- Phase 12 implémente les templates de types de ticket.
