# Rapport — Phase 25 : `ticket add`/`update` : mécanisme d'input + children

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `tea add` (racine, pas de sous-groupe `ticket` dans ce projet — cf. point 3) et `tea update <id>`
   acceptent désormais un argument final optionnel `[input]` (Phase 23 : interactif par défaut, JSON inline, ou
   fichier JSON/Markdown), et permettent d'attribuer des children (de n'importe quel type de ticket, aucune
   protection ajoutée) à la création comme à la mise à jour, en mode interactif (boucle répétable) comme en mode
   JSON/fichier.
2. **Fichiers clés.**
   - `src/core/entities/ticket/create/create-ticket.entity.ts` : `CreateTicketChild` + `CreateTicket.children?`.
   - `src/core/entities/ticket/update/update-ticket.entity.ts` : `UpdateTicket.children?` (réutilise
     `CreateTicketChild`).
   - `src/application/use-cases/ticket/create-ticket.use-case.ts`, `update-ticket.use-case.ts` (+ `.test.ts`,
     nouveaux) : après `create`/`update`, chaque child déclaré est attaché via `ticketRepository.addChild` (mise
     à jour additive, les children existants ne sont jamais retirés).
   - `src/interfaces/cli/commands/ticket/ticket.command.ts` : `createTicketCommand`/`updateTicketCommand` gagnent
     l'argument `[input]`, branchés sur `resolveInputOrPrintError` (Phase 23, nouvel export pratique qui imprime
     l'erreur détaillée et positionne `process.exitCode` au lieu de lever) ; en mode JSON/fichier,
     `project`/`type`/`status` (slugs) sont résolus avec les mêmes règles de visibilité que le mode interactif
     (`isVisibleFromProject`) ; `promptTicketChildren()` factorise la boucle d'ajout de children, réutilisée par
     les deux commandes.
3. **Décisions.**
   - **Pas de sous-commande `ticket`.** Contrairement à ce que suggère le titre de la fiche (`tea ticket add`),
     le projet n'a jamais eu de groupe `ticket` : `createTicketCommand`/`listTicketCommand`/`showTicketCommand`/
     `updateTicketCommand` sont enregistrées directement à la racine (`src/interfaces/cli/index.ts`), sous les
     noms `add`/`ls`/`cat`/`update`. Décision : respecter l'existant plutôt que de renommer les commandes
     (changement de périmètre non demandé par ce ticket) ; la vérification manuelle (point 6) utilise donc
     `tea add`/`tea update`/`tea cat`/`tea ls`.
   - **`resolveInputOrPrintError` ajouté à `resolve-input.ts` (Phase 23).** Toutes les commandes de mutation à
     venir (Phases 27 à 29) ont besoin du même filet « erreur détaillée + `exitCode=1` sans lever » ; ajouté une
     fois dans l'utilitaire partagé plutôt que dupliqué dans chaque commande.
   - **Fusion additive des `fields` en mode JSON/fichier d'`update`.** Comme le mode interactif (qui ne modifie
     que les champs renseignés), le payload JSON de mise à jour fusionne ses `fields` par-dessus les valeurs
     existantes plutôt que de les remplacer entièrement.
4. **Écart avec la fiche.** Un seul, documenté ci-dessus (point 3) : les commandes manipulées sont `tea add`/
   `tea update`, pas `tea ticket add`/`tea ticket update` (aucune sous-commande `ticket` n'existe dans ce projet).
5. **Tests.** `npm test` → 33 fichiers, 300 tests, 299 passants ; l'unique échec (`cli.test.ts`, préexistant) est
   sans lien. Nouveaux tests : `create-ticket.use-case.test.ts`/`update-ticket.use-case.test.ts` (aucun child →
   `addChild` non appelé ; plusieurs children → `addChild` appelé pour chacun, dans l'ordre).
6. **Vérifié.**
   - `npx tsc --noEmit` → OK.
   - `npm test` → 299/300 (échec préexistant confirmé non lié).
   - `npm run build` → OK.
   - Vérification manuelle réelle (organisation/projet/type/statut créés via pseudo-terminal Python `pty`, cf.
     Phases 11/12/22, car ces commandes restent interactives jusqu'aux Phases 27-29) : `tea add
     '{"project":"website","type":"bug","status":"backlog","title":"First bug"}'` crée le ticket #1 sans prompt ;
     `tea add '{...,"children":[{"relationName":"blocks","childTicketId":1}]}'` crée le ticket #2 avec sa
     relation, visible via `tea cat 2 --json` (`"children": "blocks:1"`) ; `tea update 1
     '{"title":"First bug (renamed)","children":[{"relationName":"blocked-by","childTicketId":2}]}'` renomme le
     ticket #1 et lui attache un child, sans toucher aux autres champs ; `tea add '{"project":"nope",...}'` →
     erreur détaillée (« no project found with slug "nope" ») ; `tea add '{"project":"website"}'` (champs
     obligatoires manquants) → erreur détaillée listant `type`/`status`/`title` ; `tea ls --json` confirme
     qu'aucun des deux cas d'erreur n'a créé de ticket (exactement 2 tickets au total).
7. **Limites.** Comme prévu, `tea export`/`tea apply` ne sont pas encore implémentés (Phase 26).
8. **Risques et découvertes.** Le risque anticipé par la fiche (cohérence des règles métier en mode JSON/fichier,
   notamment `ScopeMismatchException`) est couvert : la résolution par slug en mode JSON/fichier réutilise
   `isVisibleFromProject`, la même fonction que le mode interactif, donc les mêmes règles de scope s'appliquent
   dans les deux modes sans duplication de logique.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
