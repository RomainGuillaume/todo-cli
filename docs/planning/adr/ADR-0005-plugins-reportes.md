# ADR-0005 — Système de plugins reporté

- **Statut :** accepté
- **Date :** 2026-12-29
- **Phase :** aucune (reporté)

## Contexte

`exemples/README.md` (Point 11) demande de « prévoir l'implémentation de plugins pour faire participer la
communauté si besoin », sans préciser les points d'extension, le modèle de sécurité/sandbox, ni le mode de
distribution.

## Décision

Ce point n'est pas découpé en tickets dans cette préparation. Il nécessite une étude dédiée (quels points
d'extension exposer dans l'architecture hexagonale actuelle — use cases, commandes CLI, adaptateurs de rendu ? quel
modèle de sécurité pour du code tiers exécuté localement ? quel mode de distribution/installation ?) qui n'a pas de
réponse évidente à ce stade et dépend du retour d'usage sur le socle fonctionnel (Lots 1 à 5).

## Alternatives écartées

- Concevoir une architecture de plugin dès maintenant par anticipation : écarté, risque de sur-ingénierie sur un
  besoin formulé comme conditionnel (« si besoin ») et sans contrainte précise.

## Conséquences

- Aucun ticket créé pour le Point 11 dans ce tour de planification.
- À reprendre dans un futur lot d'étude, une fois les Lots 1 à 5 livrés et un premier usage réel observé.
