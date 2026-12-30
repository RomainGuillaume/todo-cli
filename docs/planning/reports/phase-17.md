# Rapport — Phase 17 : Entité et persistance Ticket

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Entité métier `Ticket` (titre, contenu, champs custom en JSON, type, statut, projet) et
   `TicketRelation` (structure `children` de `TestExemple.md`), et leur persistance SQLite complète : repository
   `get`/`find`/`create`/`update`/`delete` + `addChild`/`removeChild`/`listChildren`. Validation applicative :
   un ticket doit utiliser un type et un statut du **même périmètre** (organisation ou projet) que son projet.
2. **Fichiers clés.**
   - `src/core/entities/ticket/ticket.entity.ts` (+ `ticket-field-values.type.ts`, `create/`, `update/`,
     `ticket.query.ts`) : `Ticket = Entity & {projectId, ticketTypeId, statusId, title, content, fields}`,
     `fields: Record<string, unknown>` (valeurs des champs custom, pas de redéfinition du champ — déjà portée par
     `TicketField`, cf. contrainte de la fiche). `UpdateTicket` ne porte volontairement que `statusId`/`title`/
     `content`/`fields` (optionnels) : le projet et le type d'un ticket ne changent jamais après création,
     conformément au hors périmètre des Phases 18/19.
   - `src/core/entities/ticket/relation/ticket-relation.entity.ts`, `ticket-child.type.ts` : `TicketRelation`
     (miroir strict des trois colonnes de l'ADR, pas d'`id`/timestamps, comme `project_user`) et `TicketChild =
     {relationName, ticket}`, type de retour de `listChildren`.
   - `src/core/ports/repositories/ticket.repository.port.ts` : `get`/`find`/`create`/`update`/`delete` +
     `addChild`/`removeChild`/`listChildren`.
   - `src/core/errors/validation/scope-mismatch.exception.ts` (nouveau) : `ScopeMismatchException`, distincte de
     `InvalidScopeException` (Phase 13, « aucun ou les deux » rattachements) — ici « le type/statut existe mais
     dans le mauvais périmètre ».
   - `src/infrastructure/databases/sqlite/migrations/20270104_create_ticket.ts`,
     `20270105_create_ticket_relation.ts` (nouvelles) : `ticket(id, project_id NOT NULL, ticket_type_id NOT NULL,
     status_id NOT NULL, title, content, fields TEXT, created_at, updated_at)`, FK `ON DELETE CASCADE` vers
     `project`/`ticket_type`/`status` ; `ticket_relation(parent_ticket_id, child_ticket_id, relation_name,
     PRIMARY KEY(les trois))`, FK `ON DELETE CASCADE` vers `ticket` pour les deux colonnes.
   - `models/ticket/ticket.model.ts`, `ticket-relation.model.ts`, `adaptators/ticket/ticket.adaptator.ts` :
     `fields` sérialisé/désérialisé en JSON (même pattern que `TicketField.content`).
   - `repositories/ticket.repository.ts` (+ `.test.ts`) : `TicketRepository._assertSameScope(projectId,
     ticketTypeId, statusId)` — requêtes directes sur `project`/`ticket_type`/`status` (pas d'instanciation des
     autres repositories, pour éviter un couplage repository → repository ; import des seules constantes de nom de
     table, déjà une pratique existante pour les jointures comme `ProjectRepository.listUsers`) — appelée à la
     création, et à la mise à jour uniquement si `statusId` change.
3. **Décisions.**
   - Validation de périmètre placée dans `TicketRepository` (comme `assertExactlyOneScope` en Phase 13) plutôt que
     reportée au seul use case de la Phase 18, car le critère d'acceptation de **cette** fiche l'exige
     explicitement (« Créer un ticket avec un type ou un statut d'un autre périmètre échoue »), avant même que la
     commande CLI n'existe.
   - `TicketRelation` n'est pas une `Entity` (pas d'`id`/`createdAt`/`updatedAt`) : fidèle à l'ADR qui ne liste que
     les trois colonnes, et cohérent avec `project_user` (autre table de liaison sans clé de substitution).
   - Clé primaire composite `(parent_ticket_id, child_ticket_id, relation_name)` sur `ticket_relation` : empêche un
     doublon exact, autorise plusieurs relations différentes entre les deux mêmes tickets si jamais besoin futur.
   - Pas de validation stricte des `fields` custom vis-à-vis des champs déclarés par le type (obligatoire/typage) :
     explicitement hors périmètre de la fiche, stockage JSON simple.
4. **Écart avec la fiche.** Aucun écart de périmètre.
5. **Tests.** `npm test` → 21 fichiers, 241 tests, tous verts (8 nouveaux, intégration SQLite réelle : cycle CRUD
   complet avec `fields` JSON, rejet d'un type d'une autre organisation, rejet d'un statut d'une autre
   organisation, rejet d'une mise à jour vers un statut d'une autre organisation, acceptation d'un type/statut
   rattachés directement au projet, ajout/liste/suppression d'une relation enfant, suppression en cascade des
   relations quand le parent est supprimé, rejet pour un projet inexistant).
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (241 passed).
   - `npm run build` → OK, aucune erreur TypeScript.
7. **Limites.** Aucune commande CLI (`todo add`/`ls`/`cat`/`update`) : Phases 18 et 19. Pas d'export Markdown
   agrégé multi-tickets (hors périmètre du lot).
8. **Risques et découvertes.** `_assertSameScope` effectue trois requêtes supplémentaires (`project`,
   `ticket_type`, `status`) à chaque création/changement de statut : acceptable au vu du volume attendu (CLI local,
   pas de contrainte de performance exprimée dans le besoin), à revisiter si un jour une API HTTP à fort trafic
   est ajoutée (hors périmètre actuel).

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
