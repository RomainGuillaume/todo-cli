# Phase 39 — Préférence projet/organisation branchée sur `ticket` et `project`

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-39.md`

**Objectif :** les préférences `currentProjectSlug`/`currentOrganizationSlug` posées en Phase 38 sont
effectivement consommées : les commandes `ticket` qui ciblent un projet unique (création, mise à jour, export)
utilisent la préférence comme nouveau palier de résolution ; `tea ls` filtre par le projet courant, ou par
l'organisation courante si aucun projet n'est sélectionné, ou ne filtre plus si aucun des deux n'est sélectionné ;
`tea project ls`/`cat` affichent l'organisation courante (information, pas un filtre).
**Dépend de :** Phase 38 (schéma + persistance des préférences).

## Contexte à lire
- `src/interfaces/cli/utils/current-project.ts` : `resolveCurrentProject()`, utilisé par `ticket add`/`update`
  (résolution du projet via `--project` puis « un seul projet existe ») — doit résoudre **exactement un** projet
  ou échouer, c'est le point de résolution des commandes qui mutent un ticket précis.
- `src/interfaces/cli/commands/ticket/ticket.command.ts` : `listTicketCommand` appelle aujourd'hui
  `resolveCurrentProject` et **échoue** si aucun projet n'est résolu (plusieurs projets, pas de `--project`) — ce
  comportement change ici : `ls` ne doit plus jamais échouer pour cette seule raison, il doit retomber sur un
  filtrage plus large (organisation) ou sur aucun filtrage.
- `src/interfaces/cli/commands/project/project.command.ts` : `listProjectCommand`/`showProjectCommand` (pas de
  notion d'organisation courante actuellement).
- `src/infrastructure/adapters/config/config.service.ts` : `ConfigService.load()` pour lire les préférences.

## Contraintes
- **`resolveCurrentProject()`** (utilisé par les commandes qui ciblent un projet précis : `ticket add`, `ticket
  update` pour résoudre le projet du ticket à mettre à jour, `ticket export`/`apply` pour résoudre le statut du
  projet) gagne un palier de résolution **entre** `--project` et le fallback « un seul projet existe » :
  1. `--project <slug>` explicite (inchangé, prioritaire, ne modifie jamais la préférence persistée) ;
  2. `currentProjectSlug` de la config, si définie ;
  3. exactement un projet existe en base (comportement actuel, inchangé) ;
  4. erreur explicite (comportement actuel, inchangé).
- **`tea ls` (`listTicketCommand`)** ne doit **plus** utiliser `resolveCurrentProject` (qui échoue en cas
  d'ambiguïté) : nouvelle résolution dédiée, en cascade, qui ne peut jamais échouer pour « pas de sélection » :
  1. `--project <slug>` explicite → filtre strictement sur ce projet (erreur si le slug n'existe pas, inchangé) ;
  2. sinon `currentProjectSlug` défini → filtre sur ce projet ;
  3. sinon `currentOrganizationSlug` défini → filtre sur tous les projets de cette organisation ;
  4. sinon → aucun filtre, tous les tickets de toutes les organisations/projets sont listés (lecture littérale de
     la demande initiale).
- Cette résolution de périmètre de listing est une fonction dédiée (ex. `resolveTicketListProjectIds`), distincte
  de `resolveCurrentProject` — ne pas réutiliser/dévoyer `resolveCurrentProject` pour ce cas, les deux contrats
  sont différents (un seul projet obligatoire vs filtre optionnel).
- `tea project ls`/`tea project cat` : si `currentOrganizationSlug` est définie, afficher une ligne d'information
  (ex. `chalk.gray`) indiquant l'organisation courante avant le tableau — purement informatif, ne filtre **pas**
  la liste des projets (la demande initiale ne demande que l'affichage, pas un filtrage de ce côté).
- Un `--project <slug>` explicite sur une commande ne réécrit jamais la préférence persistée (déjà vrai
  aujourd'hui pour les autres options, à ne pas casser).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | `resolveCurrentProject` : ajouter le palier préférence (`currentProjectSlug`) | `current-project.ts` (+ `.test.ts` si existant) | Tests unitaires |
| 2 | Nouvelle résolution de périmètre pour `ls` (projet préféré → organisation préférée → aucun filtre) | `current-project.ts` ou nouveau fichier utilitaire, `ticket.command.ts` | Tests unitaires + manuel |
| 3 | `tea project ls`/`cat` : ligne d'information sur l'organisation courante | `project.command.ts` | Test manuel |

## Critères d'acceptation
- [ ] `tea ticket add`/`update` utilisent `currentProjectSlug` quand `--project` est absent et qu'aucun projet
  unique n'existe (avant, cela échouait avec « several projects exist »).
- [ ] `tea ls` sans `--project` et sans préférence de projet, mais avec `currentOrganizationSlug` définie, liste
  les tickets de tous les projets de cette organisation.
- [ ] `tea ls` sans aucune préférence liste tous les tickets, toutes organisations confondues, sans erreur.
- [ ] `tea ls --project <slug>` continue de filtrer strictement sur ce projet, sans toucher à la préférence
  persistée.
- [ ] `tea project ls` affiche une mention de l'organisation courante quand elle est définie.
- [ ] Tous les tests existants passent.

## Vérification
    npm test
    npm run build
    node dist/index.js config use --organization <slug>
    node dist/index.js ls
    node dist/index.js config use --organization none
    node dist/index.js ls
    node dist/index.js project ls

## Hors périmètre
- Filtrer `tea project ls` par l'organisation courante (affichage uniquement, pas de filtre, cf. contraintes).
- Branchement du format de sortie par défaut : Phase 40.
- `tea ticket add` interactif proposant le choix du projet : Phase 41.

## Risques
Changement de comportement sensible de `tea ls` (il ne peut plus jamais échouer pour « projet ambigu ») : vérifier
qu'aucun test existant ne dépend de l'ancien comportement d'erreur.

## Questions / blocage
Aucun.
