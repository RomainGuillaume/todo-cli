# ADR-0002 — Résolution de la configuration en couches

- **Statut :** accepté
- **Date :** 2026-12-29
- **Phase :** 3

## Contexte

`exemples/README.md` (Points 1 et 4) demande deux couches de configuration :

- une configuration **projet**, trouvée soit à la racine du répertoire où le CLI est utilisé, soit à l'emplacement
  désigné par la variable d'env `TEA_FILE` ;
- une configuration **générale** (utilisateur), déjà implémentée (`ConfigService`, `~/.config/tea/config.json`).

Aujourd'hui, `ConfigService.load()` ne connaît que : défauts → fichier global → variables d'env `TEA_*`. Il
manque la couche « fichier projet ».

## Décision

Ordre de priorité retenu (du plus faible au plus fort) :

1. Valeurs par défaut (`initializeConfig`)
2. Fichier de config **global** (`~/.config/tea/config.json`)
3. Fichier de config **projet** (nouveau)
4. Variables d'environnement `TEA_*` (inchangé, priorité la plus haute)

Résolution du chemin du fichier projet :

- si `TEA_FILE` est défini, son chemin est utilisé tel quel (pas de recherche) ; absence du fichier à ce chemin est
  traitée comme « pas de configuration projet » (avertissement, pas une erreur bloquante) ;
- sinon, seul `./.tea.json` dans le **répertoire courant** (pas de remontée d'arborescence façon `.git`) est
  recherché, conformément à la formulation « à la racine de là où le cli est utilisé ».

Format du fichier projet : JSON, même schéma Zod (`configSchema`) que le fichier global, fusion partielle avec la
même logique que `ConfigService._mergeFileConfig` / `_mergeDatabase`.

Quand ni fichier projet ni fichier global ne sont trouvés, le CLI affiche un avertissement
(`there is no configuration found here`) et indique la commande `tea init` (cf. Phase 11) ; l'enchaînement
interactif complet (proposition d'initialisation, choix de la BDD) est hors périmètre de ce ticket et relève de
Phase 11.

## Alternatives écartées

- Remontée d'arborescence type `.git` (recherche dans les répertoires parents) : écartée, le besoin précise
  explicitement « à la racine de là où le cli est utilisé », et cela évite les ambiguïtés en mono-repo.
- Format YAML/TOML pour le fichier projet : écarté, incohérent avec le fichier global existant (JSON) et avec le
  mécanisme de fusion déjà en place.

## Conséquences

- Phase 3 implémente cette couche et ses tests.
- Phase 11 (assistant `tea init`) s'appuie sur cette résolution pour détecter l'absence de configuration.

## Addendum (Lot 6.1)

Le Lot 6.1 ajoute une 5e couche, au-dessus de la configuration déjà résolue, propre au confort d'usage du CLI (pas
une notion métier, cf. demande initiale) :

- `currentProjectSlug` et `currentOrganizationSlug` (nullables), stockés dans le fichier de config **utilisateur**
  (`~/.config/tea/config.json`) via `ConfigService`, modifiables par `tea config use --project <slug>`/
  `--organization <slug>` (absence de valeur = aucune sélection).
- `defaultOutputFormat` (`table`/`json`/`md`), même mécanisme, consulté uniquement par les commandes de listing
  (`ls`/`list`/`all`) quand ni `--format`, ni `--json`, ni `--md` n'est fourni (ADR-0006 point 7 inchangé sinon :
  priorité toujours à un format explicite sur la ligne de commande).
- Sélectionner une organisation qui ne contient pas le projet actuellement sélectionné retire ce dernier (évite un
  état persistant incohérent).
- Un `--project <slug>` explicite sur une commande continue de primer pour cette seule invocation (déjà vrai avant
  ce lot, cf. `resolveCurrentProject`), sans jamais réécrire la préférence persistée.
- `tea config show` (déjà existant) affiche cet état résolu comme le reste de la configuration ; aucune nouvelle
  commande de lecture dédiée n'est ajoutée pour ce seul besoin.

Implémenté en Phases 38 à 41 (Lot 6.1).
