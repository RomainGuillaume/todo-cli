# Phase 45 — Commande pour changer l'utilisateur actif

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-45.md`

**Objectif :** une commande CLI permet de changer l'utilisateur actif (`currentUserId` en config) sans relancer
`tea init`.
**Dépend de :** Phase 42 (`ActingUserPort` — ce ticket ne le consomme pas directement, mais s'inscrit dans le même
ADR-0007 ; la config `currentUserId` modifiée ici est ce que l'adaptateur CLI de la Phase 42 lit).

## Contexte à lire
- `docs/planning/adr/ADR-0007-utilisateur-agissant-et-audit.md` : point 5.
- `src/interfaces/cli/commands/user/user.command.ts` : `resolveSingleUser()` (résolution par id ou nom,
  réutilisable telle quelle), `userCommand` (groupe de sous-commandes existant : `add`, `ls`, `cat`, `rm`,
  `export`, `apply`).
- `src/infrastructure/adapters/config/config.service.ts` : `ConfigService.save({currentUserId})`.

## Contraintes
- Nouvelle sous-commande `tea user use <idOrName>` (cohérent avec `tea config use`, mais ciblée sur l'utilisateur
  — ne pas la mettre sous `config use`, qui ne connaît pas la notion d'utilisateur par id/nom, seulement des
  slugs) : résout l'utilisateur via `resolveSingleUser` (déjà existant), persiste `currentUserId` via
  `ConfigService.save()`.
- Message de confirmation cohérent avec le reste du CLI (`✔ - ...`).
- Erreur claire (code de sortie non nul) si l'utilisateur n'existe pas ou si l'identifiant est ambigu (déjà géré
  par `resolveSingleUser`).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Ajouter `tea user use <idOrName>` | `user.command.ts` | Test manuel |

## Critères d'acceptation
- [ ] `tea user use <idOrName>` change l'utilisateur actif et persiste `currentUserId`.
- [ ] Un identifiant invalide produit une erreur claire, rien n'est persisté.
- [ ] Tous les tests existants passent.

## Vérification
    npm test
    npm run build
    node dist/index.js user use <idOrName>
    node dist/index.js config show

## Hors périmètre
- Authentification/session CLI multi-utilisateur simultanée : non demandé (cf. Hors périmètre du lot).

## Risques
Aucun particulier.

## Questions / blocage
Aucun.
