# NOVA-AI
AI by D2F Compliant

# NOVA AI — Business Simulator

D2F Technology · The Enterprise AI Operating System

Simulateur FinOps et financier bilingue. Le tableau de bord, les 13 sections, le gestionnaire de scénarios et le rapport utilisent les résultats du même moteur de calcul.

## Installation et lancement

Node.js 20.19 ou ultérieur. Le verrou npm contient les versions utilisées. Aucune variable d’environnement ni clé API n’est requise.

```bash
npm ci
npm run dev
```

Ouvrir `http://localhost:3000/nova/admin/business-simulator`. L’accueil redirige vers cette route. Les liens de navigation utilisent des ancres et peuvent être ouverts directement.

```bash
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright démarre le build local sur le port 3100. Définir `NOVA_CHROMIUM` pour utiliser un Chromium déjà installé. Définir `NOVA_TEST_URL` pour vérifier un serveur déjà démarré.

## Architecture

| Emplacement | Rôle |
| --- | --- |
| `app/` | Next.js App Router, page du simulateur, thème et responsive Tailwind |
| `components/ui/`, `lib/` | Bouton shadcn/ui adapté et composition des classes |
| `features/nova/business-simulator/components/` | Écrans React, formulaires, graphiques Recharts et interface bilingue |
| `…/engine/` | Fonctions TypeScript pures pour tokens, routage, agents, infrastructure, finance, prévisions et quotas |
| `…/schemas/` | Validation Zod des paramètres et des scénarios importés |
| `…/scenarios/` | Hypothèses initiales, profils de croissance et 15 configurations prédéfinies |
| `…/stores/` | État Zustand, sauvegarde locale et chargement de copies indépendantes |
| `…/services/` | Sérialisation JSON et exports CSV et XLSX |
| `…/tests/` | Cas de référence, tests unitaires et parcours Chromium |

## Utilisation et persistance

L’application sauvegarde la simulation courante, la langue et le thème dans le navigateur. Dans Scénarios, enregistrer une copie nommée pour conserver une version et comparer plusieurs jeux d’hypothèses. Charger une version puis utiliser « Enregistrer la simulation » pour mettre à jour sa copie sauvegardée. Les préréglages sont réutilisables. L’import JSON version 1 crée une copie indépendante après validation. La taille maximale d’un fichier importé est de 5 Mo.

Le rapport imprimable contient l’identité D2F, la date, les hypothèses, les tarifs, les résultats, les risques et la projection. Le PDF s’obtient via la boîte de dialogue d’impression du navigateur. Le CSV contient la projection mensuelle en EUR. Le XLSX comporte cinq feuilles avec résultats, projection, offres, modèles et hypothèses. Le JSON préserve les paramètres de la simulation pour réimportation.

## Formules et conventions

- **Volume** = utilisateurs × messages quotidiens × jours actifs. Les appels additionnels et le taux de nouvelle tentative majorent le nombre d’appels de base.
- **Coût IA par appel** = (entrée hors cache × prix d’entrée + entrée en cache × prix cache + sortie × prix de sortie) ÷ 1 000 000. Si le modèle ne fournit pas de tarif cache, toute l’entrée utilise son tarif ordinaire. Les tokens facturés de raisonnement sont ajoutés à la sortie s’ils en sont exclus. Historique, documents et instructions système augmentent les tokens entrants.
- **Routage**. Les poids sont ajustés à 100 % au centième de point. Le coût est la somme des produits poids × coût par modèle. Le routeur exclut les modèles désactivés, sans prix ou interdits par l’offre et applique le filtre sélectionné. Des poids nuls sur tous les modèles admissibles donnent une répartition uniforme. Un appel sans modèle admissible est identifié à part. En mode tâche, les appels ordinaires utilisent le profil Simple Chat, et les missions utilisent leur type configuré. Le coût du modèle unique compare les mêmes volumes théoriques et les mêmes tokens.
- **Agents**. Une mission remplace une demande existante. Par défaut, 10 % des demandes Pro et Business sont agentiques. Cinq appels au total donnent quatre appels incrémentaux avant nouvelles tentatives. Les missions/jour explicites remplacent la part agentique et sont bornées par le volume de l’offre. Les outils, le Web, R/Python, le CPU, le stockage et la validation sont valorisés à partir des unités ou coûts saisis. Le nombre d’agents et les limites commerciales de l’offre décrivent le dimensionnement. Les appels par mission déterminent la charge agentique.
- **Infrastructure** = somme des quantités × coût unitaire mensuel. Les caractéristiques de capacité et d’environnement documentent le dimensionnement. Pour les coûts additionnels tels que GPU, répartiteur de charge et haute disponibilité, renseigner le coût unitaire ou créer une ligne dédiée.
- **Revenus HT** = somme des abonnés mensuels × prix mensuel et des abonnés annuels × prix annuel / 12. MRR = revenus récurrents normalisés. ARR = MRR × 12. La TVA est isolée. Les frais de paiement comprennent une commission sur les encaissements TTC et un coût fixe par paiement modélisé. La facturation annuelle est lissée en fréquence de paiement et en revenu.
- **Coûts fixes** = infrastructure + charges récurrentes. **Coûts variables** = IA + outils agentiques + frais de paiement. **Contribution** = revenus HT − coûts variables. **Résultat d’exploitation** = contribution − coûts fixes. Les marges technique et d’exploitation sont rapportées aux revenus HT. Le coût technique comprend l’IA, l’infrastructure et les outils agentiques.
- **ARPU et coût moyen** divisent respectivement les revenus et les coûts par le nombre total d’utilisateurs. **Seuil de rentabilité** = coûts fixes / contribution par utilisateur, arrondi à l’entier supérieur. Ce seuil extrapole le mix courant et les coûts unitaires effectifs.
- **ROI mensuel** = résultat mensuel / investissement initial. **Délai de retour** = investissement / résultat mensuel positif. **Autonomie** = trésorerie / perte mensuelle. **CAC** = (marketing + acquisition) / nouveaux payants. **LTV** = contribution moyenne par payant / churn mensuel. Les valeurs dont le dénominateur ou l’hypothèse sont indisponibles sont affichées comme non calculables.
- **Contrôle des coûts**. Le plafond de chaque offre est le nombre d’utilisateurs × (budget + crédits). La dépense admissible est ensuite ramenée proportionnellement au plafond global, si applicable. Le mode libre conserve la dépense théorique. Le mode contrôlé applique le facteur obtenu aux appels, aux tokens et aux outils des missions. Les demandes bloquées et les utilisateurs touchés sont des estimations à consommation uniforme par offre. Les seuils d’alerte 50 %, 75 %, 90 % et 100 % comparent la dépense théorique au budget disponible.
- **Projection**. M1 correspond aux données actuelles. À partir de M2, la simulation applique croissance, acquisition, conversion, churn, prix, tarifs IA, usage et charges. Les nouveaux utilisateurs vont d’abord à la première offre gratuite, puis à la première offre payante s’il n’y a aucune offre gratuite. Les conversions rejoignent la première offre payante. Le résultat cumulé déduit l’investissement initial. La trésorerie suit le résultat à partir du solde initial fourni, qui représente la trésorerie après apport ou investissement.
- **Devise et précision**. Les entrées monétaires restent en EUR. Le taux manuel convertit l’affichage uniquement. Les calculs conservent la précision décimale des nombres JavaScript. Les montants affichés sont arrondis au centime, et les petits coûts par appel sont affichés à six décimales.

## Tarifs et cas de référence

Les tarifs des dix modèles du catalogue IONOS intégré ont été relevés le 8 décembre 2026 sur la [page officielle IONOS France](https://cloud.ionos.fr/managed/ai-model-hub). Ils sont modifiables. Le prix de Mistral Nemo reste une hypothèse historique pour les anciens profils. Les huit lignes indicatives d’infrastructure totalisent 161,68 € par mois.

| Modèle | Entrée ou tarif unique EUR / 1 M | Sortie EUR / 1 M |
| --- | ---: | ---: |
| Qwen3.5-9B | 0,10 | 0,15 |
| gpt-oss-120b | 0,15 | 0,65 |
| Llama 3.3 70B Instruct | 0,65 | 0,65 |
| LightOnOCR 2 | 0,15 | 0,30 |
| Qwen3-Coder-Next (80B) | 0,15 | 0,80 |
| bge-m3 | 0,02 | — |
| Qwen3-VL Embedding-8B | 0,10 | — |
| Qwen3-VL Reranker-8B | 0,04 | — |
| Qwen3.5-397B-A17B | 0,60 | 3,60 |
| Mistral Small 24B Instruct | 0,10 | 0,30 |

L’écran **Usage IA** affiche le relevé IONOS, les volumes calculés par modèle et les tarifs enregistrés. Les volumes des modèles OCR, code, embeddings et reranking sont saisis en millions de tokens et décomptés en dehors des quotas de chat. Leurs coûts entrent dans le budget IA, les projections et le seuil de rentabilité. La prévision applique à ces volumes le paramètre d’évolution de l’utilisation et au prix unitaire le paramètre d’évolution des tarifs IA. La configuration existante du navigateur reçoit le catalogue à la première ouverture après la mise à jour. Pour un scénario historique, « Ajouter le catalogue IONOS » ajoute les modèles manquants et conserve les prix personnalisés.

La configuration de référence des tests utilise un budget d’infrastructure de 150 €, 1 000 payants à 19,90 €, 50 demandes par jour sur 30 jours et une distribution 70/25/5. Les tests vérifient 1 500 000 appels, 19 900 € de revenus HT, 1 083,75 € de coût IA, 1 233,75 € de coût technique et 18 666,25 € avant autres charges.

## Sécurité, limites et déploiement

Lancer `npm run build` puis `npm start` pour servir la version de production. Le module est autonome. Lors de l’intégration chez D2F Technology, monter la page dans le layout d’administration et appliquer les permissions du projet à la route. La version autonome n’a pas de système de comptes ni de synchronisation multi-utilisateur. Les données sont locales au navigateur. Préserver les scénarios importants avec l’export JSON.

Aucun appel aux modèles ou outils externes n’est exécuté. Les projections ne constituent ni devis, ni facturation. Les frais, les prix et les hypothèses de capacité doivent être validés avant usage budgétaire réel. Les projections utilisent une consommation moyenne, une tarification linéaire et un lissage mensuel. Les limites de contexte, latence, capacités, disponibilité et quotas de fonctionnalités renseignent le catalogue et le dimensionnement. Pour les activations commerciales, valider les flux de trésorerie à la date d’encaissement, les remises et les factures réelles.

Pour un contrôle réel en production, le serveur devrait réserver atomiquement un budget maximal selon un identifiant idempotent avant chaque appel fournisseur, dans une transaction couvrant le plafond par client et le plafond global. La réservation tient compte des requêtes concurrentes et impose une limite de tokens. Une fois l’usage confirmé, le serveur convertit la réservation en dépense facturée et libère le reliquat. Les appels échoués, tardifs ou interrompus sont rapprochés des relevés fournisseurs afin de réconcilier les réservations. La simulation côté navigateur n’impose aucun plafond de facturation.


### Publication sur d2fcompliant.org

La version statique s’exécute sur un hébergement HTML classique. Elle publie ses ressources sous `/nova/admin/business-simulator/` pour cohabiter avec le site D2F existant.

```bash
npm ci
npm run build:d2f
```

Le dossier `out-d2f/` est l’export utilisé par le Worker. Pour conserver la protection du simulateur, servir ce chemin via le Worker authentifié ou appliquer une authentification équivalente à tout le sous-arbre sur l’hébergement. Le navigateur traite le domaine de production et l’aperçu comme deux espaces de stockage distincts. L’export JSON permet de transférer un scénario.

### Cloudflare Workers

Le Worker `nova-ai` utilise l’export statique. Dans Workers Builds, utiliser la racine du dépôt et la commande de déploiement `npx wrangler deploy`. La commande de build distincte peut rester vide. `wrangler.jsonc` exécute automatiquement `npm run build:cloudflare` et sert les fichiers de `.cloudflare-static/`.

```bash
npm ci
npx wrangler deploy --dry-run
```

Configurer dans Cloudflare Zero Trust une application Access couvrant `/nova/admin/business-simulator` et ses fichiers, avec une politique limitée aux personnes autorisées. Renseigner `CF_ACCESS_TEAM_URL` et `CF_ACCESS_AUD` dans les variables du Worker. Le Worker vérifie lui-même la signature, l’émetteur, l’audience et l’expiration du jeton Access. Une configuration manquante produit HTTP 503. Une assertion manquante ou invalide produit HTTP 403. Les fichiers JavaScript et CSS passent par le même contrôle.

Les réponses du simulateur portent une politique de sécurité des contenus, un en-tête anti-détection MIME, une politique sans référent et un cache privé désactivé. Les scripts d’hydratation Next.js sont autorisés par leurs empreintes calculées au build.

Pour utiliser le domaine D2F, configurer le routage HTTPS du seul sous-arbre NOVA en conservant le reste du site. Avant ouverture, vérifier avec une session autorisée le rendu et l’écran **Usage IA**, puis vérifier avec une session anonyme l’absence d’accès à la page et aux fichiers. Contrôler ensuite l’accueil et les pages existantes.
