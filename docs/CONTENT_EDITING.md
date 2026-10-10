# Modifier les contenus — Out of Bounds

## Où modifier quoi ?

- `src/data/editorial/fr.json` et `en.json` : Hero, présentation, démarche,
  réalisations, messages de contact, navigation, libellés accessibles, SEO et
  textes légaux. Garder exactement trois axes de démarche.
- `src/data/contact.json` : e-mail confirmé et réseaux officiels HTTPS.
  Les valeurs vides n’affichent aucun faux lien ni bouton `mailto:`.
- `src/data/projects/fr/*.md` et `en/*.md` : fiches des projets.
- `src/data/project-media/` : captures anonymisées et autorisées.
- `.pages.yml` : interface de ces mêmes données dans Pages CMS. Il n’y a pas de
  seconde copie des textes dans le CMS ou de base de données applicative.

Tous les textes rédigés dans cette mission restent à valider humainement. Les
fiches initiales Madrasa et Parisian Elite sont **non publiées dans les deux
langues**. Les pages légales sont clairement indiquées comme préparatoires.

## Créer un projet

Dans Pages CMS, choisir **Projets — Français** ou **Projets — English**, puis
créer une entrée. En local, créer un fichier Markdown correspondant :

```yaml
---
projectId: identifiant-stable
lang: fr
slug: mon-projet
title: Titre validé
description: Une description courte et accessible.
context: Le contexte du projet.
need: Le besoin initial.
features:
  - Un domaine fonctionnel vérifié
technologies:
  - Une technologie vérifiée
challenges:
  - Un apprentissage à expliquer
published: false
featured: false
order: 100
gallery: []
---
```

Ajouter ensuite la présentation détaillée en Markdown, sans H1 supplémentaire.
Le titre principal est généré par le template. `seoTitle` et `seoDescription`
sont facultatifs : à défaut, le titre et la description courte sont utilisés.
Ne pas ajouter de HTML actif, de script, d’embed ou d’image dans le corps : les
médias doivent passer uniquement par `gallery` pour suivre la publication.

Le nom de fichier CMS est `{projectId}.md`. `projectId` doit rester stable et
identique entre traductions ; `slug` peut être différent. Identifiants et slugs
acceptent les lettres minuscules non accentuées, chiffres et tirets. Les doublons
dans une langue et les incohérences entre langue et dossier font échouer le build.

## Ajouter une traduction et publier une seule langue

1. Créer une entrée dans l’autre collection avec **le même `projectId`**.
2. Traduire réellement titre, description, corps, fonctionnalités, défis, SEO et
   textes alternatifs. La langue est préremplie par sa collection CMS.
3. Laisser `published: false` tant que la traduction n’est pas approuvée.
4. Activer **Publier cette langue** uniquement sur l’entrée validée.

Chaque langue est indépendante. Une traduction absente ou en brouillon ne bloque
jamais la publication de l’autre. `featured` ne contourne pas `published` : un
brouillon mis en avant reste absent de l’accueil de production.

Un contenu publié apparaît dans sa liste et possède sa route/sitemap. Les liens
de langue ne visent une autre fiche que si elle est publiée ; sinon ils reviennent
à la liste de la langue cible. Les brouillons ne génèrent ni page, ni carte, ni
hreflang en production. Le build n’expose pas de catalogue JSON des contenus.

`npm run dev` permet un aperçu **local uniquement**, avec badge et bannière de
brouillon. `npm run build` puis `npm run preview` vérifient le résultat public :
il est normal que les quatre fiches initiales n’y existent pas. Un enregistrement
CMS ne mettra le site à jour qu’après un futur rebuild ; aucun déploiement
automatique n’est configuré par cette mission.

## Ajouter une galerie sans toucher au template

Déposer une image PNG/JPEG/WebP dans `src/data/project-media/`, ou l’envoyer via
le champ CMS. Nom en minuscules, sans espace ni sous-dossier. Exemple :

```yaml
gallery:
  - src: /media/madrasa-vue-generale.webp
    alt: Description précise de la capture anonymisée
  - src: /media/madrasa-presences.webp
    alt: Description de l’écran et de son intérêt
    caption: Légende facultative
```

