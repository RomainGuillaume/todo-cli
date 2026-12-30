# Phase 33 — Aide (`--help`) homogène et stylée

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** refacto
**Niveau :** moyen · **Rapport :** `../reports/phase-33.md`

**Objectif :** `tea --help`, `tea <groupe> --help` et `tea <groupe> <commande> --help` ont un rendu homogène,
coloré et aéré, avec des descriptions dans une seule langue et un style uniforme, et montrent toujours les
paramètres (arguments/options) de chaque commande.
**Dépend de :** aucune (mais s'applique aussi aux commandes ajoutées par les Phases 25 à 30 : à faire en dernier
si possible, sinon les commandes de ces phases doivent reprendre la même convention).

## Contexte à lire
- `src/interfaces/cli/index.ts` : programme racine, seul endroit où `.version()`/`.description()` globaux sont
  définis.
- Tous les fichiers `src/interfaces/cli/commands/*/*.command.ts` : chaque commande instancie `new Command()`
  directement, sans configuration d'aide partagée (`configureHelp` n'est utilisé nulle part dans le projet).
- Constat concret de l'incohérence actuelle (`tea --help`, `tea user --help`) :
  - Descriptions en français pour `ticket`, `ticket-type`, `status`, `version` (ex. "Crée un ticket", "Gère les
    types de tickets") et en anglais pour `organization`, `project`, `user`, `config`, `init` (ex. "Creates a
    user", "Manages users").
  - Aucune couleur, aucun espacement entre sections au-delà du minimum fourni par défaut par `commander`.
  - Les paramètres (`[options]`, `<id>`, etc.) sont déjà affichés par `commander` dans la liste des
    sous-commandes (ex. `cat|show [options] <idOrName>`), mais noyés dans un rendu sans hiérarchie visuelle ; la
    demande porte sur la lisibilité de cet existant, pas sur une donnée manquante.
- `node_modules/commander` (v12.1.0) : pas de thème de couleurs intégré (arrivé en v13) ; la personnalisation se
  fait via `Command.configureHelp({formatHelp: (cmd, helper) => ...})`, à écrire à la main avec `chalk` (déjà une
  dépendance du projet).

## Décision prise pour ce ticket
Les descriptions de commandes sont uniformisées **en anglais** (décision du lead, documentée dans le tableau
Q/R du lot) : c'est déjà la langue majoritaire (`organization`/`project`/`user`/`config`/`init`, et tous les
messages d'erreur `console.error`), il n'y a donc que `ticket`, `ticket-type`, `status` et `version` à traduire,
plutôt que l'inverse.

## Contraintes
- Un seul utilitaire partagé fournit la configuration d'aide stylée (`configureHelp`), appliqué à **toutes** les
  commandes (racine, groupes, sous-commandes), pas copié-collé par fichier.
- Une seule fabrique de commande (`createCommand(name?)`) remplace les appels directs à `new Command()`/
  `new Command(name)` dans tous les fichiers de commandes, pour garantir que la configuration d'aide s'applique
  partout sans oubli.
- Style attendu : titres de section en couleur (ex. `chalk.bold.cyan("Usage:")`, `"Options:"`, `"Commands:"`),
  noms de commandes/options en couleur distincte de leur description, une ligne vide entre les sections,
  alignement des colonnes conservé (`commander` le calcule déjà via `helper.padWidth`).
- Les descriptions de commandes sont réécrites en anglais avec un style uniforme par verbe d'action : `add` →
  "Creates a *"/"Creates *", `ls`/`list`/`all` → "Lists *", `cat`/`show`/`detail` → "Shows a *'s details",
  `rm`/`delete`/`erase` → "Removes a *", commande de groupe → "Manages *".
- Ne pas changer le comportement fonctionnel des commandes, uniquement le rendu de l'aide et le texte des
  descriptions.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | `createCommand(name?)` + configuration d'aide stylée (`formatHelp` avec `chalk`) | `src/interfaces/cli/utils/command-factory.ts` (+ `.test.ts`) | Tests verts |
| 2 | Remplacer `new Command()` par `createCommand()` partout | `index.ts`, tous les fichiers `commands/*/*.command.ts` | Compilation |
| 3 | Uniformiser les descriptions en anglais, style par verbe d'action | `ticket.command.ts`, `ticket-type.command.ts`, `status.command.ts`, `version.command.ts` | Exécution manuelle |

## Critères d'acceptation
- [ ] `tea --help` affiche toutes les descriptions en anglais, avec des couleurs et un espacement cohérents.
- [ ] `tea user --help`, `tea ticket --help`, `tea type --help` ont le même rendu visuel (couleurs, espacement)
  que `tea --help`.
- [ ] `tea ticket cat --help` montre clairement l'argument `<id>` et les options `--format`/`--output` avec leur
  description, dans le même style que les autres commandes `cat`.
- [ ] Aucune commande du projet n'instancie plus `new Command()` directement en dehors de
  `command-factory.ts`.

## Vérification
    npm test
    npm run build
    node dist/index.js --help
    node dist/index.js user --help

## Hors périmètre
- Mise à jour des commandes ajoutées par les Phases 25 à 30 si elles n'existent pas encore au moment de ce
  ticket (elles devront simplement utiliser `createCommand()` et respecter le même style de description).
- Montée de version de `commander` (le rendu stylé est fait à la main avec `chalk`, pas via un thème intégré).

## Risques
Si ce ticket est développé avant les Phases 25 à 30, les commandes ajoutées ensuite devront reprendre la même
convention (`createCommand`, descriptions en anglais) ; à signaler dans leurs rapports respectifs si ce n'est
pas fait.

## Questions / blocage
Aucun.
