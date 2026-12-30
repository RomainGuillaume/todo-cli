# Rapport — Phase 13 : Rattacher TicketType à Organization/Project

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `TicketType` porte désormais `organizationId`/`projectId` (nullable), avec la règle « exactement
   l'un des deux » (ADR-0003), validée en couche applicative (pas de `CHECK` SQL). Migration additive sur la table
   existante. `todo type add` demande le rattachement (organisation ou projet) avant de créer le type.
2. **Fichiers clés.**
   - `src/core/entities/ticket-type/ticket-type.entity.ts`, `create/create-ticket-type.entity.ts` : ajout de
     `organizationId: Id | null; projectId: Id | null` (optionnels en entrée de création).
   - `src/core/validators/exactly-one-scope.validator.ts` (nouveau) : `assertExactlyOneScope(value, resource)`,
     réutilisable tel quel par `Status` (Phase 15).
   - `src/core/errors/validation/invalid-scope.exception.ts` (nouveau) : `InvalidScopeException`, première
     exception de la catégorie `VALIDATION` du matrice d'erreurs (jusqu'ici inutilisée).
   - `src/infrastructure/databases/sqlite/migrations/20261230_add_org_project_to_ticket_type.ts` (nouveau) :
     `ALTER TABLE ... ADD COLUMN` idempotent (vérifie `PRAGMA table_info` avant d'ajouter), FK nullable vers
     `organization`/`project`, `ON DELETE CASCADE`. Enregistrée dans `MIGRATIONS` de `db-sqlite-client.ts`.
   - `models/ticket-type/ticket-type.model.ts`, `adaptators/ticket-type/ticket-type.adaptator.ts` : mapping
     `organization_id`/`project_id` ↔ `organizationId`/`projectId`.
   - `repositories/ticket-type.repository.ts` : `assertExactlyOneScope` appelé en tête de `create()` et
     `update()`, avant le `try` (échec synchrone, pas de log d'erreur applicative pour une validation).
   - `src/interfaces/cli/utils/scope-prompt.ts` (nouveau) : `promptForScope(organizationRepository,
     projectRepository, label)` — prompt partagé (choix organisation/projet, sélection dans la liste), réutilisable
     par `todo status add` (Phase 16).
   - `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : `createTicketTypeCommand` appelle
     `promptForScope` puis passe `...scope` à `types.create(...)`.
   - `src/interfaces/cli/commands/init/init.command.ts` : les types créés par les templates d'organisation
     (`tea init`) sont désormais attachés à l'organisation nouvellement créée (`organizationId: organization.id`),
     sinon la création aurait échoué avec `InvalidScopeException`.
3. **Décisions.**
   - Validation placée dans le repository (choke point unique de tous les appelants actuels, y compris la
     commande qui crée directement un `TicketTypeRepository` dans une transaction) plutôt que dans le seul
     `CreateTicketTypeWithFieldsUseCase` : ce use case n'est pas le seul chemin d'appel (`ticket-type.command.ts`
     construit son propre repository pour la transaction `types`/`fields`), donc une validation au niveau use case
     seul aurait pu être contournée.
   - `*.validator.port.ts` existants (`create-titcket-type.validator.port.ts`, etc.) laissés tels quels : ce sont
     des types `SchemaValidatorPort` non utilisés ailleurs dans le code (confirmé par recherche), pattern déjà mort
     avant cette phase (cf. rapport Phase 4) ; pas réutilisés ici pour rester cohérent avec les repositories
     existants qui valident directement.
   - `promptForScope` extrait dans `interfaces/cli/utils` dès cette phase (plutôt qu'en Phase 16) car dupliquer
     ~25 lignes de prompts organisation/projet entre `type add` et le futur `status add` n'apporte rien ; signature
     prend les deux repositories déjà construits par l'appelant, pas de dépendance cachée au contexte DB.
4. **Écart avec la fiche.** Aucun écart de périmètre. Commandes `ls`/`cat`/`rm` de `todo type` non touchées
   (Phase 14, hors périmètre ici).
5. **Tests.** `npm test` → 19 fichiers, 206 tests, tous verts (dont 3 nouveaux unitaires sur `create`/`update`
   rejetant un rattachement invalide, et 4 nouveaux d'intégration SQLite réelle : création attachée à une
   organisation, création attachée à un projet, rejet FK sur organisation inexistante, suppression en cascade).
   `cli.test.ts` adapté : le test `persists fields with their parent type in SQLite` crée désormais une
   organisation avant le type (sinon rejeté par la nouvelle validation).
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (206 passed).
   - `npm run build` → OK, aucune erreur TypeScript.
   - `node dist/index.js type --help` → affiche bien la sous-commande `add`.
   - Vérification de bout en bout sur le binaire buildé, contre une vraie base SQLite fichier
     (`/tmp/.../tea.db`) : création d'une organisation via `org add` (pipe stdin, fonctionne comme en Phase 8),
     puis `TicketTypeRepository.create({..., organizationId})` directement (script Node ponctuel important
     `dist/...`) → type créé avec `organizationId` renseigné et `projectId: null` ; `create({..., })` sans aucun
     rattachement → rejeté avec `InvalidScopeException` ; `create({..., organizationId, projectId})` (les deux à la
     fois) → même rejet. `node dist/index.js type` (affichage brut existant) confirme la persistance et le mapping
     correct des deux nouveaux champs.
7. **Limites.** Le flux interactif complet `todo type add` (enchaînement `select` → `input` → `select` → boucle
   `input`/`confirm`/`select` via un pipe stdin non-TTY) n'a pas pu être automatisé de bout en bout dans cette
   vérification : le premier `select` (`promptForScope`) se résout correctement (observé dans la sortie), mais le
   `input` suivant (nom du type) ne reçoit plus les octets du pipe une fois le premier `select` terminé — limitation
   de l'interaction entre les deux modes de lecture stdin de `@inquirer/prompts` en environnement non-TTY, déjà
   présente avant cette phase (aucun test existant ne mélangeait `select` et `input` dans un même pipe) et non
   introduite par ce ticket. La logique métier (validation, persistance, mapping, prompt de sélection du
   rattachement) est néanmoins intégralement vérifiée par les tests automatisés et la vérification directe sur le
   binaire buildé ci-dessus. À creuser si une phase future a besoin d'une vérification interactive automatisée
   complète (par exemple via un pty réel, `node-pty`/`script`).
8. **Risques et découvertes.** Les types déjà créés avant cette phase (sans rattachement) ne sont pas repris : ils
   restent en base avec `organization_id`/`project_id` à `NULL`, lisibles via `todo type` (affichage brut), mais
   `update()` sur un tel type échouera désormais tant qu'un rattachement explicite n'est pas fourni — comportement
   conforme à la contrainte de la fiche (pas de migration de données forcée).

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
