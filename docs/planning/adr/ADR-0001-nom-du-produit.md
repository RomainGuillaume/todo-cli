# ADR-0001 — Nom du produit

- **Statut :** tranché
- **Date :** 2026-12-29
- **Phase :** 2

## Contexte

`exemples/README.md` (Point 0) demande un nom plus commercial que `todo-cli`, le moteur n'étant pas qu'un CLI mais
aussi une API embarquée. Ce nom doit pouvoir désigner le produit dans son ensemble (moteur + CLI + API), pas
seulement la commande shell.

## Décision

- Nom commercial retenu : **Teapot**.
- Contrairement à la proposition initiale (nom commercial seul, identifiants techniques conservés), l'utilisateur a
  choisi de renommer aussi les identifiants techniques, de façon cohérente avec le nouveau nom :
    - commande shell : `todo` → **`tea`**
    - paquet npm (`package.json#name`) : `todo-cli` → **`teapot`**
    - répertoires de config/données : `~/.config/todo-cli` → `~/.config/tea`, `~/.local/share/todo-cli` →
      `~/.local/share/tea`
    - préfixe des variables d'environnement : `TODO_CLI_*` → `TEA_*`, `TODO_FILE` → `TEA_FILE`
    - fichier de config projet : `.todo-cli.json` → `.tea.json`
    - fichier binaire d'entrée : `src/bin/todo-cli.ts` → `src/bin/tea.ts`

## Alternatives écartées

- Garder la commande/les dossiers/les variables sous `todo`/`todo-cli`/`TODO_CLI_*` pendant que seul le nom
  commercial change : écarté par l'utilisateur, jugé incohérent (le produit s'appelle Teapot mais sa commande et sa
  config restent `todo`).
- Introduire un alias `tea` en plus de `todo` pour la rétrocompatibilité : non demandé, pas de base installée à
  préserver à ce stade du projet.

## Conséquences

- Pas de migration de données existantes : le projet n'a pas d'utilisateurs en production, le renommage se fait
  sans couche de compatibilité.
- Phase 2 applique le renommage complet : `package.json` (`name`, `bin`, `description`), README, `src/bin/`,
  préfixe des variables d'environnement, noms de répertoires de config/données, et les tests qui vérifient ces
  valeurs.
- Tous les tickets suivants qui mentionnent encore `todo`, `todo-cli`, `TODO_CLI_*` ou `TODO_FILE` dans leurs
  exemples de commandes doivent être lus en substituant mentalement `tea`/`TEA_*`/`TEA_FILE` ; ils seront corrigés
  au fil de l'eau au moment de leur développement plutôt que réécrits tous en masse ici.

## Addendum (Lot 6)

Le besoin du Lot 6 demande de renommer spécifiquement le fichier de config **projet** : `.tea.json` → `teapot.json`
(sans le point initial, donc plus un dotfile). Ce changement est **limité à ce seul fichier** : la commande `tea`,
le paquet `teapot`, le préfixe d'environnement `TEA_*`/`TEA_FILE`, et les répertoires `~/.config/tea`/
`~/.local/share/tea` ne sont pas concernés et restent tels que décidés ci-dessus. Remplacement net, sans
rétrocompatibilité (même logique qu'au Point ci-dessus : pas d'utilisateurs en production). Implémenté en
Phase 21 (Lot 6).
