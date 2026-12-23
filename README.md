# Tournée

Appli web pour préparer une tournée de visites à domicile : choix du cabinet, ordre des adresses par glisser-déposer, suivi pendant la tournée, résumé du soir, historique des passages.

**Ce dépôt ne contient que le code.** Les données saisies restent uniquement sur l'appareil. Ne jamais déposer ici une sauvegarde (`tournee-sauvegarde-….json`), une liste ou une capture d'écran avec de vraies données.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html`, `style.css` | page et apparence |
| `coeur.js` | règles : dates, ordre, résumé, sauvegarde chiffrée |
| `app.js` | écrans et boutons |
| `exemple.js` | données inventées pour essayer |
| `sw.js` | fonctionnement sans réseau |

## Publier une nouvelle version

Changer le numéro de version dans `app.js` **et** dans `sw.js` (le même), puis envoyer. L'appli propose « Recharger » à la prochaine ouverture avec du réseau.
