# ADR-0008 — Champs obligatoires ajoutés a posteriori et tickets « cassés »

- **Statut :** accepté
- **Date :** 2026-12-30
- **Phase :** 47, 48 (Lot 6.1)

## Contexte

Aujourd'hui, `AddFieldToTicketTypeUseCase` refuse d'ajouter un champ marqué `required` à un type existant si
aucune valeur par défaut n'est fournie (`MissingDefaultValueException`), pour garantir qu'aucun ticket existant ne
se retrouve sans valeur pour un champ obligatoire. Le Lot 6.1 demande de lever ce garde-fou : un champ obligatoire
doit pouvoir être ajouté même sans défaut, par exemple pour faire évoluer un workflow déjà utilisé par des tickets
déjà terminés, quitte à marquer les tickets impactés comme « cassés » plutôt que de bloquer l'opération.

## Décision

1. Supprimer le blocage actuel : un champ `required` sans valeur par défaut peut être ajouté à un type existant.
2. Chaque ticket du type concerné, dépourvu de valeur pour ce nouveau champ obligatoire après l'ajout, est marqué
   par un indicateur calculé `broken: boolean` sur l'entité `Ticket` (persisté) — **indépendant** de `statusId` :
   un ticket cassé peut être dans n'importe quel statut, y compris `done`, l'équipe reste seule responsable du
   workflow.
3. `broken` est recalculé — pas seulement posé une fois — à chaque `update`/`apply` d'un ticket : si tous les
   champs `required` déclarés par son type ont une valeur après la mise à jour, `broken` repasse à `false`
   automatiquement. Aucune commande dédiée de « réparation » n'est nécessaire : renseigner les champs manquants
   (Phase 48) suffit.
4. `broken` est une colonne affichée dans `ticket ls`/`cat` comme n'importe quelle autre, filtrable par le
   mécanisme `--filter` déjà existant (ex. `tea ls --filter "broken=true"`), sans nouvelle option dédiée.
5. Retirer un champ d'un type reste inchangé : jamais bloquant, ne peut jamais rendre un ticket cassé.

## Alternatives écartées

- Garder le blocage actuel et ignorer la demande : écarté, le besoin est explicite et légitime (faire évoluer un
  workflow réel après coup, y compris sur des tickets déjà clos).
- Modéliser « cassé » comme un nouveau statut de workflow (ajouté aux templates de statuts, ADR-0004) : écarté,
  un ticket cassé peut être dans n'importe quel statut ; mélanger les deux notions romprait le sens de `status`.
- Remplir automatiquement une valeur arbitraire (`null`/chaîne vide) pour satisfaire la contrainte « obligatoire »
  sans rien marquer : écarté, ce serait une fausse donnée — précisément ce que le garde-fou actuel cherche à
  éviter ; autant assumer franchement l'état « cassé » et le rendre visible.

## Conséquences

- Phase 47 implémente ce document : retrait du blocage, champ `broken`, migration, recalcul.
- Phase 48 (gestion des fields/relations d'un ticket existant) s'appuie sur ce recalcul pour « réparer » un
  ticket cassé champ par champ, sans commande dédiée.
