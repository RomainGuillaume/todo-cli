# Phase 41 — `tea ticket add` interactif : demande le projet si ambigu

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-41.md`

**Objectif :** en mode interactif, `tea add` (création de ticket) demande explicitement dans quel projet créer le
ticket quand aucune préférence n'est définie et que plusieurs projets existent, au lieu d'échouer sèchement
(remplace l'erreur actuelle « several projects exist, use --project »).
**Dépend de :** Phase 39 (préférence de projet branchée sur `resolveCurrentProject`).

## Contexte à lire
- `src/interfaces/cli/commands/ticket/ticket.command.ts` : `createTicketCommand`, branche interactive — appelle
  `resolveCurrentProject(projectRepository, options.project)` qui, après la Phase 39, résout dans l'ordre
  `--project` → préférence → projet unique → **erreur**. Ce ticket ne s'applique qu'à la branche **interactive**
  de `add` (pas au mode JSON/fichier, qui doit continuer à exiger un `project` slug explicite dans le payload,
  inchangé).
- `src/interfaces/cli/utils/current-project.ts` : `resolveCurrentProject`, dont le comportement final (erreur)
  reste inchangé pour tout appelant **non interactif** (`update`, `export`, `apply`, et `add` en mode JSON/fichier).

## Contraintes
- N'introduit pas de nouveau comportement pour `resolveCurrentProject` lui-même (ne pas le modifier à nouveau
  après la Phase 39) : ajouter une variante dédiée à l'usage interactif, ex. `resolveCurrentProjectOrPrompt()`,
  utilisée uniquement par la branche interactive de `createTicketCommand`.
- Cette variante : même résolution que `resolveCurrentProject` (`--project` → préférence → projet unique), mais
  si elle serait normalement ambiguë (plusieurs projets, aucune préférence, pas de `--project`), elle **prompt**
  (`select`) la liste des projets au lieu d'échouer — reprend le pattern déjà utilisé ailleurs dans ce fichier pour
  choisir un type/statut.
- Les modes JSON/fichier de `add` (et toutes les autres commandes `ticket`) gardent le comportement actuel
  (erreur sèche si le projet n'est pas résolu) : ce ticket ne change que l'expérience interactive de `add`.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Ajouter `resolveCurrentProjectOrPrompt` (ou équivalent) | `current-project.ts` | Test unitaire/manuel |
| 2 | Brancher sur la branche interactive de `createTicketCommand` | `ticket.command.ts` | Test manuel |

## Critères d'acceptation
- [ ] `tea add` (sans argument, sans `--project`, sans préférence, plusieurs projets existants) demande
  interactivement le projet au lieu d'échouer.
- [ ] `tea add` avec une préférence `currentProjectSlug` définie ne demande rien, utilise directement la
  préférence (comme avant ce ticket).
- [ ] `tea add '{"project": "...", ...}'` (mode JSON) continue d'exiger `project` dans le payload, sans prompt.
- [ ] Tous les tests existants passent.

## Vérification
    npm test
    npm run build
    node dist/index.js add

## Hors périmètre
- Tout changement du comportement non interactif (`update`, `export`, `apply`, `add` en JSON/fichier).

## Risques
Aucun particulier : extension localisée d'un seul chemin interactif.

## Questions / blocage
Aucun.
