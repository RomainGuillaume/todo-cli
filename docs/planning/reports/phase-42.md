# Rapport — Phase 42 : `ActingUserPort` et adaptateur CLI

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Le port `ActingUserPort` (ADR-0007) et son adaptateur CLI sont posés. Aucun consommateur n'est câblé :
   ticket purement additif.
2. **Fichiers clés.**
   - `src/core/ports/acting-user/acting-user.port.ts` (nouveau) : `ActingUserPort.getCurrentUserId(): Id | null`.
   - `src/infrastructure/adapters/acting-user/cli-acting-user.adapter.ts` (nouveau) : `CliActingUserAdapter`, lit
     `new ConfigService().load().currentUserId ?? null`.
   - `src/infrastructure/adapters/acting-user/cli-acting-user.adapter.test.ts` (nouveau).
3. **Décisions.**
   - Le port est une `interface` nommée `ActingUserPort`, comme le nom donné par la fiche (le port du logger s'appelle
     `ILoggerPort` dans un fichier `*-port.interface.ts` ; la fiche impose `acting-user.port.ts`, qui suit plutôt les
     ports de repositories).
   - Aucune mémorisation : chaque appel recharge la configuration.
4. **Écart avec la fiche.** Aucun.
5. **Tests.** 3 tests unitaires (`ConfigService` simulé) : retourne `currentUserId` quand défini ; `null` sinon ;
   relit la config à chaque appel. `npm test` → 41 fichiers, 379 tests, 379 passants (avant : 40 / 376).
6. **Vérifié.** `npm run build` passe. Aucun fichier existant n'est modifié.
7. **Limites.** L'adaptateur n'est pas encore injecté (Phases 43/44).
8. **Risques et découvertes.** Aucun.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
