'use strict';

// Pinned commits so the assets can never change underneath us.
const SSS = 'https://cdn.jsdelivr.net/gh/NoCoderRandom/SolarsystemFortran@d400121df8cf2d234fa9c0fc78f6e1ad6d610f79/assets/planets/';
const CEL = 'https://cdn.jsdelivr.net/gh/CelestiaProject/CelestiaContent@292c7df29ce58e7420b0a5374001aa151f94330e/textures/';
const WIKI = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/';

const ASSETS = {
  starCatalog: 'https://cdn.jsdelivr.net/gh/danheidel/HYG-Database@d6bdfb13fef300ad48333219e0fbe8614d50728c/hygfull.csv',
  panorama: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/60/ESO_-_Milky_Way.jpg/3840px-ESO_-_Milky_Way.jpg',
  saturnRings: CEL + 'hires/saturn-rings.png',
};

const LEVELS = {
  galaxy: { name: 'Voie lactée', extent: '100 000 années-lumière' },
  stars: { name: 'Voisinage stellaire', extent: '3 000 années-lumière' },
  solar: { name: 'Système solaire', extent: '12 milliards de km' },
};

/* Planets.
 * el / rate: JPL Keplerian elements at J2000 and their change per century
 *   [a (AU), e, i, mean longitude, longitude of perihelion, ascending node] (degrees)
 * pole: IAU north pole [RA, Dec]; w: prime meridian [W0, degrees per day]
 */
