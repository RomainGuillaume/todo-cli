# ADR-0003 — Modèle métier Organization / Project / User et rattachement des objets ticket

- **Statut :** accepté
- **Date :** 2026-12-29
- **Phase :** 4, 5, 6, 13, 15, 17

## Contexte

`exemples/README.md` (Points 5, 6, 9, 10) demande une arborescence métier organizations → projects → users, et que
les types de ticket (Point 7), les statuts (Point 12) et les tickets (Point 8) s'y rattachent.

## Décision

Schéma retenu (tables SQLite aujourd'hui, mêmes entités pour PostgreSQL demain — cf. ADR futur sur Phase 20) :

- `organization(id, name, slug UNIQUE, created_at, updated_at)`
- `project(id, organization_id FK NOT NULL → organization ON DELETE CASCADE, name, slug UNIQUE par organisation,
  created_at, updated_at)`
- `user(id, organization_id FK NOT NULL → organization ON DELETE CASCADE, name, created_at, updated_at)`
- `project_user(project_id FK → project, user_id FK → user, created_at, PRIMARY KEY(project_id, user_id))` : matérialise
  la liste des utilisateurs autorisés à travailler sur un projet (Point 9).
- `ticket_type` (existant) : ajout de `organization_id` (nullable, FK → organization) et `project_id` (nullable, FK
  → project). Règle métier : **exactement un des deux doit être renseigné** (vérifiée en couche applicative/use case,
  pas en contrainte SQL `CHECK`, pour rester portable entre SQLite et PostgreSQL).
- `status` (nouvelle table, Point 12) : `id, icon, slug, name, organization_id` (nullable, FK), `project_id`
  (nullable, FK), `created_at, updated_at`. Même règle de rattachement qu'au-dessus.
- `ticket` (nouvelle table, Point 8) : `id, project_id FK NOT NULL → project, ticket_type_id FK NOT NULL →
  ticket_type, status_id FK NOT NULL → status, title, content, fields TEXT (JSON), created_at, updated_at`.
- `ticket_relation` (nouvelle table, Point 8) : `parent_ticket_id FK → ticket, child_ticket_id FK → ticket,
  relation_name TEXT`. Modélise la structure `children: { [relation: string]: string[] }` vue dans
  `exemples/TestExemple.md` (ex. une relation nommée `UserStory` entre un `Epic` et ses tickets enfants).

Un utilisateur appartient à une organisation (création, Point 10bis) et peut être autorisé sur zéro ou plusieurs
projets de cette organisation (`project_user`). Aucune notion de rôle fin (lecture/écriture/admin) n'est introduite
dans cette itération : « autorisé » signifie « a accès au projet ».

## Alternatives écartées

- Modèle multi-tenant avec rôles/permissions détaillés par organisation/projet : écarté pour cette itération, non
  demandé explicitement par le besoin et augmenterait fortement le périmètre. Le Point 6 (identité et habilitations)
  reste simplifié à « membre d'une organisation » + « autorisé sur un projet ». À réviser dans une itération future
  si le besoin se précise.
- Contrainte SQL `CHECK` pour imposer « un seul de organization_id/project_id » : écartée, support `CHECK` trop
  inégal entre SQLite et PostgreSQL pour une règle fiable ; la validation applicative (entité `Create*`/`Update*`,
  comme déjà fait pour les autres entités) est suffisante et cohérente avec le style du code existant.

## Conséquences

- Phases 4, 5, 6 créent `organization`, `project` (+ `project_user`), `user`.
- Phase 13 ajoute le rattachement de `ticket_type`.
- Phase 15 crée `status`.
- Phase 17 crée `ticket` et `ticket_relation`.
