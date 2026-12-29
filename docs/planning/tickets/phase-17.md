# Phase 17 — Entité et persistance Ticket

**Statut :** à faire
**Lot :** [4](../lots/lot-4-types-statuts-tickets.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-17.md`

**Objectif :** créer l'entité métier `Ticket` (titre, contenu, champs custom, type, statut, projet, relations
enfants) et sa persistance SQLite. Couvre la persistance du Point 8 du besoin.
**Dépend de :** Phases 13, 15.

## Contexte à lire
- `src/core/entities/ticket-field/ticket-field-content.type.ts`, `ticket-field.entity.ts` : forme des champs déjà
  existants, réutilisée pour les « fields » custom d'un ticket.
- `exemples/TestExemple.md` : forme indicative du type `Ticket` (`type`, `id`, `status`, `title`, `content`,
  `fields`, `children`) — **à ne pas prendre au pied de la lettre** (incohérences connues, cf.
  `docs/documentation.md` §4.3), mais utile comme inspiration de structure.
- `docs/planning/adr/ADR-0003-modele-organisation-projet-user.md` : schéma des tables `ticket` et
  `ticket_relation`.

## Contraintes
- `ticket(id, project_id FK NOT NULL, ticket_type_id FK NOT NULL, status_id FK NOT NULL, title, content,
  fields TEXT (JSON), created_at, updated_at)`.
- `ticket_relation(parent_ticket_id FK, child_ticket_id FK, relation_name TEXT)` pour la structure `children`.
- Un ticket créé doit utiliser un type et un statut rattachés à son organisation/projet (pas de mélange entre
  périmètres) : validation applicative dans le use case de création.
- Les `fields` custom d'un ticket s'ajoutent à ceux imposés par son type, sans dupliquer la définition déjà portée
  par `TicketField` (le ticket stocke les valeurs, pas la redéfinition du champ).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Entité `Ticket`, `CreateTicket`, `UpdateTicket`, `TicketQuery` | `src/core/entities/ticket/**` | Compilation |
| 2 | Entité `TicketRelation` (ou modélisation équivalente dans le port) | `src/core/entities/ticket/relation/**` | Compilation |
| 3 | Port `TicketRepositoryPort` (incluant la gestion des relations enfants) | `src/core/ports/repositories/ticket.repository.port.ts` | Compilation |
| 4 | Migrations `create_ticket` et `create_ticket_relation` | `migrations/<timestamp>_create_ticket.ts`, `_create_ticket_relation.ts` | Migrations appliquées |
| 5 | Modèle + adaptateur persistant ↔ entité | `models/ticket/`, `adaptators/ticket/` | Compilation |
| 6 | Repository SQLite (`get`, `find`, `create`, `update`, `delete`, `addChild`, `removeChild`, `listChildren`) + tests | `repositories/ticket.repository.ts`, `.test.ts` | Tests verts |

## Critères d'acceptation
- [ ] Le repository SQLite couvre `get`, `find`, `create`, `update`, `delete`, `addChild`, `removeChild`,
  `listChildren`.
- [ ] Créer un ticket avec un type ou un statut d'un autre périmètre (organisation/projet) échoue avec un message
  clair.

## Vérification
    npm test
    npm run build

## Hors périmètre
- Commandes CLI (`todo add`/`ls`/`cat`/`update`) : cf. Phases 18 et 19.
- Validation stricte des `fields` custom vis-à-vis du type (obligatoire/typage) : limitée à un stockage simple
  dans cette phase, validation fine hors périmètre sauf si trivialement couverte par les types existants.

## Risques
La relation parent/enfant multi-nommée (`relation_name`) est la partie la plus délicate : couvrir au minimum un
cas d'usage (ex. un Epic avec des UserStory enfants) par un test d'intégration.

## Questions / blocage
Aucun.
