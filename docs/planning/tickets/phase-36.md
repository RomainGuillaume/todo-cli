# Phase 36 — `tea type` sans sous-commande affiche l'aide

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** bug
**Niveau :** simple · **Rapport :** `../reports/phase-36.md`

**Objectif :** `tea type` invoqué sans sous-commande affiche l'aide Commander par défaut, comme `tea user`/`tea
status`/`tea project`/`tea org`, au lieu de dumper brutalement la liste des types en console.
**Dépend de :** aucune.

## Contexte à lire
- `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` (fin du fichier) : `ticketTypeCommand` est la
  seule commande de gestion à avoir conservé une vieille action résiduelle —
  `.arguments("[name:string]").action(async () => { ...; console.log(response.data); })` — exécutée quand `tea
  type` est appelé sans sous-commande.
- `src/interfaces/cli/commands/user/user.command.ts`, `status.command.ts`, `project.command.ts`,
  `organization.command.ts` : ces commandes de groupe n'ont **pas** d'`.action()` propre, donc Commander affiche
  son aide par défaut quand elles sont invoquées sans sous-commande — le comportement de référence à reproduire.

## Contraintes
- Supprimer uniquement `.arguments("[name:string]")` et le `.action(...)` résiduel de `ticketTypeCommand` ; ne
  rien changer d'autre dans ce fichier (les sous-commandes `add`/`ls`/`cat`/`rm`/`update`/`field`/`export`/`apply`
  restent telles quelles).
- Ne pas introduire de nouvelle logique d'affichage : le résultat attendu est exactement le comportement par
  défaut de Commander pour un groupe de commandes sans action, identique à `tea user`/`tea status`.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Retirer l'action résiduelle de `ticketTypeCommand` | `ticket-type.command.ts` | Compilation, test manuel |

## Critères d'acceptation
- [ ] `tea type` (sans argument) affiche l'aide de la commande, comme `tea user`/`tea status`/`tea project`/`tea
  org`.
- [ ] Toutes les sous-commandes de `tea type` (`add`, `ls`, `cat`, `rm`, `update`, `field add`/`rm`, `export`,
  `apply`) continuent de fonctionner à l'identique.
- [ ] Aucun test existant ne casse.

## Vérification
    npm test
    npm run build
    node dist/index.js type
    node dist/index.js type ls

## Hors périmètre
Aucune autre commande de gestion n'est concernée (elles n'ont pas cette action résiduelle).

## Risques
Aucun : changement d'une ligne, localisé.

## Questions / blocage
Aucun.
