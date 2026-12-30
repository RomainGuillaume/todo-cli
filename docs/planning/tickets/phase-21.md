# Phase 21 — Renommage du fichier de config projet `.tea.json` → `teapot.json`

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** refacto
**Niveau :** simple · **Rapport :** `../reports/phase-21.md`

**Objectif :** le fichier de config projet s'appelle désormais `teapot.json` (plus un dotfile) à la racine du
repo, à la place de `.tea.json`. Rien d'autre ne change (cf. addendum ADR-0001) : commande `tea`, préfixe `TEA_*`,
`TEA_FILE`, dossiers `~/.config/tea`/`~/.local/share/tea` restent identiques.
**Dépend de :** aucune.

## Contexte à lire
- `src/infrastructure/adapters/config/config.service.ts` : `getProjectConfigPath()` construit aujourd'hui
  `./.tea.json` (sauf si `TEA_FILE` est défini).
- `src/infrastructure/adapters/config/config.service.spec.ts` : tests qui vérifient ce chemin.
- `docs/planning/adr/ADR-0001-nom-du-produit.md` (section "Addendum (Lot 6)") : périmètre exact du renommage.
- Rechercher toute autre occurrence littérale de `.tea.json` dans le repo (README, exemples, docs) pour les
  mettre à jour.

## Contraintes
- Seul le nom du fichier change : `teapot.json`, sans le point initial.
- Remplacement net, aucune lecture de fallback sur `.tea.json` (pas d'utilisateurs en production, cf. ADR-0001).
- `TEA_FILE` continue de permettre de surcharger le chemin complet (comportement inchangé, juste la valeur par
  défaut qui change).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Changer la valeur par défaut de `getProjectConfigPath()` | `config.service.ts` | Compilation |
| 2 | Mettre à jour les tests et toute mention de `.tea.json` | `config.service.spec.ts`, README/exemples le cas échéant | Tests verts |

## Critères d'acceptation
- [ ] Sans `TEA_FILE`, `getProjectConfigPath()` retourne `<cwd>/teapot.json`.
- [ ] `tea init` (scope projet) écrit dans `./teapot.json` ; les commandes suivantes le relisent correctement.
- [ ] Aucune référence restante à `.tea.json` dans le code ou la documentation (hors mention historique dans les
  ADR, qui ne doit pas être modifiée).

## Vérification
    npm test
    npm run build

## Hors périmètre
- Migration automatique d'un `.tea.json` existant vers `teapot.json`.
- Tout autre renommage (commande, dossiers, préfixe d'environnement).

## Risques
Aucun risque notable, changement localisé.

## Questions / blocage
Aucun.