const PLANETS = [
  {
    id: 'mercure', name: 'Mercure', kind: 'Planète rocheuse', radiusKm: 2439.7,
    el: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
    rate: [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
    pole: [281.01, 61.42], w: [329.5469, 6.1385025],
    map: SSS + '2k_mercury.jpg', hires: CEL + 'hires/mercury.jpg', normal: CEL + 'medres/mercury-normal.png', gain: 1.5,
    text: [
      'La plus petite planète et la plus proche du Soleil. Sans atmosphère pour retenir la chaleur, sa surface passe de 430 °C le jour à −180 °C la nuit.',
      'Ses cratères sont restés presque intacts depuis des milliards d’années. Certains, près des pôles, ne voient jamais le Soleil et abritent de la glace d’eau.',
    ],
    facts: [['Diamètre', '4 879 km'], ['Distance au Soleil', '57,9 millions de km'], ['Année', '88 jours'], ['Rotation', '58,6 jours'], ['Gravité', '3,7 m/s²'], ['Lunes', '0']],
  },
  {
    id: 'venus', name: 'Vénus', kind: 'Planète rocheuse', radiusKm: 6051.8,
    el: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255],
    rate: [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
    pole: [272.76, 67.16], w: [160.2, -1.4813688],
    map: SSS + '2k_venus_atmosphere.jpg', gain: 1.05, saturation: 0.6, atmosphere: [1.0, 0.86, 0.62, 0.75],
    text: [
      'Presque la jumelle de la Terre par la taille, mais la planète la plus chaude du Système solaire : 465 °C en surface, sous un effet de serre emballé.',
      'Ce que l’on voit ici est le sommet de ses nuages d’acide sulfurique. Vénus tourne à l’envers, et si lentement qu’un tour sur elle-même dure plus longtemps que son année.',
    ],
    facts: [['Diamètre', '12 104 km'], ['Distance au Soleil', '108,2 millions de km'], ['Année', '224,7 jours'], ['Rotation', '243 jours, rétrograde'], ['Pression au sol', '92 fois la Terre'], ['Lunes', '0']],
  },
  {
    id: 'terre', name: 'Terre', kind: 'Planète rocheuse', radiusKm: 6371,
    el: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
    rate: [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
    pole: [0, 90], w: [190.147, 360.9856235],
    map: SSS + '2k_earth_daymap.jpg', normal: CEL + 'medres/earth-normal.png',
    night: SSS + '2k_earth_nightmap.jpg', clouds: SSS + '2k_earth_clouds.jpg', specular: SSS + '2k_earth_specular_map.png',
    atmosphere: [0.32, 0.58, 1.0, 1.0],
    text: [
      'Le seul monde connu à porter la vie, et le seul dont la surface est couverte d’océans liquides : ils occupent 71 % de la planète.',
      'Son inclinaison de 23,4° crée les saisons. L’éclairage affiché correspond à la date de la simulation : en temps réel, la nuit tombe ici là où elle tombe vraiment.',
    ],
    facts: [['Diamètre', '12 742 km'], ['Distance au Soleil', '149,6 millions de km'], ['Année', '365,25 jours'], ['Rotation', '23 h 56 min'], ['Âge', '4,54 milliards d’années'], ['Lunes', '1']],
  },
  {
    id: 'mars', name: 'Mars', kind: 'Planète rocheuse', radiusKm: 3389.5,
    el: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    rate: [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
    pole: [317.68, 52.89], w: [176.63, 350.89198226],
    map: SSS + '2k_mars.jpg', hires: CEL + 'hires/mars.jpg', normal: CEL + 'medres/mars-normal.png', gain: 1.25,
    atmosphere: [0.85, 0.6, 0.45, 0.3],
    text: [
      'Un désert froid teinté par l’oxyde de fer. Mars possède le plus grand volcan du Système solaire, Olympus Mons, haut d’environ 22 km, et un canyon de 4 000 km, Valles Marineris.',
      'Des vallées et des deltas asséchés montrent que l’eau y a coulé il y a plus de trois milliards d’années.',
    ],
    facts: [['Diamètre', '6 779 km'], ['Distance au Soleil', '227,9 millions de km'], ['Année', '687 jours'], ['Rotation', '24 h 37 min'], ['Température moyenne', '−63 °C'], ['Lunes', '2']],
  },
  {
    id: 'jupiter', name: 'Jupiter', kind: 'Géante gazeuse', radiusKm: 69911, flattening: 0.0649, gas: true,
    el: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    rate: [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
    pole: [268.06, 64.5], w: [284.95, 870.536],
    map: SSS + '2k_jupiter.jpg', atmosphere: [0.9, 0.78, 0.62, 0.22],
    text: [
      'Plus massive que toutes les autres planètes réunies. Ses bandes sont des courants de nuages d’ammoniac, entraînés par des vents de plus de 400 km/h.',
      'La Grande Tache rouge est un anticyclone plus large que la Terre, observé sans interruption depuis le XIXᵉ siècle.',
    ],
    facts: [['Diamètre', '139 820 km'], ['Distance au Soleil', '778,5 millions de km'], ['Année', '11,9 ans'], ['Rotation', '9 h 56 min'], ['Masse', '318 fois la Terre'], ['Composition', 'Hydrogène, hélium']],
  },
  {
    id: 'saturne', name: 'Saturne', kind: 'Géante gazeuse', radiusKm: 58232, flattening: 0.098, gas: true, rings: true,
    el: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
    rate: [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
    pole: [40.589, 83.537], w: [38.9, 810.7939024],
    map: SSS + '2k_saturn.jpg', atmosphere: [0.95, 0.85, 0.65, 0.18],
    text: [
      'Ses anneaux s’étendent sur 280 000 km, mais leur épaisseur ne dépasse guère quelques dizaines de mètres. Ils sont faits presque uniquement de glace d’eau, du grain de poussière au bloc de la taille d’une maison.',
      'La bande sombre qui les sépare est la division de Cassini, entretenue par l’influence gravitationnelle de la lune Mimas.',
    ],
    facts: [['Diamètre', '116 460 km'], ['Distance au Soleil', '1,43 milliard de km'], ['Année', '29,4 ans'], ['Rotation', '10 h 33 min'], ['Densité', '0,69, moins que l’eau'], ['Composition', 'Hydrogène, hélium']],
  },
  {
    id: 'uranus', name: 'Uranus', kind: 'Géante de glaces', radiusKm: 25362, flattening: 0.0229, gas: true,
    el: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503],
    rate: [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
    pole: [257.311, -15.175], w: [203.81, -501.1600928],
    map: SSS + '2k_uranus.jpg', saturation: 0.75, atmosphere: [0.6, 0.85, 0.92, 0.3],
    text: [
      'Uranus roule sur son orbite, couchée sur le côté : son axe est incliné de 98°. Chaque pôle connaît donc 42 ans de jour, puis 42 ans de nuit.',
      'Le méthane de sa haute atmosphère absorbe la lumière rouge et lui donne sa teinte bleu-vert. Une seule sonde l’a survolée, Voyager 2, en 1986.',
    ],
    facts: [['Diamètre', '50 724 km'], ['Distance au Soleil', '2,87 milliards de km'], ['Année', '84 ans'], ['Rotation', '17 h 14 min, rétrograde'], ['Température minimale', '−224 °C'], ['Composition', 'Eau, ammoniac, méthane']],
  },
  {
    id: 'neptune', name: 'Neptune', kind: 'Géante de glaces', radiusKm: 24622, flattening: 0.0171, gas: true,
    el: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574],
    rate: [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
    pole: [299.36, 43.46], w: [249.978, 541.1397757],
    map: SSS + '2k_neptune.jpg', saturation: 0.45, gain: 2.2, atmosphere: [0.5, 0.7, 1.0, 0.3],
    text: [
      'Découverte en 1846 par le calcul avant d’être vue : Urbain Le Verrier avait prédit sa position à partir des irrégularités d’Uranus.',
      'Ses vents atteignent 2 000 km/h, les plus rapides du Système solaire. Sa vraie couleur est un bleu pâle. Le bleu intense des photos de Voyager 2 venait d’un contraste renforcé.',
    ],
    facts: [['Diamètre', '49 244 km'], ['Distance au Soleil', '4,5 milliards de km'], ['Année', '165 ans'], ['Rotation', '16 h 7 min'], ['Vents', 'Environ 2 000 km/h'], ['Composition', 'Eau, ammoniac, méthane']],
  },
  {
    id: 'pluton', name: 'Pluton', kind: 'Planète naine', radiusKm: 1188.3,
    el: [39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684],
    rate: [-0.00031596, 0.0000517, 0.00004818, 145.20780515, -0.04062942, -0.01183482],
    pole: [132.993, -6.163], w: [302.695, 56.3625225],
    map: CEL + 'hires/pluto.jpg', lazy: true, gain: 0.72,
    text: [
      'Reclassée planète naine en 2006, Pluton est l’un des plus gros objets de la ceinture de Kuiper. Son orbite est si allongée qu’elle passe parfois plus près du Soleil que Neptune.',
      'En 2015, la sonde New Horizons y a découvert des montagnes de glace d’eau et une plaine d’azote gelé en forme de cœur. Les régions floues n’ont été vues que de loin.',
    ],
    facts: [['Diamètre', '2 377 km'], ['Distance au Soleil', '5,9 milliards de km'], ['Année', '248 ans'], ['Rotation', '6,4 jours, rétrograde'], ['Température', '−229 °C'], ['Lunes', '5']],
  },
];

/* Moons. orbit: displayed orbit radius in planet radii (compressed, see the on-screen note).
 * phase: mean longitude at J2000 in degrees (only the Moon's is astronomically meaningful). */
const MOONS = [
  {
    id: 'lune', name: 'Lune', parent: 'terre', kind: 'Satellite de la Terre', radiusKm: 1737.4, orbit: 5.2, period: 27.321661, phase: 218.316, plane: 'ecliptic', inclination: 5.14,
    map: SSS + '2k_moon.jpg', normal: CEL + 'medres/moon-normal.png', gain: 1.15,
    text: ['Née il y a environ 4,5 milliards d’années, sans doute de la collision entre la jeune Terre et un corps de la taille de Mars.', 'Elle nous montre toujours la même face et s’éloigne de nous de 3,8 cm par an. Douze personnes y ont marché entre 1969 et 1972.'],
    facts: [['Diamètre', '3 475 km'], ['Distance à la Terre', '384 400 km'], ['Révolution', '27,3 jours'], ['Gravité', '1,62 m/s²']],
  },
  {
    id: 'io', name: 'Io', parent: 'jupiter', kind: 'Satellite de Jupiter', radiusKm: 1821.6, orbit: 1.9, period: 1.769138, phase: 106,
    map: CEL + 'hires/io.png', lazy: true, gain: 0.85,
    text: ['Le corps le plus volcanique du Système solaire : plus de 400 volcans actifs, alimentés par les marées que lui impose Jupiter.', 'Ses couleurs viennent du soufre rejeté par les éruptions.'],
    facts: [['Diamètre', '3 643 km'], ['Distance à Jupiter', '421 800 km'], ['Révolution', '1,77 jour'], ['Volcans actifs', 'Plus de 400']],
  },
  {
    id: 'europe', name: 'Europe', parent: 'jupiter', kind: 'Satellite de Jupiter', radiusKm: 1560.8, orbit: 2.45, period: 3.551181, phase: 176,
    map: CEL + 'hires/europa.jpg', lazy: true,
    text: ['Sous sa croûte de glace striée se cache très probablement un océan salé contenant plus d’eau que tous ceux de la Terre.', 'C’est l’un des meilleurs endroits où chercher une vie extraterrestre. La sonde Europa Clipper, lancée en 2024, doit l’étudier à partir de 2030.'],
    facts: [['Diamètre', '3 122 km'], ['Distance à Jupiter', '671 100 km'], ['Révolution', '3,55 jours'], ['Océan', '60 à 150 km de profondeur']],
  },
  {
    id: 'ganymede', name: 'Ganymède', parent: 'jupiter', kind: 'Satellite de Jupiter', radiusKm: 2634.1, orbit: 3.2, period: 7.154553, phase: 121,
    map: CEL + 'hires/ganymede.jpg', lazy: true,
    text: ['La plus grande lune du Système solaire, plus large que Mercure, et la seule dotée de son propre champ magnétique.', 'La sonde européenne JUICE doit se placer en orbite autour d’elle en 2034.'],
    facts: [['Diamètre', '5 268 km'], ['Distance à Jupiter', '1,07 million de km'], ['Révolution', '7,15 jours'], ['Particularité', 'Champ magnétique propre']],
  },
  {
    id: 'callisto', name: 'Callisto', parent: 'jupiter', kind: 'Satellite de Jupiter', radiusKm: 2410.3, orbit: 4.2, period: 16.689017, phase: 85,
    map: CEL + 'hires/callisto.jpg', lazy: true,
    text: ['L’une des surfaces les plus anciennes et les plus cratérisées que l’on connaisse : elle n’a presque pas changé depuis quatre milliards d’années.'],
    facts: [['Diamètre', '4 821 km'], ['Distance à Jupiter', '1,88 million de km'], ['Révolution', '16,7 jours'], ['Composition', 'Roche et glace']],
  },
  {
    id: 'encelade', name: 'Encelade', parent: 'saturne', kind: 'Satellite de Saturne', radiusKm: 252.1, orbit: 2.75, period: 1.370218, phase: 200,
    map: CEL + 'hires/enceladus.jpg', lazy: true, gain: 1.1,
    text: ['Le corps le plus réfléchissant du Système solaire. Des geysers jaillissent de fractures à son pôle Sud et alimentent l’anneau E de Saturne.', 'La sonde Cassini a traversé ces panaches et y a trouvé de l’eau salée et des molécules organiques.'],
    facts: [['Diamètre', '504 km'], ['Distance à Saturne', '238 000 km'], ['Révolution', '1,37 jour'], ['Température', '−201 °C']],
  },
  {
    id: 'titan', name: 'Titan', parent: 'saturne', kind: 'Satellite de Saturne', radiusKm: 2574.7, orbit: 4.3, period: 15.945421, phase: 120,
    map: CEL + 'hires/titan-clouds.jpg', lazy: true, gain: 1.1, atmosphere: [0.95, 0.68, 0.32, 0.8],
    text: ['La seule lune à l’atmosphère épaisse, un voile orangé d’azote et de méthane plus dense que l’air terrestre.', 'Il y pleut du méthane, qui forme des rivières et des lacs. Le module Huygens s’y est posé en 2005, et le drone Dragonfly doit le rejoindre dans les années 2030.'],
    facts: [['Diamètre', '5 149 km'], ['Distance à Saturne', '1,22 million de km'], ['Révolution', '15,9 jours'], ['Température', '−179 °C']],
  },
  {
    id: 'triton', name: 'Triton', parent: 'neptune', kind: 'Satellite de Neptune', radiusKm: 1353.4, orbit: 3.6, period: -5.876854, phase: 60, inclination: 23,
    map: CEL + 'hires/triton.jpg', lazy: true,
    text: ['La seule grande lune qui tourne à contresens de sa planète : Triton est sans doute un astre de la ceinture de Kuiper capturé par Neptune.', 'Seule une partie de sa surface a été photographiée, par Voyager 2 en 1989. La zone unie correspond à ce que l’on n’a jamais vu.'],
    facts: [['Diamètre', '2 707 km'], ['Distance à Neptune', '354 800 km'], ['Révolution', '5,9 jours, rétrograde'], ['Température', '−235 °C']],
  },
];

const SUN = {
  id: 'soleil', name: 'Soleil', kind: 'Étoile, naine jaune', temp: 5772,
  text: [
    'Notre étoile concentre 99,86 % de la masse du Système solaire. En son cœur, à 15 millions de degrés, elle fusionne chaque seconde environ 600 millions de tonnes d’hydrogène en hélium.',
    'Sa surface bouillonne : chaque granule est une cellule de gaz d’environ 1 000 km, agrandie ici pour rester visible. Le Soleil est à peu près à la moitié de sa vie.',
  ],
  facts: [['Diamètre', '1 392 700 km'], ['Température de surface', '5 500 °C'], ['Âge', '4,6 milliards d’années'], ['Type spectral', 'G2 V'], ['Lumière jusqu’à la Terre', '8 min 20 s'], ['Tour de la Galaxie', '230 millions d’années']],
};

/* Stars. pos: [RA, Dec] in degrees, ly: distance, mag: apparent magnitude seen from Earth,
 * radius in solar radii, temp in kelvin, hip: Hipparcos ids this entry replaces in the catalogue. */
const STARS = [
  { id: 'proxima', name: 'Proxima du Centaure', pos: [217.429, -62.679], ly: 4.246, mag: 11.13, radius: 0.154, temp: 3040, type: 'M5.5 V', hip: [70890], kind: 'Naine rouge',
    text: ['L’étoile la plus proche du Soleil, invisible à l’œil nu. Une planète de masse terrestre, Proxima b, tourne dans sa zone habitable, mais subit de violentes éruptions.', 'À la vitesse de Voyager 1, il faudrait plus de 70 000 ans pour l’atteindre.'] },
  { id: 'alpha-cen', name: 'Alpha du Centaure', pos: [219.902, -60.834], ly: 4.34, mag: -0.27, radius: 1.22, temp: 5790, type: 'G2 V + K1 V', hip: [71683, 71681], kind: 'Étoile double',
    text: ['Deux étoiles semblables au Soleil qui tournent l’une autour de l’autre en 80 ans. Avec Proxima, elles forment le système stellaire le plus proche du nôtre.'] },
  { id: 'barnard', name: 'Étoile de Barnard', pos: [269.452, 4.693], ly: 5.96, mag: 9.51, radius: 0.187, temp: 3195, type: 'M4 V', hip: [87937], kind: 'Naine rouge',
    text: ['L’étoile qui se déplace le plus vite dans notre ciel : la largeur de la pleine Lune en 180 ans environ. Quatre petites planètes y ont été détectées en 2024 et 2025.'] },
  { id: 'wolf-359', name: 'Wolf 359', pos: [164.12, 7.015], ly: 7.86, mag: 13.5, radius: 0.144, temp: 2750, type: 'M6 V', hip: [], kind: 'Naine rouge',
    text: ['L’une des étoiles les moins lumineuses que l’on connaisse : à la place du Soleil, elle n’éclairerait guère plus que dix fois la pleine Lune en lumière visible.'] },
  { id: 'sirius', name: 'Sirius', pos: [101.287, -16.716], ly: 8.6, mag: -1.46, radius: 1.71, temp: 9940, type: 'A1 V', hip: [32349], kind: 'Étoile blanche double',
    text: ['L’étoile la plus brillante du ciel nocturne. Elle est accompagnée de Sirius B, une naine blanche : le reste d’une étoile morte, de la taille de la Terre mais de la masse du Soleil.'] },
  { id: 'epsilon-eri', name: 'Epsilon Eridani', pos: [53.233, -9.458], ly: 10.47, mag: 3.73, radius: 0.74, temp: 5080, type: 'K2 V', hip: [16537], kind: 'Naine orange',
    text: ['Une version jeune du Soleil, âgée de moins d’un milliard d’années, entourée d’anneaux de débris et d’au moins une planète géante.'] },
  { id: '61-cygni', name: '61 Cygni', pos: [316.725, 38.749], ly: 11.4, mag: 5.21, radius: 0.665, temp: 4530, type: 'K5 V + K7 V', hip: [104214, 104217], kind: 'Étoile double',
    text: ['La première étoile dont on a publié une distance fiable, mesurée par Friedrich Bessel en 1838. On a compris alors l’immensité de l’espace.'] },
  { id: 'procyon', name: 'Procyon', pos: [114.825, 5.225], ly: 11.46, mag: 0.34, radius: 2.05, temp: 6530, type: 'F5 IV-V', hip: [37279], kind: 'Étoile double',
    text: ['Une étoile qui commence à quitter l’âge adulte et à gonfler. Comme Sirius, elle a une naine blanche pour compagne.'] },
  { id: 'tau-ceti', name: 'Tau Ceti', pos: [26.017, -15.937], ly: 11.9, mag: 3.49, radius: 0.79, temp: 5344, type: 'G8 V', hip: [8102], kind: 'Naine jaune',
    text: ['L’étoile solitaire la plus proche qui ressemble au Soleil. Avec Epsilon Eridani, elle fut la cible de la première écoute de signaux extraterrestres, le projet Ozma, en 1960.'] },
  { id: 'altair', name: 'Altaïr', pos: [297.696, 8.868], ly: 16.7, mag: 0.76, radius: 1.8, temp: 7670, type: 'A7 V', hip: [97649], kind: 'Étoile blanche',
    text: ['Elle tourne sur elle-même en moins de dix heures, si vite que son équateur est renflé d’environ 20 %. Elle forme le Triangle d’été avec Véga et Deneb.'] },
  { id: 'vega', name: 'Véga', pos: [279.235, 38.784], ly: 25.0, mag: 0.03, radius: 2.5, temp: 9600, type: 'A0 V', hip: [91262], kind: 'Étoile blanche',
    text: ['Longtemps la référence pour mesurer l’éclat des autres étoiles. À cause du lent balancement de l’axe terrestre, Véga sera l’étoile du nord dans 12 000 ans environ.'] },
  { id: 'fomalhaut', name: 'Fomalhaut', pos: [344.413, -29.622], ly: 25.1, mag: 1.16, radius: 1.84, temp: 8590, type: 'A3 V', hip: [113368], kind: 'Étoile blanche',
    text: ['Elle est ceinte de disques de poussières spectaculaires, que le télescope James Webb a révélés en détail en 2023.'] },
  { id: 'pollux', name: 'Pollux', pos: [116.329, 28.026], ly: 33.8, mag: 1.14, radius: 9.1, temp: 4865, type: 'K0 III', hip: [37826], kind: 'Géante orange',
    text: ['La géante la plus proche de nous. Une planète plus massive que Jupiter, Thestias, tourne autour d’elle.'] },
  { id: 'arcturus', name: 'Arcturus', pos: [213.915, 19.182], ly: 36.7, mag: -0.05, radius: 25.4, temp: 4290, type: 'K1.5 III', hip: [69673], kind: 'Géante rouge',
    text: ['Un aperçu de l’avenir du Soleil : à peine plus massive que lui, Arcturus a épuisé l’hydrogène de son cœur et a gonflé jusqu’à 25 fois sa taille.'] },
  { id: 'trappist-1', name: 'TRAPPIST-1', pos: [346.622, -5.041], ly: 40.7, mag: 18.8, radius: 0.119, temp: 2566, type: 'M8 V', hip: [], kind: 'Naine rouge ultrafroide',
    text: ['Sept planètes rocheuses de taille comparable à la Terre, toutes plus proches de leur étoile que Mercure du Soleil. Trois ou quatre d’entre elles se trouvent dans la zone habitable.', 'L’étoile elle-même est à peine plus grande que Jupiter.'] },
  { id: 'capella', name: 'Capella', pos: [79.172, 45.998], ly: 42.9, mag: 0.08, radius: 12, temp: 4970, type: 'G3 III + K0 III', hip: [24608], kind: 'Étoile quadruple',
    text: ['Vue à l’œil nu comme une seule étoile, Capella en compte quatre : deux géantes jaunes serrées l’une contre l’autre et deux naines rouges lointaines.'] },
  { id: 'aldebaran', name: 'Aldébaran', pos: [68.98, 16.509], ly: 65.3, mag: 0.86, radius: 45, temp: 3900, type: 'K5 III', hip: [21421], kind: 'Géante rouge',
    text: ['L’œil du Taureau. Elle semble appartenir à l’amas des Hyades, mais elle est en réalité deux fois plus proche de nous.'] },
  { id: 'regulus', name: 'Régulus', pos: [152.093, 11.967], ly: 79.3, mag: 1.4, radius: 3.5, temp: 11700, type: 'B8 IV', hip: [49669], kind: 'Étoile bleue',
    text: ['Le cœur du Lion. Elle tourne en 16 heures environ, tout près de la vitesse à laquelle elle se disloquerait.'] },
  { id: 'achernar', name: 'Achernar', pos: [24.429, -57.237], ly: 139, mag: 0.46, radius: 8, temp: 14500, type: 'B6 V', hip: [7588], kind: 'Étoile bleue',
    text: ['L’une des étoiles les plus aplaties que l’on connaisse : sa rotation l’étire à l’équateur au point de la rendre nettement plus large que haute.'] },
  { id: 'spica', name: 'Spica', pos: [201.298, -11.161], ly: 250, mag: 0.97, radius: 7.5, temp: 25300, type: 'B1 III-IV', hip: [65474], kind: 'Étoile double bleue',
    text: ['Deux étoiles bleues si proches qu’elles se déforment mutuellement et bouclent leur orbite en quatre jours.'] },
  { id: 'canopus', name: 'Canopus', pos: [95.988, -52.696], ly: 310, mag: -0.74, radius: 73, temp: 7400, type: 'A9 II', hip: [30438], kind: 'Géante lumineuse',
    text: ['La deuxième étoile la plus brillante du ciel nocturne. Les sondes spatiales s’en servent souvent comme repère pour s’orienter.'] },
  { id: 'polaris', name: 'Étoile polaire', pos: [37.955, 89.264], ly: 433, mag: 1.98, radius: 46, temp: 6015, type: 'F7 Ib', hip: [11767], kind: 'Supergéante jaune',
    text: ['Elle indique le nord parce que l’axe de la Terre pointe vers elle, à moins d’un degré près. C’est aussi une étoile variable dont l’éclat pulse en quatre jours.'] },
  { id: 'antares', name: 'Antarès', pos: [247.352, -26.432], ly: 550, mag: 1.06, radius: 680, temp: 3660, type: 'M1.5 Iab', hip: [80763], kind: 'Supergéante rouge',
    text: ['Le cœur du Scorpion. À la place du Soleil, elle engloutirait Mars. Elle finira en supernova, probablement d’ici un million d’années environ.'] },
  { id: 'betelgeuse', name: 'Bételgeuse', pos: [88.793, 7.407], ly: 550, mag: 0.5, radius: 764, temp: 3600, type: 'M1-2 Ia-ab', hip: [27989], kind: 'Supergéante rouge',
    text: ['Une étoile en fin de vie, des centaines de fois plus grande que le Soleil. Fin 2019, un nuage de poussière qu’elle avait éjecté a fait chuter son éclat de plus de moitié.', 'Son explosion, attendue d’ici 100 000 ans environ, sera visible en plein jour. Sa distance reste incertaine, entre 500 et 700 années-lumière.'] },
  { id: 'rigel', name: 'Rigel', pos: [78.634, -8.202], ly: 860, mag: 0.13, radius: 78, temp: 12100, type: 'B8 Ia', hip: [24436], kind: 'Supergéante bleue',
    text: ['Le pied d’Orion, environ 100 000 fois plus lumineux que le Soleil. Une telle débauche d’énergie se paie : Rigel ne vivra que quelques millions d’années.'] },
  { id: 'deneb', name: 'Deneb', pos: [310.358, 45.28], ly: 2600, mag: 1.25, radius: 203, temp: 8525, type: 'A2 Ia', hip: [102098], kind: 'Supergéante blanche',
    text: ['L’une des plus lointaines étoiles très brillantes de notre ciel. La lumière que nous en recevons est partie avant l’Empire romain. Sa distance reste mal connue, à plusieurs centaines d’années-lumière près.'] },
];

/* Galactic landmarks. gal: [longitude, latitude, distance to the Sun in light-years].
 * view: camera distance in kly; globular: radius of the drawn star ball in kly (enlarged). */
const LANDMARKS = [
  { id: 'sgr-a', name: 'Sagittarius A*', kind: 'Trou noir supermassif', gal: [359.944, -0.046, 26700], view: 26, priority: 1,
    text: ['Au centre de la Galaxie, un trou noir de 4,3 millions de masses solaires, qui tiendrait à l’intérieur de l’orbite de Mercure.', 'On l’a pesé en suivant les étoiles qui tournent autour de lui, un travail récompensé par le prix Nobel de physique 2020. Sa première image date de 2022.'],
    facts: [['Masse', '4,3 millions de soleils'], ['Diamètre', 'Environ 25 millions de km'], ['Distance', '26 700 années-lumière']],
    photo: WIKI + '4/45/EHT_Sagittarius_A_black_hole.tif/lossy-page1-960px-EHT_Sagittarius_A_black_hole.tif.jpg', credit: 'EHT Collaboration, CC BY 4.0' },
  { id: 'orion', name: 'Nébuleuse d’Orion', kind: 'Pouponnière d’étoiles', gal: [209.01, -19.38, 1344], view: 9, priority: 4,
    text: ['La grande maternité stellaire la plus proche. Visible à l’œil nu sous la ceinture d’Orion, elle abrite des milliers de jeunes étoiles, dont certaines entourées de disques où naissent des planètes.'],
    facts: [['Distance', '1 344 années-lumière'], ['Diamètre', 'Environ 24 années-lumière'], ['Catalogue', 'Messier 42']],
    photo: WIKI + 'f/f3/Orion_Nebula_-_Hubble_2006_mosaic_18000.jpg/960px-Orion_Nebula_-_Hubble_2006_mosaic_18000.jpg', credit: 'NASA, ESA, M. Robberto (STScI/ESA), Hubble Orion Treasury Project' },
  { id: 'pleiades', name: 'Pléiades', kind: 'Amas ouvert', gal: [166.57, -23.52, 444], view: 8, priority: 6,
    text: ['Un groupe de plus de mille étoiles nées ensemble il y a une centaine de millions d’années. Les plus brillantes se voient à l’œil nu et illuminent un nuage de poussière qu’elles traversent.'],
    facts: [['Distance', '444 années-lumière'], ['Âge', 'Environ 100 millions d’années'], ['Catalogue', 'Messier 45']],
    photo: WIKI + 'b/bd/The_Pleiades_Epsilon-180ED_extender_1.5x_ASI2600MC_Pro.png/960px-The_Pleiades_Epsilon-180ED_extender_1.5x_ASI2600MC_Pro.png', credit: 'Yaumgui24, CC BY 4.0' },
  { id: 'carene', name: 'Nébuleuse de la Carène', kind: 'Pouponnière d’étoiles', gal: [287.6, -0.63, 8500], view: 12, priority: 4,
    text: ['Bien plus vaste que la nébuleuse d’Orion, elle contient certaines des étoiles les plus massives de la Galaxie, dont Eta Carinae, qui a connu une gigantesque éruption vers 1840.'],
    facts: [['Distance', '8 500 années-lumière'], ['Diamètre', 'Environ 300 années-lumière'], ['Catalogue', 'NGC 3372']],
    photo: WIKI + '7/70/Carina_Nebula_by_Harel_Boren_%28151851961%2C_modified%29.jpg/960px-Carina_Nebula_by_Harel_Boren_%28151851961%2C_modified%29.jpg', credit: 'Harel Boren, CC BY-SA 4.0' },
  { id: 'aigle', name: 'Nébuleuse de l’Aigle', kind: 'Pouponnière d’étoiles', gal: [16.95, 0.8, 5700], view: 11, priority: 4,
    text: ['Elle abrite les « Piliers de la création », des colonnes de gaz hautes de plusieurs années-lumière, sculptées par le rayonnement de jeunes étoiles et rendues célèbres par Hubble en 1995.'],
    facts: [['Distance', '5 700 années-lumière'], ['Âge', '1 à 2 millions d’années'], ['Catalogue', 'Messier 16']],
    photo: WIKI + '2/2b/Eagle_Nebula_from_ESO.jpg/960px-Eagle_Nebula_from_ESO.jpg', credit: 'ESO, CC BY 4.0' },
  { id: 'crabe', name: 'Nébuleuse du Crabe', kind: 'Reste de supernova', gal: [184.56, -5.78, 6500], view: 11, priority: 4,
    text: ['Les débris d’une étoile dont l’explosion fut observée en Chine en 1054, visible en plein jour pendant 23 jours. En son centre, un pulsar tourne trente fois par seconde.'],
    facts: [['Distance', '6 500 années-lumière'], ['Diamètre', 'Environ 11 années-lumière'], ['Expansion', '1 500 km/s'], ['Catalogue', 'Messier 1']],
    photo: WIKI + '0/00/Crab_Nebula.jpg/960px-Crab_Nebula.jpg', credit: 'NASA, ESA, J. Hester et A. Loll (Arizona State University)' },
  { id: 'omega-cen', name: 'Oméga du Centaure', kind: 'Amas globulaire', gal: [309.1, 14.97, 17000], view: 9, priority: 3, globular: 0.55,
    text: ['Le plus gros amas globulaire de la Voie lactée : environ dix millions d’étoiles serrées dans une sphère de 150 années-lumière. Il pourrait être le cœur d’une petite galaxie avalée par la nôtre.'],
    facts: [['Distance', '17 000 années-lumière'], ['Âge', 'Environ 12 milliards d’années'], ['Catalogue', 'NGC 5139']],
    photo: WIKI + '0/09/Omega_Centauri_Stars.png/960px-Omega_Centauri_Stars.png', credit: 'Chuck Ayoub, CC0' },
  { id: '47-tuc', name: '47 Toucan', kind: 'Amas globulaire', gal: [305.9, -44.89, 14700], view: 9, priority: 3, globular: 0.45,
    text: ['Le deuxième amas globulaire le plus brillant du ciel, visible à l’œil nu depuis l’hémisphère Sud. Son cœur très dense abrite des dizaines de pulsars.'],
    facts: [['Distance', '14 700 années-lumière'], ['Diamètre', 'Environ 120 années-lumière'], ['Catalogue', 'NGC 104']],
    photo: WIKI + '3/30/Heic1510a.tif/lossy-page1-960px-Heic1510a.tif.jpg', credit: 'NASA, ESA, Hubble Heritage (STScI/AURA), CC BY 4.0' },
  { id: 'm13', name: 'Amas d’Hercule', kind: 'Amas globulaire', gal: [59.01, 40.91, 25100], view: 9, priority: 3, globular: 0.45,
    text: ['Plusieurs centaines de milliers d’étoiles très anciennes. En 1974, le radiotélescope d’Arecibo lui a adressé un message : il arrivera dans environ 25 000 ans.'],
    facts: [['Distance', '25 100 années-lumière'], ['Âge', 'Environ 11,7 milliards d’années'], ['Catalogue', 'Messier 13']],
    photo: WIKI + '2/2a/M13-Globular-Cluster.png/960px-M13-Globular-Cluster.png', credit: 'Chuck Ayoub, CC0' },
];

/* Spiral arms: log-spirals sharing one pitch angle, simplified from Reid et al. 2019.
 * r0: radius (kly) where the arm crosses the Sun–centre line; at: label angle in degrees. */
const ARM_PITCH = Math.tan((12.5 * Math.PI) / 180);
const ARMS = [
  { id: 'persee', name: 'Bras de Persée', r0: 32.3, at: -45, weight: 1.0,
    text: ['L’un des deux grands bras de la Galaxie. Il passe à environ 6 000 années-lumière de nous, du côté opposé au centre galactique.'] },
  { id: 'sagittaire', name: 'Bras Sagittaire-Carène', r0: 22.4, at: -62, weight: 0.7,
    text: ['Le premier bras que l’on rencontre en allant vers le centre. Il est parsemé de nébuleuses éclatantes, comme celles de l’Aigle et de la Carène.'] },
  { id: 'ecu-croix', name: 'Bras Écu-Croix', r0: 17.0, at: -118, weight: 1.0,
    text: ['Le second bras majeur. Il part de l’extrémité proche de la barre centrale, là où les étoiles massives se forment en grand nombre.'] },
  { id: 'regle', name: 'Bras de la Règle', r0: 44.0, at: 160, weight: 0.65,
    text: ['Il naît près du centre et se prolonge très loin sous le nom de Bras extérieur. Caché par le reste du disque, il est l’un des moins bien connus.'] },
];

const GALAXY_INFO = {
  id: 'voie-lactee', name: 'Voie lactée', kind: 'Galaxie spirale barrée',
  text: [
    'Notre galaxie rassemble entre 100 et 400 milliards d’étoiles dans un disque très mince, enroulé autour d’une barre centrale. Le Soleil se trouve à mi-chemin du bord, dans un petit bras secondaire.',
    'Personne ne l’a jamais vue de l’extérieur. Cette vue est une reconstitution d’après les positions mesurées de ses bras spiraux.',
  ],
  facts: [['Diamètre', 'Environ 100 000 années-lumière'], ['Épaisseur du disque', 'Environ 1 000 années-lumière'], ['Étoiles', '100 à 400 milliards'], ['Âge', 'Environ 13 milliards d’années'], ['Masse', 'Environ 1 000 milliards de soleils']],
};
