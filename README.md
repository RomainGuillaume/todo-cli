# Teapot

CLI de gestion de tickets (`tea`) en **Node.js + TypeScript**, avec stockage **SQLite** et vocation à générer des documents **Markdown**.

## Installation

```bash
npm install
```

## Utilisation

### Développement (lancement simple, sans rechargement automatique)

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Lancement

```bash
npm start
# ou directement
node dist/index.js
```

## Commandes disponibles

Chaque commande accepte `--help`. Les modèles `org`, `project`, `user`, `status` et `type` partagent les mêmes
sous-commandes (`add`, `ls`, `cat`, `rm`, `export`, `apply`) ; `type`, `org`, `project`, `user` et `status` sans
sous-commande affichent leur aide.

| Commande | Description |
|----------|-------------|
| `tea version` | Affiche la version du CLI |
| `tea init` | Initialise la configuration et les entités de base (organisation, utilisateur, projet) |
| `tea config show` | Affiche la configuration résolue (préférences actives comprises) |
| `tea config use --project <slug> \| --organization <slug> \| --format <format>` | Mémorise les préférences du CLI : projet courant, organisation courante, format de sortie par défaut (`none` efface la préférence) |
| `tea user use <idOrName>` | Définit l'utilisateur actif, enregistré comme auteur des modifications |
| `tea type` | Affiche l'aide des commandes sur les types de tickets |
| `tea type add` | Crée interactivement un type de ticket avec ses champs |
| `tea type ls` / `cat <slug>` / `update <slug>` / `rm <slug>` | Liste, affiche, modifie (nom, couleur) ou supprime un type |
| `tea type field add\|update\|rm <slug> ...` | Ajoute, modifie ou retire un champ d'un type existant ; le changement est répercuté sur les tickets du type |
| `tea add [input]` | Crée un ticket (interactif sans `input`) ; avec une préférence de projet, annonce le projet utilisé |
| `tea ls` | Liste les tickets, filtrés par projet courant ou, à défaut, par organisation courante ; `--types`, `--project`, `--filter`, `--columns`, `--json`, `--md`, `--output` |
| `tea cat <id>` | Affiche le détail d'un ticket |
| `tea update <id> [input]` | Modifie un ticket |
| `tea field add\|set <ticketId> <fieldName> <value>` | Renseigne un champ d'un ticket existant (valeur convertie selon le type du champ) |
| `tea field rm <ticketId> <fieldName>` | Retire la valeur d'un champ ; un champ obligatoire retiré rend le ticket `broken` |
| `tea relation add\|rm <ticketId> <relationName> <relatedTicketId>` | Ajoute ou retire une relation entre deux tickets existants |
| `tea export <id>` / `tea apply <file>` | Exporte un ticket en JSON ou Markdown, ou lui applique un fichier (ne crée jamais) |

### Préférences du CLI

`tea config use` enregistre le projet courant, l'organisation courante et le format de sortie par défaut.
`tea ls` filtre alors par le projet courant, sinon par l'organisation courante, et ne filtre plus si aucun des deux
n'est défini. `--project <slug>` sur une commande l'emporte sans modifier la préférence enregistrée.

### Tickets cassés

Ajouter à un type un champ obligatoire sans valeur par défaut, ou retirer d'un ticket la valeur d'un champ
obligatoire, ne bloque pas l'opération : le ticket est marqué `broken`. On les liste avec
`tea ls --filter "broken=true"` ; le marquage se lève dès que le champ est renseigné.

### Audit et retour des modifications

Les créations et modifications enregistrent l'utilisateur actif (`tea user use`) ; `tea cat` affiche le créateur et
le dernier modificateur, et `tea export --json` les exporte. Après un `add`, un `update` ou un `apply` réussi, le
CLI affiche le détail de l'élément, le nombre de champs réellement changés (`change=N`) puis une bannière
(`add done.` / `update done.`).

## Stack technique

| Couche | Technologie |
|--------|-------------|
| Runtime | Node.js >= 20 |
| Langage | TypeScript 5 |
| CLI | commander.js + @inquirer/prompts |
| Base de données | SQLite (better-sqlite3) + knex.js |
| Validation | zod |
| Logging | pino |
| Build | tsc (TypeScript) |
| Dev | tsx |
| Tests | Vitest |

## Structure du projet

```
src/
├── core/                         → Cœur métier (entités, ports, erreurs)
├── application/                  → Cas d'usage (use cases)
├── infrastructure/               → Adaptateurs techniques
│   ├── databases/sqlite|postgres/→ Clients, migrations, repositories, adaptateurs
│   └── adapters/logger|config/   → Logger (pino) et configuration agrégée et typée (zod)
├── interfaces/cli/               → Commandes CLI (commander + inquirer)
└── utils/                        → Utilitaires (sanitizer, mapper, typing)
```

## Migration depuis Deno

Ce projet a été migré de Deno vers Node.js :

- `@cliffy/command` → `commander`
- `@cliffy/prompt` → `@inquirer/prompts`
- `@cliffy/ansi` → `chalk`
- `@db/sqlite` + `better-sqlite3` → `knex.js` + `better-sqlite3`
- `joi` → `zod`
- `log` (Deno std) → `pino`
- `dotenv` (Deno std) → `dotenv` (npm)
- `path` (Deno std) → `node:path`

## Tests

```bash
npm test
```

## Dossiers à ignorer

Le dossier `exemples/` contient une base de données SQLite de référence et une ébauche de rendu Markdown (`TestExemple.md`), à titre d'inspiration uniquement.
