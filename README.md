# Courses à pied ouvertes

Liste des courses à pied à venir en France, extraite chaque jour de l'agenda public DATAtourisme.

Fichier : [`data/courses.json`](data/courses.json)

- **Source des données** : [DATAtourisme](https://www.datatourisme.fr), publié sur [data.gouv.fr](https://www.data.gouv.fr/datasets/5b598be088ee387c0c353714) sous Licence Ouverte. La date de mise à jour est dans le champ `updated`.
- **Transformation** : tri par mots-clés, retrait des doublons, lecture automatique des distances. Aucun contact (téléphone, e-mail) n'est repris.
- **Limites** : la liste n'est pas complète. Dates et distances sont indicatives : vérifiez toujours sur le site de la course.

```sh
node --test extract.test.mjs   # tests
node build.mjs                 # télécharge et met à jour la liste (Node 24)
```
