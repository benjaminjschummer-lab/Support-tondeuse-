# GaragePro — gestion de garage mécanique

Application web complète pour un atelier de 3 mécaniciens, au design épuré inspiré d’Apple (clair / sombre, mobile et tablette).
Aucune installation : ouvrez `index.html` dans un navigateur. Les données sont enregistrées dans le navigateur (localStorage) ; un jeu de données de démonstration est chargé au premier lancement.

## Modules

| Module | Ce qu’il fait |
|---|---|
| **Tableau de bord** | RDV du jour, OR ouverts, CA du mois, encours clients, équipe en direct, alertes (stock, CT, impayés, SAV, congés, matériel, prêts). |
| **Planning** | Vue semaine ou jour par mécanicien, création d’un RDV en cliquant sur un créneau, congés grisés, charge planifiée vs heures prévues, OR non planifiés. |
| **Ordres de réparation** | Liste ou tableau (kanban), tâches au temps barème, pièces sorties du stock, temps passé réel, diagnostic, impression de l’OR, devis et facturation en un clic. |
| **Pointeuse** | Arrivée / pause / départ, chrono par tâche d’OR ou temps indirect, « tâche terminée », code PIN optionnel, chronologie de la journée. |
| **Feuilles de temps** | Par semaine et par mécanicien : présence, prévu, écart (heures sup.), productif, vendu, **occupation** et **efficience** (temps vendu / temps passé), saisie manuelle, export CSV. |
| **Personnel** | Fiches employés, compétences, coût horaire, emploi du temps hebdomadaire, couverture atelier, congés et absences (demande → validation), soldes de CP. |
| **Clients & véhicules** | Fiches, historique d’interventions, carnet d’entretien, documents, solde dû, échéances CT et entretien. |
| **Contrôle technique** | Échéances (dépassés / 30 j / 90 j), relances (e-mail, SMS, téléphone) avec historique, pré-contrôle sur la grille officielle (défaillances mineures / majeures / critiques), OR des réparations généré automatiquement, enregistrement du CT officiel. |
| **Véhicules de prêt** | Disponibilité, prêt avec km / carburant / permis vérifié, retour et dommages, historique. |
| **Support & SAV** | Demandes clients (réclamation, garantie, retour atelier…), priorités, responsable, fil de discussion, notes internes, modèles de réponse, OR de reprise. |
| **Facturation** | Devis → OR → facture, avoirs, lignes MO / pièces / divers, remises, TVA multi-taux, encaissements (CB, espèces, chèque, virement), retards, impression PDF avec mentions légales, export CSV. |
| **Stock & achats** | Articles, seuils d’alerte, marge, mouvements, inventaire, réassort automatique en commandes fournisseurs, réception, fournisseurs, matériel d’atelier (vérifications périodiques). |
| **Rapports** | CA sur 12 mois (MO / pièces), marge pièces, efficience par mécanicien, prestations les plus vendues, meilleurs clients, valeur du stock. |
| **Paramètres** | Coordonnées légales, taux horaire, TVA, délais, numérotation, catalogue de prestations, thème, sauvegarde / import JSON, réinitialisation. |

Recherche globale : **⌘K / Ctrl+K** (clients, immatriculations, OR, factures, pièces, SAV).

## Structure

```
index.html
css/app.css
js/core.js        utilitaires, stockage, règles métier, données de démo
js/ui.js          icônes, formulaires, fenêtres, impression
js/app.js         routeur et navigation
js/views/*.js     un fichier par module
```
