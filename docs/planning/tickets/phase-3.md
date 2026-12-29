# Phase 3 — Configuration projet en couches

**Statut :** fait
**Lot :** [1](../lots/lot-1-nom-et-configuration.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-3.md`

**Objectif :** ajouter la couche de configuration « fichier projet » (Point 1 du besoin), résolue via `TEA_FILE`
ou `./.tea.json` dans le répertoire courant, insérée entre le fichier global et les variables d'environnement.
**Dépend de :** ADR-0002.

## Contexte à lire
- `src/infrastructure/adapters/config/config.service.ts` : `load()`, `_mergeFileConfig`, `_mergeDatabase` — logique
  à répliquer pour la couche projet.
- `src/infrastructure/adapters/config/config.service.spec.ts`, `env-overrides.spec.ts` : style de tests existant.
- `src/infrastructure/adapters/config/schema.ts` : schéma Zod partagé.
- `docs/planning/adr/ADR-0002-configuration-en-couches.md` : règles de résolution.

## Contraintes
- Pas de remontée d'arborescence : uniquement `TEA_FILE` (chemin exact) ou `./.tea.json` dans le répertoire
  courant (`process.cwd()`).
- Absence de fichier projet (y compris quand `TEA_FILE` pointe vers un chemin inexistant) : pas d'erreur, juste
  « pas de configuration projet trouvée ici ».
- Fichier projet malformé (JSON invalide) : erreur bloquante (`ConfigurationFailureException`), comme pour le
  fichier global.
- Même schéma de validation (`configSchema`) que le fichier global.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Écrire les tests de résolution (TEA_FILE présent/absent, `.tea.json` présent/absent, priorité vs fichier global et env) | `config.service.spec.ts` | Échec initial |
| 2 | Déterminer le chemin du fichier projet (`TEA_FILE` sinon `./.tea.json`) | `config.service.ts` (nouvelle méthode privée) | — |
| 3 | Fusionner le fichier projet entre le fichier global et les overrides d'env dans `load()` | `config.service.ts` | Tests verts |
| 4 | Émettre l'avertissement « no configuration found here » quand ni fichier global ni fichier projet ne sont trouvés | `config.service.ts` ou appelant CLI concerné | Vérification manuelle |

## Critères d'acceptation
- [x] Un `./.tea.json` dans le répertoire courant surcharge le fichier global.
- [x] `TEA_FILE=/chemin/custom.json` surcharge le fichier global, à la place de `./.tea.json`.
- [x] Les variables `TEA_*` restent prioritaires sur le fichier projet.
- [x] Aucun fichier projet trouvé → pas d'erreur, avertissement affiché.

## Vérification
    npm test
    npm run build
    node dist/index.js config show

## Hors périmètre
- L'assistant interactif complet proposant d'initialiser un projet (cf. Phase 11).
- Remontée d'arborescence (type `.git`).

## Risques
Veiller à ne pas régresser les tests existants de `config.service.spec.ts` qui vérifient déjà l'ordre
défauts/fichier global/env.

## Questions / blocage
Aucun.
