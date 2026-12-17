# StockPilot

Gestion de stock dans le navigateur, en français. Le projet fonctionne sur GitHub Pages, sans serveur, compte ou installation.

## Utilisation

- **Tableau de bord** : nombre de produits, total des unités, valeur du stock en MAD, répartition par catégorie et alertes.
- **Inventaire** : ajout, modification et suppression des produits, avec références uniques, prix unitaires, seuils, catégories, filtres et recherche.
- **Mouvements** : entrées, sorties et ajustements d’inventaire. Une sortie ne peut pas rendre le stock négatif. Les 500 derniers mouvements sont conservés localement.
- **Étiquettes** : QR contenant le SKU, et Code 128 contenant le code-barres renseigné ou, à défaut, le SKU. Les deux sont téléchargeables en SVG.
- **Scanner** : autorisez l’accès à la caméra, puis présentez un code. La lecture dépend du navigateur, de l’appareil et des permissions. La recherche manuelle et les lecteurs USB qui se comportent comme un clavier restent utilisables sans caméra.
- **CSV** : import avec aperçu et contrôles avant confirmation, export du catalogue complet. L’import met à jour les produits avec le même SKU sans supprimer les autres. Le CSV ne contient pas l’historique des mouvements.

### Modèle CSV

```csv
sku;nom;categorie;quantite;seuil;prix;code_barres
ACC-014;Adaptateur USB-C;Accessoires;12;3;49.90;001234567
```

Le fichier accepte les séparateurs `;` et `,`, les champs entre guillemets et les montants à deux décimales. `code_barres` est facultatif. Les références et codes-barres utilisent des caractères ASCII imprimables (40 caractères au plus). À l’export, certains textes reçoivent une apostrophe de protection contre l’interprétation comme formule par les tableurs. Pour préserver les zéros initiaux dans un tableur, importez les colonnes de codes comme texte.

## Données et hébergement

Le catalogue initial contient huit produits fictifs. Utilisez **Retirer les exemples** pour les enlever sans supprimer vos ajouts ou les exemples que vous avez modifiés. Les données sont enregistrées dans le `localStorage` de ce navigateur et ne sont pas envoyées par l’application à un serveur. Aucun compte, aucune synchronisation entre appareils, aucune sauvegarde automatique hors du navigateur. Effacer les données du site peut supprimer le catalogue et l’historique. N’y stockez pas de données sensibles sur un appareil partagé. Exportez régulièrement le catalogue.

Les fichiers `index.html`, `style.css`, `app.js` et `vendor.js` sont servis directement. Pour le développement local, lancez `python -m http.server 8080` depuis le dépôt puis ouvrez `http://localhost:8080`. La caméra nécessite un contexte sécurisé (HTTPS ou localhost). Aucun build ni CDN n’est nécessaire.

`vendor.js` contient qrcode-generator 1.4.4 (MIT), JsBarcode 3.12.1 (MIT) et ZXing JS 0.21.3 (Apache 2.0 et notices tierces), avec leurs textes de licence.
