# Phase 42 — `ActingUserPort` et adaptateur CLI (ADR-0007)

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-42.md`

**Objectif :** introduire le port `ActingUserPort`, seule source autorisée pour résoudre « qui agit » au moment
d'une mutation, et son implémentation CLI (adossée au `currentUserId` déjà présent en config). Ce ticket pose
l'abstraction et son adaptateur ; aucun repository ne la consomme encore (Phases 43/44).
**Dépend de :** aucune.

## Contexte à lire
- `docs/planning/adr/ADR-0007-utilisateur-agissant-et-audit.md` : décision à implémenter, points 1 et 2.
- `src/core/ports/logger/logger-port.interface.ts` : exemple de port existant isolant un point de variation
  technique (même esprit à reproduire pour l'utilisateur agissant).
- `src/infrastructure/adapters/logger/logger.ts` : exemple d'implémentation concrète d'un port, pour le style
  attendu de l'adaptateur.
- `src/infrastructure/adapters/config/config.service.ts` : `ConfigService.load().currentUserId` (déjà existant,
  optionnel), seule source pour l'adaptateur CLI.
- `src/core/data/id.type.ts` : type `Id`.

## Contraintes
- `ActingUserPort` (`src/core/ports/acting-user/acting-user.port.ts` ou équivalent cohérent avec l'arborescence
  `src/core/ports/`) expose une seule méthode : `getCurrentUserId(): Id | null`.
- Aucun repository/use-case/commande ne doit lire `ConfigService`/`currentUserId` directement pour l'audit — ce
  ticket se limite à poser le port et son implémentation ; le câblage dans les repositories est hors périmètre
  (Phases 43/44).
- Implémentation CLI (seule fournie dans ce lot, ex. `CliActingUserAdapter` dans
  `src/infrastructure/adapters/acting-user/`) : instancie `ConfigService`, retourne `currentUserId ?? null`.
- Pas de cache/état mutable propre à l'adaptateur : une lecture de la config à chaque appel, comme le reste du
  CLI (chaque commande recharge sa config).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Créer le port `ActingUserPort` | `src/core/ports/acting-user/acting-user.port.ts` (nouveau) | Compilation |
| 2 | Créer l'adaptateur CLI | `src/infrastructure/adapters/acting-user/cli-acting-user.adapter.ts` (nouveau, + `.test.ts`) | Test unitaire |

## Critères d'acceptation
- [ ] `ActingUserPort.getCurrentUserId()` existe, typé `Id | null`.
- [ ] L'adaptateur CLI retourne `currentUserId` de la config quand défini, `null` sinon.
- [ ] Aucun repository/commande existant n'est modifié par ce ticket (aucune régression possible).
- [ ] Tous les tests existants passent.

## Vérification
    npm test
    npm run build

## Hors périmètre
- Câblage dans `TicketRepository`/`TicketTypeRepository` et les autres : Phase 43.
- Colonnes d'audit sur les entités : Phases 43/44.
- Toute implémentation « API web » du port : hors périmètre du lot entier (cf. ADR-0007).

## Risques
Aucun : ticket purement additif, sans consommateur, donc sans risque de régression.

## Questions / blocage
Aucun.
