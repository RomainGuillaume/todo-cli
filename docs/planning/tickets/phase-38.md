# Phase 38 — Préférences CLI : schéma de config, `tea config use`, `tea config show` enrichi

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-38.md`

**Objectif :** poser la couche de préférences CLI décrite par l'addendum Lot 6.1 de l'ADR-0002
(`currentProjectSlug`, `currentOrganizationSlug`, `defaultOutputFormat`), persistée dans le fichier de config
**utilisateur** (`~/.config/tea/config.json`), modifiable via une nouvelle commande `tea config use`. Ce ticket
pose le schéma et la commande de persistance ; **la consommation** de ces préférences par les commandes `ticket`
(Phase 39) et par le format de sortie des listings (Phase 40) est hors périmètre ici.
**Dépend de :** aucune.

## Contexte à lire
- `docs/planning/adr/ADR-0002-configuration-en-couches.md` (section « Addendum (Lot 6.1) ») : contrat exact à
  implémenter.
- `src/infrastructure/adapters/config/type.ts` : type `Config` (à étendre).
- `src/infrastructure/adapters/config/schema.ts` : `configSchema` (Zod, à étendre).
- `src/infrastructure/adapters/config/config.service.ts` : `ConfigService.save()` persiste dans le fichier
  **utilisateur** (`getConfigPath()`), distinct de `saveProject()` (fichier projet) — les préférences vont dans le
  fichier utilisateur.
- `src/interfaces/cli/commands/config/config.command.ts` : commande `config` actuelle (`show`, `init`),
  **entièrement** enveloppée par `withoutDatabase()` dans `src/interfaces/cli/index.ts` — ce qui empêche
  aujourd'hui toute sous-commande de `config` d'accéder à la base de données.
- `src/interfaces/cli/utils/database-aware.ts`, `src/interfaces/cli/hooks/db-ready.hook.ts` : le hook remonte la
  chaîne des parents et s'arrête dès qu'il trouve `requiresDatabase === false` — si `config` (le parent) est
  marqué `false`, **toutes** ses sous-commandes sont privées de base de données, même si on ne le précise pas sur
  elles.
- `src/interfaces/cli/commands/organization/organization.command.ts`,
  `src/infrastructure/databases/sqlite/repositories/project.repository.ts` : pour valider qu'un slug
  d'organisation/projet existe (nécessaire pour `config use`).

## Contraintes
- `Config`/`configSchema` gagnent trois champs optionnels (absence = aucune préférence) :
  - `currentProjectSlug?: string`
  - `currentOrganizationSlug?: string`
  - `defaultOutputFormat?: "table" | "json" | "md"` (union locale au schéma de config, ne pas importer
    `OutputFormat` depuis `src/interfaces/cli/...` dans `src/infrastructure/adapters/config/...` : l'infrastructure
    ne dépend pas de l'interface CLI).
- **`config` ne doit plus être entièrement enveloppé par `withoutDatabase()`** : seules les sous-commandes qui
  n'en ont pas besoin (`show`, `init`) sont marquées `withoutDatabase()` individuellement ; `config use` (nouvelle
  sous-commande) a besoin de la base pour valider les slugs d'organisation/projet, donc **ni elle ni le groupe
  `config` lui-même** ne doivent être marqués `false`.
- `tea config use` : options `--project <slug>`, `--organization <slug>`, `--format <table|json|md>` (au moins
  une requise, erreur explicite sinon). Chaque slug fourni est validé contre les dépôts existants (erreur claire
  si introuvable, comme les autres commandes du CLI).
- Convention explicite pour « vider » une préférence (absence de syntaxe de clear aujourd'hui) : la valeur
  spéciale `none` pour `--project`/`--organization` efface la préférence correspondante (persist `undefined`).
- Règle de cohérence (ADR-0002 addendum) : sélectionner une organisation (`--organization`) qui ne contient pas le
  projet actuellement sélectionné retire ce dernier de la config (`currentProjectSlug` effacé). Sélectionner un
  projet (`--project`) aligne automatiquement `currentOrganizationSlug` sur l'organisation de ce projet (état
  cohérent, pas de combinaison projet/organisation incompatible persistée).
- Persistance via `configService.save({...})` (merge partiel existant, ne pas écraser les autres clés de config).
- `tea config show` affiche déjà tout l'état résolu en JSON (`ConfigService.load()`) : aucune modification requise
  pour que les nouvelles clés y apparaissent, une fois le schéma étendu — à vérifier, pas à recoder.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Étendre `Config`/`configSchema` avec les 3 préférences | `type.ts`, `schema.ts` (+ tests existants de ces fichiers) | Tests unitaires |
| 2 | Dé-globaliser `withoutDatabase` sur `config` : le marquer uniquement sur `show`/`init` | `config.command.ts`, `index.ts` | Test manuel |
| 3 | Commande `tea config use --project/--organization/--format`, validation des slugs, règle de cohérence org/projet | `config.command.ts` | Tests unitaires + manuel |
| 4 | Vérifier que `tea config show` affiche les préférences une fois posées | — | Test manuel |

## Critères d'acceptation
- [ ] `tea config use --project <slug>` persiste `currentProjectSlug` dans `~/.config/tea/config.json` et aligne
  `currentOrganizationSlug` sur l'organisation de ce projet.
- [ ] `tea config use --organization <slug>` persiste `currentOrganizationSlug` ; si le projet actuellement
  sélectionné n'appartient pas à cette organisation, `currentProjectSlug` est effacé.
- [ ] `tea config use --format <table|json|md>` persiste `defaultOutputFormat`.
- [ ] `tea config use --project none` (et `--organization none`) efface la préférence correspondante.
- [ ] Un slug inconnu produit une erreur claire, code de sortie non nul, rien n'est persisté.
- [ ] `tea config show` affiche les préférences actives.
- [ ] `tea config use` fonctionne (a accès à la base de données) sans que `tea config show`/`tea config init`
  n'en aient besoin.

## Vérification
    npm test
    npm run build
    node dist/index.js config use --project <slug>
    node dist/index.js config show
    node dist/index.js config use --organization none

## Hors périmètre
- Faire consommer ces préférences par `ticket ls`/les commandes `ticket` : Phase 39.
- Faire consommer `defaultOutputFormat` par les commandes de listing : Phase 40.
- Toute nouvelle commande de lecture dédiée (`tea config show` existant suffit, ADR-0002 addendum).

## Risques
Le changement de `withoutDatabase` sur `config` est le point le plus sensible : vérifier explicitement que `tea
config show`/`tea config init` fonctionnent toujours **sans** base de données initialisée (ne doivent pas se
mettre à exiger `tea init` au préalable), seule `config use` doit désormais en avoir besoin.

## Questions / blocage
Aucun.
