# Voie lactée

Exploration interactive de la Voie lactée, des étoiles voisines et du Système solaire, dans le navigateur.

**[Voir le site](https://mpalourdio.github.io/voie-lactee/)**

## Lancer

Ouvrir `index.html` dans un navigateur récent avec WebGL 2. Il n'y a ni installation, ni compilation, ni serveur.

Une connexion internet est nécessaire : Three.js, la police, les textures, le catalogue d'étoiles et les photos sont chargés depuis des services externes.

## Les trois échelles

| Échelle | Contenu |
| --- | --- |
| Voie lactée | Galaxie en volume, bras spiraux, nébuleuses et amas remarquables |
| Voisinage stellaire | Environ 87 000 étoiles réelles, dont 26 avec une fiche |
| Système solaire | Soleil, huit planètes, Pluton, huit lunes, ceintures d'astéroïdes et de Kuiper |

## Commandes

| Action | Effet |
| --- | --- |
| Glisser | Tourner autour de l'astre |
| Molette ou pincement | Zoomer |
| Molette au-delà du zoom maximal | Changer d'échelle (vers l'intérieur, seulement si la vue est centrée sur le Soleil) |
| Clic sur un astre, son nom ou la liste | S'en approcher et ouvrir sa fiche |
| `1`, `2`, `3` | Aller à une échelle |
| `Échap` | Revenir à la vue d'ensemble |
| `Espace` | Mettre le temps en pause (Système solaire, quand la vue 3D est active) |

L'adresse suit la vue : `index.html#saturne`, `#betelgeuse`, `#galaxie`, `#etoiles` et `#systeme-solaire` ouvrent directement la bonne page.

## Ce qui est réel, ce qui ne l'est pas

- **Calculé ou mesuré** : position des planètes à la date affichée, inclinaison et rotation, phase de la Lune, position, couleur et éclat des étoiles du catalogue.
- **Adapté** : tailles et distances comprimées dans le Système solaire, étoiles agrandies de près, rotations ralenties quand le temps est très accéléré. La position des lunes sur leur orbite n'est fidèle que pour la Lune. Les étoiles dont la distance est mal connue sont placées au loin, à une distance arbitraire.
- **Reconstitué** : la galaxie vue de l'extérieur et la surface des étoiles, Soleil compris.

## Organisation

```
index.html       Structure de la page et versions des bibliothèques
css/style.css    Interface
js/data.js       Astres : données, textes, adresses des images
js/shaders.js    Shaders GLSL
js/main.js       Scènes, navigation, interface
```

## Sources

- [Three.js](https://threejs.org) 0.170, licence MIT
- Étoiles : catalogue HYG de David Nash, CC BY-SA
- Textures : Solar System Scope, CC BY 4.0, et [Celestia](https://github.com/CelestiaProject/CelestiaContent), dont la licence varie selon le fichier
- Panorama du ciel : ESO/S. Brunier, CC BY 4.0
- Orbites : éléments képlériens du JPL, valables de 1800 à 2050 environ
- Bras spiraux : simplifiés d'après Reid et al., 2019
- Photos : Wikimedia Commons, crédit indiqué dans chaque fiche

## Limites connues

- Testé uniquement dans Chromium. Firefox, Safari et les gestes tactiles restent à vérifier.
- La galaxie vue par la tranche est trop claire et sa bande de poussière ressort mal.
- Le pincement zoome mais ne change pas d'échelle : utiliser le menu du haut.
