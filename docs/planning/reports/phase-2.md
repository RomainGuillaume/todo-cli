# Rapport — Phase 2 : Renommer le produit en Teapot (commande `tea`)

**Modèle :** anthropic/claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Renommage complet du produit : nom commercial **Teapot**, commande shell **`tea`**, et tous les
   identifiants techniques dérivés (répertoires de config/données, préfixe des variables d'environnement, fichier
   d'entrée du binaire, nom du fichier SQLite par défaut).
2. **Fichiers clés.**
   - `package.json` : `name: "teapot"`, `description`, `bin: {"tea": "dist/index.js"}`.
   - `src/bin/todo-cli.ts` → `src/bin/tea.ts` (renommé), `src/index.ts` (import mis à jour).
   - `src/interfaces/cli/index.ts` : nom du programme Commander forcé à `"tea"` (plutôt que `pkg.name` = `"teapot"`),
     pour que `--help` affiche l'usage réel de la commande.
   - `src/infrastructure/adapters/config/default.ts` : répertoires `~/.config/tea`, `~/.local/share/tea`, fichier
     `tea.db`.
   - `src/infrastructure/adapters/config/env-overrides.ts`, `config.service.ts` : préfixe `TODO_CLI_*` → `TEA_*`.
   - `src/interfaces/cli/commands/config/config.command.ts` : commentaire mis à jour.
   - Tests mis à jour : `cli.test.ts`, `config.service.spec.ts`, `env-overrides.spec.ts`, `default.spec.ts`.
   - `README.md` : titre et intro.
3. **Décisions.** ADR-0001 mis à jour pour refléter le choix final (renommage complet, pas de couche de
   rétrocompatibilité, pas de migration de données). Ticket Phase 2 réécrit avant exécution pour couvrir ce
   périmètre élargi par rapport à la version initiale du ticket (qui ne prévoyait qu'un changement de texte).
4. **Écart avec la fiche.** Le périmètre du ticket a été étendu, avec l'accord de l'utilisateur, au-delà de la
   version initiale (texte seulement) pour inclure le renommage technique complet (commande, config, env). Ticket
   et ADR mis à jour avant le développement pour documenter ce changement de portée.
5. **Tests.** `npm test` → 10 fichiers, 103 tests, tous verts.
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (103 passed).
   - `rm -rf dist && npm run build` → OK, `dist/bin/tea.js` généré (plus de résidu `todo-cli.js`).
   - `node dist/index.js version` → `teapot 1.0.0`.
   - `node dist/index.js --help` → `Usage: tea [options] [command]`, description Teapot affichée.
   - `grep -rn "todo-cli|TODO_CLI_|TODO_FILE" src/` → aucune occurrence restante.
7. **Limites.** `TODO_FILE`/`TEA_FILE` n'existe pas encore dans le code (prévu Phase 3) : seul le nom cible
   (`TEA_FILE`, `.tea.json`) a été documenté dans l'ADR, rien à renommer ici.
8. **Risques et découvertes.** Aucun risque : pas d'utilisateurs en production, donc pas de migration de données ou
   de configs existantes à gérer. `exemples/README.md` et `exemples/TestExemple.md` (hors périmètre de ce ticket,
   déjà modifiés par ailleurs) continuent de mentionner `todo`/`todo-cli` dans leurs exemples narratifs ; non
   touchés ici car ce sont des documents d'expression de besoin, pas du code ou de la doc produit.

## Revue
**Relecteur :** — · **Verdict :** —
| Gravité | Fichier:ligne | Constat | Correction demandée |
|---|---|---|---|