Le `src` commence par `/media/`, mais le fichier source n’est **pas** dans
`public/media/`. La route de média copie seulement les fichiers référencés par
une fiche publiée (ou par un brouillon en DEV). Une image manquante référencée
fait échouer le build plutôt que produire un lien cassé. Les images non
référencées ne sortent pas dans `dist/`. Les captures sont affichées uniquement
dans la galerie interactive de la fiche projet : elles ne servent ni de carte ni
de masthead.

**Règles de confidentialité :** ne jamais déposer de secret, de capture réelle
d’élève/famille, ni de client/chauffeur/réservation/paiement/déplacement. Utiliser
des données fictives clairement identifiées et vérifier les métadonnées des
images. Git conserve l’historique : supprimer un fichier plus tard ne garantit
pas l’effacement de données sensibles. Une image partagée avec une fiche publiée
est publique, même si un brouillon la référence aussi. Les droits d’utilisation
doivent être validés avant l’envoi.

Sans images, la carte affiche une composition typographique et la galerie un
message explicite : rien ne prétend représenter une capture réelle.

## Logo

- **Utilisé : `src/assets/images/logo.png`** — PNG RGBA transparent, 1884×835,
  variante graphite texturée. Présent dans Header/Footer, métadonnées et favicon.
- **Conservé sans usage : `src/assets/images/outofbounds.png`** — PNG RGBA
  transparent, 1886×834, variante argentée brillante. Non importé par le site et
  absent du build final.

Les originaux n’ont pas été retouchés ni recadrés. Le redimensionnement visuel est
uniquement CSS. Si une nouvelle version définitive est fournie, la déposer sous
un nouveau nom dans `src/assets/images/`, puis faire valider le changement des
imports dans `Logo.astro`, `Favicons.astro` et `common/Metadata.astro`, ainsi que
la référence de configuration. Ne pas remplacer silencieusement les originaux.

## Connecter Pages CMS plus tard — administrateur uniquement

Documentation de référence consultée :

- <https://pagescms.org/docs/configuration/content/>
- <https://pagescms.org/docs/configuration/content/fields/>
- <https://pagescms.org/docs/configuration/content/filename/>
- <https://pagescms.org/docs/configuration/media/>
- <https://pagescms.org/docs/configuration/fields/boolean/>
- <https://pagescms.org/docs/configuration/fields/object/>
- <https://pagescms.org/docs/configuration/fields/image/>

Après décision de l’association :

1. Vérifier quel dépôt privé et quelle branche doivent recevoir les modifications
   éditoriales. Les travaux de cette mission sont seulement locaux.
2. Autoriser explicitement la mise à disposition des commits sur GitHub ; aucune
   opération de ce type n’a été effectuée ici.
3. Un administrateur se connecte au service Pages CMS choisi et autorise son
   intégration GitHub uniquement pour le dépôt nécessaire, selon la documentation
   et les permissions réellement proposées au moment de la connexion.
4. Ouvrir le dépôt et la branche contenant `.pages.yml` ; vérifier les cinq entrées
   d’édition, les champs, accents, galeries et permissions des membres.
5. Créer une fiche d’essai privée, vérifier que **Publier cette langue** vaut
   `false`, éditer une seule langue et contrôler le commit produit.
6. Faire valider le processus de revue et de rebuild avant tout hébergement.

La configuration YAML et sa cohérence avec Astro sont testées localement, **pas
l’interface hébergée, l’authentification GitHub ou les permissions multi-membres**.
Aucune GitHub App, aucun compte, workflow, serveur CMS ou hébergement n’est activé.

## Validations humaines encore nécessaires

- Texte de l’accueil, traductions, descriptions et apprentissages des projets.
- Exactitude des fonctions et technologies, issues seulement de l’audit statique
  antérieur fourni dans le cahier des charges. Aucun statut de production n’est
  confirmé ; ne pas supprimer cette nuance sans preuve.
- Validation finale du logo graphite et éventuelle déclinaison favicon.
- Captures autorisées/anonymisées et droits associés.
- E-mail officiel et comptes sociaux.
- Dénomination juridique, siège, responsable de publication, identifiants
  applicables, coordonnées, informations de l’hébergeur, journaux techniques,
  durées de conservation et modalités d’exercice des droits.
- Domaine public, hébergement, règles d’indexation et autorisations de publication
  indépendantes FR/EN.
- Permissions Pages CMS et processus de revue éditoriale.
