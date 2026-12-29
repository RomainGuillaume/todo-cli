# Rapport — Phase 3 : Configuration projet en couches

**Modèle :** anthropic/claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Ajout de la couche de configuration « fichier projet » dans `ConfigService.load()`, résolue via
   `TEA_FILE` (chemin exact, pas de recherche) ou `./.tea.json` dans `process.cwd()` (pas de remontée
   d'arborescence), insérée entre le fichier global et les variables d'environnement `TEA_*`. Avertissement émis
   (`logger.warn`) quand ni fichier global ni fichier projet ne sont trouvés.
2. **Fichiers clés.**
   - `src/infrastructure/adapters/config/config.service.ts` : nouvelle méthode privée
     `_resolveProjectConfigPath()`, intégration dans `load()` (merge du fichier projet, détection combinée
     global+projet absents → `logger.warn("No configuration found here", ...)`).
   - `src/infrastructure/adapters/config/config.service.spec.ts` : 5 nouveaux tests (`.tea.json` prioritaire sur le
     fichier global, `TEA_FILE` prioritaire sur `.tea.json`, `TEA_FILE` pointant vers un fichier absent ne lève pas
     d'erreur, env `TEA_*` prioritaire sur le fichier projet, avertissement émis quand aucun fichier n'est trouvé).
3. **Décisions.** Réutilisation telle quelle de `_mergeFileConfig`/`_mergeDatabase` existants (déjà génériques sur
   le chemin de fichier), conformément à ADR-0002 — aucune nouvelle décision d'architecture nécessaire.
4. **Écart avec la fiche.** Aucun, au-delà de l'adaptation des noms (`TEA_FILE`/`.tea.json` au lieu de
   `TODO_FILE`/`.todo-cli.json`) déjà appliquée à la fiche elle-même après la Phase 2.
5. **Tests.** `npm test` → 10 fichiers, 108 tests (103 existants + 5 nouveaux), tous verts.
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (108 passed).
   - `npm run build` → OK.
   - `node dist/index.js config show` (sans config) → avertissement `"No configuration found here"` loggé, config
     par défaut retournée.
   - Vérification manuelle supplémentaire dans un répertoire temporaire : `.tea.json` avec `{"dev": true}` →
     `dev: true` repris dans `config show` ; avec `TEA_FILE` pointant vers un autre fichier
     (`{"dev": false, "logger": {"level": "debug"}}`), c'est ce fichier qui l'emporte sur `.tea.json`.
7. **Limites.** L'avertissement est émis via le logger structuré (pino), pas un message dédié convivial sur
   stderr : suffisant pour cette phase (détection), l'enchaînement interactif « proposer `tea init` » reste bien
   hors périmètre (Phase 11).
8. **Risques et découvertes.** Aucun. Les tests existants qui activaient `fs.existsSync` à `true` sans distinguer
   les chemins ont continué à fonctionner car `_mergeFileConfig` est idempotent (même contenu fusionné deux fois
   ne change pas le résultat) ; vérifié par l'exécution complète de la suite sans régression.

## Revue
**Relecteur :** — · **Verdict :** —
| Gravité | Fichier:ligne | Constat | Correction demandée |
|---|---|---|---|
