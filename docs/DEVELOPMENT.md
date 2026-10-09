# Out of Bounds — développement V1

## État et lancement

Site vitrine **statique**, basé sur AstroWind, Astro 7.3.1 et Tailwind CSS 4.
Aucun backend, compte public, formulaire, analytics ou déploiement n’a été ajouté.
Les dépendances et le lockfile restent ceux du socle initial.

```sh
cd /home/kasingh/Documents/Out-Of-Bounds
nvm use
export ASTRO_TELEMETRY_DISABLED=1
npm run dev
```

URL locale vérifiée : **http://localhost:4321/fr/** (anglais : `/en/`).
Si le port est occupé, lire l’URL affichée par Astro. Ne pas exposer le serveur
de développement sur Internet : il affiche volontairement les brouillons.
Utiliser `--host 127.0.0.1` pour un accès limité à la machine.

## Architecture

| Emplacement                                                                      | Rôle                                                          |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `src/config.yaml`                                                                | Identité technique, URL publique future, robots, thème        |
| `src/content.config.ts`                                                          | Schéma des projets et identifiants préfixés par langue        |
| `src/data/editorial/{fr,en}.json`                                                | Textes d’accueil, navigation, SEO, documents légaux           |
| `src/data/contact.json`                                                          | E-mail et réseaux confirmés, actuellement vides               |
| `src/data/projects/{fr,en}/*.md`                                                 | Une fiche indépendante par langue                             |
| `src/data/site.ts`                                                               | Validation des textes et chemins localisés                    |
| `src/data/projects.ts`                                                           | Filtrage publication, ordre, traductions publiées             |
| `src/data/project-media/`                                                        | Médias non copiés automatiquement dans le build               |
| `src/pages/[lang]/`                                                              | Routes statiques localisées, sans duplication des templates   |
| `src/pages/media/[file].ts`                                                      | Génération statique des seuls médias référencés               |
| `src/components/{HomePage,ProjectList,ProjectPage,ProjectCards,LegalPage}.astro` | Compositions éditoriales partagées                            |
| `src/layouts/{Layout,PageLayout}.astro`                                          | Document HTML localisé, navigation, métadonnées               |
| `src/assets/styles/out-of-bounds.css`                                            | Composition graphite, responsive, focus et mouvement réduit   |
| `.pages.yml`                                                                     | Interface éditoriale Pages CMS, sans service distant connecté |

Header, Footer, Hero, Features, Button, ToggleMenu et les layouts proviennent du
socle AstroWind et sont réutilisés/adaptés. Les nouveaux composants couvrent les
besoins métier qui n’avaient pas de template dédié : fiches, cartes, pages légales
et compositions localisées. Le Hero reçoit ses éventuels médias par slot explicite
plutôt que par le glob historique qui embarquait tous les assets.

`CustomStyles.astro` conserve intégralement les modifications graphite antérieures.
Inter est auto-hébergée par l’API Fonts existante d’Astro. Le thème est une
alternance claire/sombre choisie, pas un mode utilisateur : aucun stockage de
préférence. Les transitions restent discrètes sur les boutons et sont désactivées
avec `prefers-reduced-motion`. Les contenus ne dépendent pas d’un observateur JS.

### Routes

| Français                      | Anglais                        |
| ----------------------------- | ------------------------------ |
| `/fr/`                        | `/en/`                         |
| `/fr/projets/`                | `/en/projects/`                |
| `/fr/projets/madrasa/`        | `/en/projects/madrasa/`        |
| `/fr/projets/parisian-elite/` | `/en/projects/parisian-elite/` |
| `/fr/mentions-legales/`       | `/en/legal-notice/`            |
| `/fr/confidentialite/`        | `/en/privacy/`                 |

Les quatre fiches initiales sont en brouillon : leurs routes sont disponibles en
DEV, **absentes du build de production**. Il reste 10 pages HTML dans le build
initial : huit pages FR/EN, `/` et `/404.html`. La racine utilise une redirection
HTML statique vers `/fr/`, avec deux liens de secours accessibles sans script.
La 404 propose un retour dans les deux langues. Les URL utilisent un slash final.

Le sélecteur des pages éditoriales mène à leur équivalent. Sur une fiche, il
cherche le même `projectId` dans l’autre langue parmi les entrées **publiées**.
À défaut il mène à la liste des projets de cette langue, même en DEV. Les balises
`hreflang` des projets ne désignent jamais un brouillon ; un brouillon n’en émet pas.

