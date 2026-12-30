# Rapport — Phase 14 : Commandes `todo type ls/cat/rm` avec formats et filtres

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `todo type` dispose maintenant de `ls`/`all`/`list`, `cat`/`show`/`detail` et `rm`/`delete`/`erase`,
   avec `--format table|json|markdown|md`, `--output <file>` et `--filter` (`ls`), en plus de `add` (Phase 13).
   Chaque type a désormais un `slug` dérivé du nom, unique dans son périmètre organisation/projet (index unique
   partiel SQLite). `rm` refuse la suppression si des tickets sont liés, sauf `--force` — en l'état un no-op
   documenté, la table `ticket` n'existant pas encore (Phase 17).
2. **Fichiers clés.**
   - `src/core/entities/ticket-type/ticket-type.entity.ts` : ajout de `slug: string`.
   - `src/core/entities/ticket-type/update/update-ticket-type.entity.ts` : exclut désormais aussi `slug` de
     `UpdateTicketType` (dérivé du nom, jamais fourni en entrée, comme pour `Organization`/`Project`).
   - `src/infrastructure/databases/sqlite/migrations/20261231_add_slug_to_ticket_type.ts` (nouveau) : colonne
     `slug` additive, rétro-remplie pour les types existants (`lower(name)`), puis deux index uniques **partiels**
     `idx_ticket_type_organization_slug`/`idx_ticket_type_project_slug` (`WHERE organization_id/project_id IS NOT
     NULL`) — un type attaché à une organisation et un type attaché à un projet peuvent partager le même slug,
     seule l'unicité *au sein d'un même périmètre* est imposée.
   - `models/ticket-type/ticket-type.model.ts`, `adaptators/ticket-type/ticket-type.adaptator.ts` : `slug` dérivé
     via `sanitizeString(name)` à la création/mise à jour (même utilitaire que `Organization`/`Project`).
   - `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` (réécrit) : `listTicketTypeCommand` (colonnes
     `color`/`slug`/`name`/`createdAt`/`fields`, emoji couleur via une table `COLOR_EMOJI`, décompte des champs via
     `TicketFieldRepository.find()` agrégé en mémoire par `ticketTypeId`), `showTicketTypeCommand` (mêmes colonnes +
     `scope`, résolution par slug avec désambiguïsation `--organization`/`--project`), `removeTicketTypeCommand`
     (même garde-fou que `project rm`/`org rm`, message conforme à l'exemple du Point 7 : `Your project has linked
     tickets using the "Epic" issue type.`).
3. **Décisions.**
   - Unicité du slug implémentée en base (index uniques partiels), pas seulement en mémoire : plus proche du
     comportement réel attendu (cohérent avec `UNIQUE(organization_id, slug)` de `project`), et SQLite supporte
     nativement les index partiels (`CREATE UNIQUE INDEX ... WHERE ...`), solution plus simple qu'une contrainte
     `CHECK` ou qu'une validation applicative dupliquée pour chaque périmètre.
   - `scope` affiché comme `organization:<slug>`/`project:<slug>` uniquement dans `cat` (comme `users` pour
     `project cat`), pas dans `ls`, pour rester fidèle à l'exemple du Point 7 qui ne montre pas cette colonne en
     liste.
   - Désambiguïsation par `--organization <slug>` **et** `--project <slug>` (pas un seul comme pour `project`) : un
     ticket type peut être rattaché à l'un ou l'autre, les deux options de désambiguïsation sont donc nécessaires
     symétriquement.
   - La commande `add` renvoie désormais le slug créé dans le message de confirmation (`✔ - Ticket type "Bug"
     (bug) saved`), pour rester cohérent avec `org add`/`project add` qui affichent déjà le slug.
4. **Écart avec la fiche.** Aucun écart de périmètre.
5. **Tests.** `npm test` → 19 fichiers, 211 tests, tous verts (5 nouveaux : dérivation du slug, rejet d'un doublon
   de slug au sein d'une même organisation, au sein d'un même projet, autorisation du même slug entre deux
   organisations, et entre une organisation et un projet — tests d'intégration réels sur SQLite en mémoire, même
   patron que `project.repository.test.ts`).
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (211 passed).
   - `npm run build` → OK.
   - Sur le binaire buildé, contre une vraie base SQLite fichier, après amorçage direct via les repositories
     (organisation + deux types + deux champs sur « Epic ») : `type ls` (table) affiche bien `color slug name
     createdAt fields` avec les emoji couleur et les décomptes corrects (« 2 fields », « 0 fields ») ; `type ls
     --format json` et `--format markdown` produisent des sorties valides et cohérentes ; `type cat epic --format
     json` affiche le détail avec `scope: "organization:acme"` ; `type cat missing` → `Error: no ticket type found
     with slug "missing"`, code de sortie 1 ; `type rm bug` (aucun ticket lié, garde-fou no-op) → `✔ - Ticket type
     "bug" removed`, confirmé disparu de `type ls` ensuite.
7. **Limites.** Comme documenté dans la fiche, le garde-fou `rm` est un no-op tant que la table `ticket` n'existe
   pas (aucune vérification réelle de tickets liés) ; non repris dans les Phases 17/18 (hors périmètre de leurs
   fiches respectives). Le flux interactif complet de `type add` reste sujet à la même limitation de vérification
   automatisée par pipe non-TTY que documentée au rapport Phase 13 (non ré-testée ici, `add` non modifié sur ce
   point).
8. **Risques et découvertes.** Aucun nouveau. Les deux index uniques partiels sont vérifiés par les tests
   d'intégration ; `DROP COLUMN`/`DROP INDEX` de la migration `down()` sont présents mais non exercés par un test
   dédié (symétrique aux migrations précédentes, déjà non testées dans ce sens par les phases antérieures).

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
