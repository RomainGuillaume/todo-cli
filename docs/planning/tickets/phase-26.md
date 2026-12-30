# Phase 26 — `ticket export`/`apply`

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-26.md`

**Objectif :** `tea ticket export <id> [--json|--md] [--output <file>]` exporte un ticket, et
`tea ticket apply <file>` applique un fichier JSON ou Markdown à un ticket existant.
**Dépend de :** Phases 23, 24, 25.

## Contexte à lire
- `docs/planning/adr/ADR-0006-mecanisme-input-generique-export-apply.md` (points 4, 5, 6) : contrat Markdown
  spécifique à `ticket` (table clé/valeur + `Content` + sections de relations) et règles `export`/`apply`.
- `src/interfaces/cli/commands/ticket/ticket.command.ts` : `renderTicketMarkdown` déjà existant (rendu
  `cat --format md`), à réutiliser tel quel pour `export`, et son pendant "parse" à écrire pour `apply`.
- Phase 23 : schéma d'input "ticket", utilitaire `resolveInput` (dont la partie "lire + parser un fichier" est
  directement réutilisable ici, en dehors de l'argument positionnel des commandes de mutation).

## Contraintes
- `export` ne doit pas dupliquer le rendu déjà utilisé par `cat` : appeler la même fonction.
- `apply` résout le ticket visé par son `id` présent dans le fichier (JSON ou Markdown) ; si le ticket n'existe
  pas, erreur détaillée ("aucun ticket avec cet id") ; `apply` ne crée jamais de ticket.
- Le parseur Markdown "ticket" doit être l'inverse exact de `renderTicketMarkdown` (même table clé/valeur, même
  section `Content`, mêmes sections de relations) — toute déviation de structure doit être rejetée avec une
  erreur détaillée plutôt qu'interprétée au mieux.
- `export` expose aussi `--json`/`--md` (Phase 24), `--md` par défaut si aucun format n'est précisé.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Parseur Markdown "ticket" → objet (inverse de `renderTicketMarkdown`) | `ticket.command.ts` ou nouveau fichier dédié (+ `.test.ts`) | Tests verts |
| 2 | Commande `tea ticket export <id>` | `ticket.command.ts` | Exécution manuelle |
| 3 | Commande `tea ticket apply <file>` (résolution + validation + `UpdateTicketUseCase`) | `ticket.command.ts` | Exécution manuelle |

## Critères d'acceptation
- [ ] `tea ticket export 1 --md` produit exactement le même contenu que `tea ticket cat 1 --md`.
- [ ] `tea ticket export 1 --json --output ticket-1.json` puis `tea ticket apply ticket-1.json` (après
  modification du fichier) met à jour le ticket.
- [ ] Un fichier Markdown à la structure incorrecte (section manquante, colonnes inattendues) est rejeté avec une
  erreur détaillée.
- [ ] `apply` sur un id de ticket inexistant échoue avec un message clair, sans rien créer.

## Vérification
    npm test
    npm run build

## Hors périmètre
- Création de ticket via `apply` (toujours une mise à jour, cf. ADR-0006).

## Risques
Le round-trip Markdown (export → édition manuelle → apply) est le point le plus délicat : prévoir au moins un
test d'intégration qui exporte, modifie un champ, puis applique, et vérifie le résultat en base.

## Questions / blocage
Aucun.