## Tests reproductibles

```sh
export ASTRO_TELEMETRY_DISABLED=1
npm run check
npm run build
node tests/publication.mjs
git diff --check
```

`check` exécute Astro, ESLint et Prettier. Aucun `npm ci` n’est nécessaire pour
ces modifications puisque les dépendances n’ont pas changé ; une nouvelle copie
du dépôt utilise naturellement `npm ci` pour installer le lockfile existant.

`tests/publication.mjs` vérifie le YAML CMS, les chemins/champs/defaults et les
quatre brouillons initiaux. Il crée deux fiches et deux images synthétiques
temporaires, puis réalise les builds FR seul, EN seul, deux publiés et deux
brouillons (dont un sans champ `published`). Il vérifie routes, accueil, listes,
sitemap, hreflang, changement de langue, médias et absence de fuite JSON/JS.
Un `finally` supprime les fixtures et régénère le build initial. Il refuse
d’écraser une fixture déjà présente. Ne pas interrompre brutalement ce test.
Après interruption système, vérifier les fichiers `oob-publication-fixture.md`
et `oob-fixture-*.png` avant toute construction ou commit.

**Exécuter les tests de publication et de navigateur successivement, jamais en
parallèle** : les fixtures modifient temporairement le contenu visible en DEV.
Le test suppose les quatre fiches initiales non publiées ; adapter ce contrôle
explicitement lorsque l’association autorisera leur publication.

### Navigateur existant, sans installation supplémentaire

Dans deux terminaux :

```sh
ASTRO_TELEMETRY_DISABLED=1 npm run dev -- --host 127.0.0.1
geckodriver --host 127.0.0.1 --port 4444
```

Puis :

```sh
node tests/browser.mjs
node tests/browser.mjs --reduced-motion
node tests/browser.mjs --no-js
```

Le script utilise directement WebDriver avec `fetch` : pas de Selenium ni de
nouvelle dépendance. Il contrôle les pages, `html lang`, un seul H1, les images,
les ressources tierces, les débordements, le lien d’évitement, le menu au clic et
au clavier, Échap, la restitution/confinement du focus et le changement de langue.
Les captures et résultats JSON sont écrits dans `/tmp/opencode/`, jamais dans Git.

Mesures constatées : **1440×914**, **768×938**, **500×758** pixels CSS.
La fenêtre demandée à 390 px reste à 500 px dans Firefox : **390 px non testé**.
Chrome configuré par Playwright est absent ; aucun navigateur n’a été installé.
Lighthouse n’est pas disponible : aucun score de performance n’est revendiqué.
Les contrôles ne constituent pas une certification WCAG 2.2 AA ni un audit avec
lecteur d’écran. Les préférences de mouvement réduit sont testées séparément.

Pour vérifier aussi le build statique dans le navigateur, lancer dans un autre
terminal `npm run preview -- --host 127.0.0.1 --port 4325`, puis exécuter
`node tests/browser.mjs --production`. Ce mode contrôle l’absence des brouillons,
les pages publiques et les réponses 404 des anciennes routes. Les contrastes des
principaux textes et liens sont mesurés sur les styles calculés (seuil 4,5:1) ;
ce contrôle échantillonné ne couvre pas tous les critères d’accessibilité.

Le test de publication comporte également un scénario négatif : une image
référencée par une fiche publiée est retirée temporairement, et le build doit
échouer avec `ENOENT`. En DEV uniquement, cette situation renvoie une 404 média.

## Nettoyage et limites

### Résultats de validation de cette mission

- `npm run check` : PASS (Astro, ESLint, Prettier ; aucune erreur Astro).
- `npm run build` : PASS, 10 pages avec les quatre fiches initiales en brouillon.
- `node tests/publication.mjs` : PASS, quatre scénarios de publication, test de
  média manquant, cohérence CMS, liens/ancres internes et restauration finale.
- Navigateur DEV : PASS sur 12 pages × 3 dimensions, puis à nouveau en mouvement
  réduit et sans JavaScript (36 visites pour chacun des trois modes).
- Navigateur build statique : PASS sur 8 pages × 3 dimensions (24 visites), menu,
  langues, redirection racine et 404 de brouillons/routes supprimées.
