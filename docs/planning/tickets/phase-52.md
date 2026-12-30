# Phase 52 — Style des prompts interactifs

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-52.md`

**Objectif :** les prompts interactifs (`@inquirer/prompts`) stylent en gris les valeurs par défaut et indications
entre parenthèses de leurs messages (ex. `(leave empty to keep "X")`, `(optional)`), pour les distinguer
visuellement du texte principal de la question.
**Dépend de :** aucune.

## Contexte à lire
- Tous les appels `input({message: ...})`/`confirm({message, default})`/`select({message, ...})` contenant un
  segment entre parenthèses dans leur `message`, répartis dans :
  `src/interfaces/cli/commands/ticket/ticket.command.ts`,
  `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts`,
  `src/interfaces/cli/commands/status/status.command.ts`,
  `src/interfaces/cli/commands/organization/organization.command.ts`,
  `src/interfaces/cli/commands/project/project.command.ts`,
  `src/interfaces/cli/commands/user/user.command.ts`,
  `src/interfaces/cli/utils/scope-prompt.ts`.
- `@inquirer/prompts` accepte des chaînes déjà colorées (ANSI) dans `message` — aucune limitation technique à
  vérifier au préalable, pattern déjà utilisé ailleurs dans le projet pour les logs (`chalk.italic.gray(...)`
  dans `ticket.command.ts`/`ticket-type.command.ts`).

## Contraintes
- Petit helper partagé (ex. `grayHint(text: string): string` retournant `chalk.gray(text)`), pas une
  implémentation par fichier.
- Appliqué uniquement au segment entre parenthèses de chaque message de prompt (pas au texte principal de la
  question, qui garde son style par défaut) : ex. `` `Content ${grayHint("(leave empty to keep it unchanged)")}` ``.
- Ne touche pas aux messages qui n'ont pas de segment entre parenthèses.
- N'affecte que les prompts interactifs eux-mêmes ; aucun changement des messages de succès/erreur (`✔ -`/`Error:
  `, déjà stylés par ailleurs).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Ajouter le helper `grayHint`/équivalent | fichier utilitaire partagé (ex. `command-factory.ts` ou nouveau) | Compilation |
| 2 | Appliquer aux prompts des 6 fichiers de commande + `scope-prompt.ts` | fichiers listés ci-dessus | Test manuel |

## Critères d'acceptation
- [ ] Les indications entre parenthèses des prompts interactifs (`add`/`update` de tous les modèles,
  `scope-prompt.ts`) s'affichent en gris.
- [ ] Le texte principal de chaque question garde son style par défaut (pas de régression visuelle).
- [ ] Tous les tests existants passent (ce changement est purement visuel, aucune assertion de contenu ne doit
  dépendre du texte exact coloré si des tests existent sur ces messages — à vérifier).

## Vérification
    npm test
    npm run build
    node dist/index.js add
    node dist/index.js update <id>

## Hors périmètre
- Tout autre élément visuel du CLI (déjà traité par la Phase 33, `--help`).
- Retour enrichi des commandes de mutation : Phase 51 (indépendante).

## Risques
Aucun particulier : changement mécanique et purement visuel.

## Questions / blocage
Aucun.