- Inspection visuelle : captures complètes de l’accueil, fiche Madrasa et menu
  mobile ; alternance graphite/claire, galeries absentes explicites, cartes et
  focus visibles. Fichiers `oob-*.png` et `oob-browser*.json` dans `/tmp/opencode/`.
- `.env`, `.env.local`, `.env.production`, `.env.development.local` : ignorés par
  Git, sans lecture de leur contenu.
- Dépendances, lockfile et licence : inchangés. Les deux images sont identiques
  à leur commit de conservation ; la variante argentée est absente de `dist/`.
- Revue indépendante : contrôles de conformité et sécurité réalisés ; revue de
  code réalisée et retour sur les médias pris en compte. Les deux autres agents
  de revue (QA/contexte) n’ont pas pu démarrer, modèles indisponibles. La revue
  automatique à cinq agents n’est donc **pas déclarée entièrement validée**.
- NON TESTÉ : Pages CMS hébergé, GitHub App, multi-membres, lecteur d’écran,
  viewport réel 390 px, Lighthouse et hébergement distant.

Les premiers essais ont permis de corriger une collision de slugs entre langues,
un sélecteur de typographie du Hero, une interaction de défilement/menu et
l’émission d’un logo inutilisé. Un lancement simultané des tests de fixtures et
de navigateur a été abandonné après interférence ; les résultats retenus sont
ceux des exécutions successives, après restauration des données.

Suppressions ciblées (absence d’import direct vérifiée, puis `check`, build et
test de tous les liens internes) :

- Routes autonomes : `about.astro`, `contact.astro`, `pricing.astro`,
  `services.astro`, `privacy.md`, `terms.md`, `rss.xml.ts`.
- `homes/` : `mobile-app.astro`, `personal.astro`, `saas.astro`, `startup.astro`.
- `landing/` : `click-through.astro`, `lead-generation.astro`, `pre-launch.astro`,
  `product.astro`, `sales.astro`, `subscription.astro`.
- `[...blog]/` : `index.astro`, `[...page].astro`, `[category]/[...page].astro`,
  `[tag]/[...page].astro`.
- Sept articles `src/data/post/` : `astrowind-template-in-depth.mdx`,
  `build-websites-with-ai.md`, `get-started-website-with-astro-tailwind-css.md`,
  `how-to-customize-astrowind-to-your-brand.md`, `landing.md`,
  `markdown-elements-demo-post.mdx`, `useful-resources-to-create-websites.md`.
- Images de démo : `hero-image.png`, `default.png`, `app-store.png`,
  `google-play.png` ; anciens `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`.
- L’accueil et la 404 sont remplacés, pas supprimés sans équivalent.

Les composants optionnels non utilisés et leurs dépendances restent dans le
socle, sans routes publiques ni instanciation. La collection `post` charge zéro
entrée mais conserve son type pour ces composants. Aucun refactoring global ni
suppression de dépendance n’a été effectué. `LICENSE.md` est conservé.

## Avant toute future mise en ligne

Le domaine `https://example.invalid` est **réservé et volontairement inutilisable**,
pas un domaine proposé ni un hébergement activé. Il permet de vérifier localement
canoniques et sitemap. `robots.txt` interdit l’indexation et les métadonnées sont
en `noindex`. Cela ne remplace pas un contrôle d’accès et n’autorise pas à publier
des informations sensibles.

Après validation humaine, renseigner `site.site` dans `src/config.yaml`, réviser
`metadata.robots.index`, `public/robots.txt` et les pages légales (qui restent
explicitement non indexables dans `LegalPage.astro` tant qu’elles sont
préparatoires), puis reconstruire et vérifier toutes les URL. Les informations
juridiques et les textes doivent être validés avant cette étape.

Alertes npm héritées à traiter avant production dans une mission dédiée :
`http-cache-semantics` (élevée), `@tailwindcss/typography` (modérée),
`postcss-selector-parser` (modérée). Aucun correctif forcé ni upgrade n’est effectué
ici. L’absence de backend ne suffit pas à déclarer ces alertes sans impact.

Le logo PNG est conservé à l’identique, y compris son poids. Une version vectorielle
ou une déclinaison compacte pour favicon peut être fournie ultérieurement par
l’association ; aucune nouvelle variante n’est générée automatiquement.
