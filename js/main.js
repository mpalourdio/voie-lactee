'use strict';

(async () => {
  const $ = (id) => document.getElementById(id);
  const statusEl = $('status');
  const fail = (message) => {
    statusEl.textContent = message;
    statusEl.className = 'fatal';
  };

  let THREE, OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, OutputPass;
  try {
    [THREE, { OrbitControls }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
      import('three'),
      import('three/addons/controls/OrbitControls.js'),
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/OutputPass.js'),
    ]);
  } catch {
    fail('La bibliothèque 3D n’a pas pu être chargée. Vérifiez votre connexion, puis rechargez la page.');
    return;
  }

  const { Vector3, Matrix4, Quaternion, Color } = THREE;
  const DEG = Math.PI / 180;
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const compact = matchMedia('(max-width: 820px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // Phones and tablets have dense screens and modest GPUs.
  const QUALITY = matchMedia('(pointer: coarse)').matches
    ? { maxPixelRatio: 1.5, samples: 2, galaxySteps: 30, discStars: 100000, starGain: 1.6 }
    : { maxPixelRatio: 2, samples: 4, galaxySteps: 52, discStars: 260000, starGain: 1 };
  const nf = (n, digits = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: digits });

  // ---------------------------------------------------------------- Renderer
  const canvas = $('view');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    fail('Votre navigateur ne peut pas afficher la 3D. Activez WebGL 2 ou l’accélération matérielle, puis rechargez la page.');
    return;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 1);

  let pixelRatio = Math.min(window.devicePixelRatio || 1, QUALITY.maxPixelRatio);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 6000);
  const scenes = { galaxy: new THREE.Scene(), stars: new THREE.Scene(), solar: new THREE.Scene() };

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: QUALITY.samples }));
  const renderPass = new RenderPass(scenes.galaxy, camera);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.4, 0.6, 1.0);
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const uPixelRatio = { value: pixelRatio };
  const uTime = { value: 0 };

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    // Keep the horizontal field usable on portrait screens.
    camera.fov = w / h < 0.8 ? 62 : 45;
    // On small screens the fact sheet covers the bottom: centre the view in what is left.
    if (compact.matches && !$('panel').hidden) camera.setViewOffset(w, h, 0, h * 0.17, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
    uPixelRatio.value = pixelRatio;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------------------------------------------------------------- Textures
  const loader = new THREE.TextureLoader();
  const blank = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  blank.needsUpdate = true;
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  black.needsUpdate = true;

  function loadTexture(url, { srgb = true, mipmaps = true } = {}) {
    return new Promise((resolve) => {
      loader.load(url, (tex) => {
        tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = 8;
        tex.wrapS = THREE.RepeatWrapping;
        if (!mipmaps) {
          tex.generateMipmaps = false;
          tex.minFilter = THREE.LinearFilter;
        }
        resolve(tex);
      }, undefined, () => {
        console.warn('Texture indisponible :', url);
        resolve(null);
      });
    });
  }

  // ---------------------------------------------------------------- Reference frames
  // Every scene is y-up: a right-handed (X, Y, Z) with Z = north maps to (X, Z, -Y).
  const OBLIQUITY = 23.43928 * DEG;
  const GAL = [
    [-0.0548755604, -0.8734370902, -0.4838350155],
    [0.4941094279, -0.44482963, 0.7469822445],
    [-0.867666149, -0.1980763734, 0.4559837762],
  ];
  const equatorial = (raDeg, decDeg) => {
    const a = raDeg * DEG, d = decDeg * DEG;
    return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  };
  const equToGal = ([x, y, z]) => new Vector3(
    GAL[0][0] * x + GAL[0][1] * y + GAL[0][2] * z,
    GAL[2][0] * x + GAL[2][1] * y + GAL[2][2] * z,
    -(GAL[1][0] * x + GAL[1][1] * y + GAL[1][2] * z),
  );
  const equToEcl = ([x, y, z]) => {
    const c = Math.cos(OBLIQUITY), s = Math.sin(OBLIQUITY);
    return new Vector3(x, -y * s + z * c, -(y * c + z * s));
  };
  // Rotation taking galactic scene axes to ecliptic scene axes.
  const galToEcl = (() => {
    const e = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const from = new Matrix4().makeBasis(...e.map(equToGal));
    const to = new Matrix4().makeBasis(...e.map(equToEcl));
    return new Quaternion().setFromRotationMatrix(to.multiply(from.transpose()));
  })();
  const eclToGal = galToEcl.clone().invert();

  const SUN_RADIUS_KLY = 26.7;
  const galacticPosition = (l, b, distanceLy) => {
    const d = distanceLy / 1000, cl = l * DEG, cb = b * DEG;
    return new Vector3(d * Math.cos(cb) * Math.cos(cl) - SUN_RADIUS_KLY, d * Math.sin(cb), -d * Math.cos(cb) * Math.sin(cl));
  };

  // ---------------------------------------------------------------- Star colours
  function blackbody(kelvin) {
    const t = clamp(kelvin, 1800, 30000) / 100;
    const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
    const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
    const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
    return new Color().setRGB(clamp(r, 0, 255) / 255, clamp(g, 0, 255) / 255, clamp(b, 0, 255) / 255, THREE.SRGBColorSpace);
  }
  // Slightly more saturated than a true black body, as long exposures show it.
  const starTint = (kelvin) => { const c = blackbody(kelvin); return c.setRGB(Math.pow(c.r, 1.5), Math.pow(c.g, 1.5), Math.pow(c.b, 1.5)); };
  const temperatureFromBV = (bv) => 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));

  // ---------------------------------------------------------------- Object registry
  /* An object: { id, level, name, kind, radius, position: Vector3 (live), view: camera distance,
   *   min: closest distance, priority, data, group, parent? } */
  const objects = { galaxy: [], stars: [], solar: [] };
  const byId = new Map();
  function register(level, o) {
    const object = { level, priority: 5, radius: 0, ...o };
    objects[level].push(object);
    byId.set(object.id, object);
    return object;
  }

  // ================================================================ GALAXY
  const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const BAR_ANGLE = 28 * DEG;
  const MAP_HALF = 62;

  const galaxyMap = (() => {
    const size = 2048;
    const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: SHADERS.fullscreenVertex,
      fragmentShader: SHADERS.galaxyMapFragment,
      uniforms: {
        uHalfSize: { value: MAP_HALF },
        uPitch: { value: ARM_PITCH },
        uBarAngle: { value: BAR_ANGLE },
        uArmR0: { value: new THREE.Vector4(...ARMS.map((a) => a.r0)) },
        uArmWeight: { value: new THREE.Vector4(...ARMS.map((a) => a.weight)) },
      },
      depthTest: false,
      blending: THREE.NoBlending,
    }));
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    quad.geometry.dispose();
    quad.material.dispose();
    return target.texture;
  })();

  {
    const box = new Vector3(58, 7, 58);
    const volume = new THREE.Mesh(new THREE.BoxGeometry(box.x * 2, box.y * 2, box.z * 2), new THREE.ShaderMaterial({
      vertexShader: SHADERS.galaxyVertex,
      fragmentShader: SHADERS.galaxyFragment,
      defines: { STEPS: QUALITY.galaxySteps },
      uniforms: { uMap: { value: galaxyMap }, uHalfSize: { value: MAP_HALF }, uBarAngle: { value: BAR_ANGLE }, uBox: { value: box } },
      side: THREE.BackSide,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    volume.renderOrder = 0;
    scenes.galaxy.add(volume);
  }

  const discStarMaterial = new THREE.ShaderMaterial({
    vertexShader: SHADERS.discStarsVertex, fragmentShader: SHADERS.pointFragment, defines: { DUST: '' },
    uniforms: { uPixelRatio, uGalaxyMap: { value: galaxyMap }, uMapHalf: { value: MAP_HALF } }, ...additive, depthTest: false,
  });
  // The Sun marker must stay visible, even through dust.
  const markerMaterial = new THREE.ShaderMaterial({
    vertexShader: SHADERS.discStarsVertex, fragmentShader: SHADERS.pointFragment, uniforms: { uPixelRatio }, ...additive, depthTest: false,
  });
  function pointCloud(count, fill, material = discStarMaterial) {
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), lum = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const s = fill(i);
      pos.set(s.p, i * 3);
      col.set(s.c, i * 3);
      lum[i] = s.l;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aLum', new THREE.BufferAttribute(lum, 1));
    const points = new THREE.Points(g, material);
    points.frustumCulled = false;
    points.renderOrder = 2;
    return points;
  }
  const gaussian = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(TAU * Math.random());

  function armStrength(R, beta) {
    const period = TAU * ARM_PITCH;
    const s = Math.log(R) + beta * ARM_PITCH;
    let sum = 0;
    for (const arm of ARMS) {
      const x = s - Math.log(arm.r0) + period / 2;
      const d = x - Math.floor(x / period) * period - period / 2;
      sum += arm.weight * Math.exp((-d * d) / 0.012);
    }
    return sum;
  }

  scenes.galaxy.add(pointCloud(QUALITY.discStars, () => {
    let R, beta, arm;
    do {
      R = -9.5 * Math.log(1 - Math.random() * 0.995) + 1;
      beta = Math.random() * TAU - Math.PI;
      arm = R > 11 ? armStrength(R, beta) : 0.4;
    } while (R > 54 || Math.random() > 0.16 + arm * 0.8);
    const youth = R > 11 && Math.random() < arm * 0.5;
    const temp = youth ? 7500 + Math.random() * 16000 : 3400 + Math.random() * 2900;
    const c = blackbody(temp);
    const gain = (0.22 + Math.random() * 0.3) * QUALITY.starGain; // fewer stars, each a little brighter
    const height = (youth ? 0.16 : 0.42) * gaussian();
    return {
      p: [-R * Math.cos(beta), height, -R * Math.sin(beta)],
      c: [c.r * gain, c.g * gain, c.b * gain],
      l: Math.min(0.4 + 0.35 * Math.pow(1 - Math.random(), -0.62), youth ? 9 : 4),
    };
  }));

  // Distant galaxies, faint enough to read as background.
  scenes.galaxy.add(pointCloud(2600, () => {
    const v = new Vector3().randomDirection().multiplyScalar(1500);
    const c = blackbody(3800 + Math.random() * 4500);
    const g = 0.05 + 0.4 * Math.pow(Math.random(), 7);
    return { p: v.toArray(), c: [c.r * g, c.g * g, c.b * g], l: 70 + 60 * Math.random() };
  }));

  const galaxyCentre = register('galaxy', {
    id: 'voie-lactee', name: 'Voie lactée', data: GALAXY_INFO, position: new Vector3(), view: 98, min: 4, hidden: true,
  });
  const sunInGalaxy = register('galaxy', {
    id: 'soleil-galaxie', name: 'Soleil', group: 'Notre position', position: new Vector3(-SUN_RADIUS_KLY, 0.06, 0), view: 10, min: 1.6, priority: 0,
    data: {
      ...SUN, kind: 'Vous êtes ici',
      text: ['Le Soleil se trouve dans l’éperon d’Orion, un segment de bras entre ceux de Persée et du Sagittaire, à 26 700 années-lumière du centre.', 'Il parcourt son orbite à environ 830 000 km/h et a déjà fait une vingtaine de tours de la Galaxie. À cette échelle, tout ce que l’on voit à l’œil nu la nuit tient dans une petite tache autour de lui.'],
      facts: [['Distance au centre', '26 700 années-lumière'], ['Vitesse', 'Environ 830 000 km/h'], ['Durée d’un tour', '230 millions d’années']],
    },
    enter: 'stars', enterLabel: 'Rejoindre le voisinage stellaire',
  });
  scenes.galaxy.add(pointCloud(1, () => ({ p: sunInGalaxy.position.toArray(), c: [3.2, 2.6, 1.7], l: 14 }), markerMaterial));

  for (const mark of LANDMARKS) {
    const position = mark.id === 'sgr-a' ? new Vector3() : galacticPosition(...mark.gal);
    register('galaxy', { id: mark.id, name: mark.name, data: mark, position, view: mark.globular ? mark.view : mark.view * 1.9, min: 1.5, priority: mark.priority, group: mark.globular ? 'Amas globulaires' : 'Objets remarquables' });
    if (mark.globular) {
      scenes.galaxy.add(pointCloud(1800, () => {
        const r = mark.globular * 0.22 / Math.sqrt(Math.pow(1 - Math.random() * 0.985, -2 / 3) - 1 + 0.02);
        const v = new Vector3().randomDirection().multiplyScalar(Math.min(r, mark.globular * 1.6)).add(position);
        const c = blackbody(3800 + Math.random() * 3200);
        return { p: v.toArray(), c: [c.r * 0.35, c.g * 0.35, c.b * 0.35], l: 0.25 + Math.random() * 0.35 };
      }));
    }
  }
  for (const arm of ARMS) {
    const beta = arm.at * DEG;
    const R = arm.r0 * Math.exp(-beta * ARM_PITCH);
    register('galaxy', {
      id: arm.id, name: arm.name, data: { ...arm, kind: 'Bras spiral' }, region: true, priority: 2, group: 'Bras spiraux',
      position: new Vector3(-R * Math.cos(beta), 0, -R * Math.sin(beta)), view: 34, min: 4,
    });
  }

  // ================================================================ STAR SPHERES (Sun and focused stars)
  const sphere = new THREE.SphereGeometry(1, 128, 64);
  const quadGeometry = new THREE.PlaneGeometry(2, 2);

  function createStarBody(scene) {
    const uColor = { value: new Color() };
    const uCore = { value: 0.2 }, uScale = { value: 1 }, uGranules = { value: 26 };
    const group = new THREE.Group();
    const surface = new THREE.Mesh(sphere, new THREE.ShaderMaterial({
      vertexShader: SHADERS.starSurfaceVertex, fragmentShader: SHADERS.starSurfaceFragment, uniforms: { uColor, uTime, uGranules },
    }));
    const corona = new THREE.Mesh(quadGeometry, new THREE.ShaderMaterial({
      vertexShader: SHADERS.coronaVertex, fragmentShader: SHADERS.coronaFragment, uniforms: { uColor, uTime, uCore, uScale }, ...additive,
    }));
    corona.frustumCulled = false;
    corona.renderOrder = 3;
    group.add(surface, corona);
    scene.add(group);
    return {
      group,
      set(radius, temp) {
        surface.scale.setScalar(radius);
        const spread = 7;
        uScale.value = radius * spread;
        uCore.value = 1 / spread;
        uColor.value.copy(blackbody(temp));
        // Cool giants have a handful of huge convection cells, dwarfs have countless tiny ones.
        uGranules.value = temp < 4500 ? 11 : 26;
      },
    };
  }

  // ================================================================ STELLAR NEIGHBOURHOOD
  const starUniforms = (sky) => ({ uPixelRatio, uSky: { value: sky }, uLimit: { value: sky ? 5.5 : 6.3 } });
  const starMaterial = (sky) => new THREE.ShaderMaterial({
    vertexShader: SHADERS.starVertex, fragmentShader: SHADERS.pointFragment, uniforms: starUniforms(sky), ...additive,
  });
  const LY_PER_PC = 3.26156;
  const absoluteMagnitude = (mag, ly) => mag - 5 * Math.log10(ly / 32.6156);

  function addStarField(rows, includeSun) {
    // rows: flat [x, y, z, absMag, r, g, b]
    const n = rows.length / 7;
    const pos = new Float32Array(n * 3), mag = new Float32Array(n), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = i * 7;
      pos.set([rows[k], rows[k + 1], rows[k + 2]], i * 3);
      mag[i] = rows[k + 3];
      col.set([rows[k + 4], rows[k + 5], rows[k + 6]], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    const near = new THREE.Points(g, starMaterial(0));
    near.frustumCulled = false;
    scenes.stars.add(near);

    const sky = new THREE.Points(g, starMaterial(4000));
    sky.frustumCulled = false;
    sky.quaternion.copy(galToEcl);
    sky.renderOrder = -5;
    skyFollowers.push(sky);
    scenes.solar.add(sky);

    if (includeSun) {
      const c = blackbody(SUN.temp);
      const s = new THREE.BufferGeometry();
      s.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
      s.setAttribute('aMag', new THREE.BufferAttribute(new Float32Array([4.83]), 1));
      s.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(c.toArray()), 3));
      const points = new THREE.Points(s, starMaterial(0));
      points.frustumCulled = false;
      scenes.stars.add(points);
    }
  }
  const skyFollowers = [];

  const starRadius = (solarRadii) => 0.02 * Math.pow(solarRadii, 0.4);
  const sunAmongStars = register('stars', {
    id: 'soleil-etoile', name: 'Soleil', group: 'Notre étoile', data: SUN, position: new Vector3(), radius: starRadius(1), temp: SUN.temp,
    view: 0.16, min: 0.07, priority: 0, enter: 'solar', enterLabel: 'Entrer dans le Système solaire',
  });
  {
    const rows = [];
    for (const s of STARS) {
      const position = equToGal(equatorial(...s.pos)).multiplyScalar(s.ly);
      const radius = starRadius(s.radius);
      const c = starTint(s.temp);
      rows.push(...position.toArray(), absoluteMagnitude(s.mag, s.ly), c.r, c.g, c.b);
      register('stars', {
        id: s.id, name: s.name, position, radius, temp: s.temp, view: radius * 7, min: radius * 1.8, priority: 2 + Math.log10(s.ly),
        group: s.ly < 13 ? 'Moins de 13 années-lumière' : s.ly < 100 ? 'Moins de 100 années-lumière' : 'Plus lointaines',
        data: { ...s, facts: [
          ['Distance', `${nf(s.ly, 2)} années-lumière`], ['Type spectral', s.type], ['Température', `${nf(Math.round((s.temp - 273) / 10) * 10)} °C`],
          ['Rayon', `${nf(s.radius, 2)} fois le Soleil`], ['Magnitude vue de la Terre', nf(s.mag, 2)],
        ] },
      });
    }
    addStarField(rows, true);
  }
  // Two bodies so the star being left stays drawn while the next one appears.
  const starBodies = [createStarBody(scenes.stars), createStarBody(scenes.stars)];
  for (const b of starBodies) b.group.visible = false;
  let starBodyIndex = 0, starBodyOwner = null;
  function showStarBody(object) {
    if (starBodyOwner === object) return;
    starBodyOwner = object;
    starBodyIndex ^= 1;
    const body = starBodies[starBodyIndex];
    body.set(object.radius, object.temp);
    body.group.position.copy(object.position);
    body.group.visible = true;
  }

  async function loadCatalogue() {
    const response = await fetch(ASSETS.starCatalog);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const lines = (await response.text()).split('\n');
    const replaced = new Set(STARS.flatMap((s) => s.hip.map(String)));
    const rows = [];
    // Columns: StarID,Hip,HD,HR,Gliese,BayerFlamsteed,ProperName,RA(h),Dec,Distance(pc),Mag,AbsMag,Spectrum,ColorIndex
    for (let i = 1; i < lines.length; i++) {
      const f = lines[i].split(',');
      if (f.length < 14 || f[0] === '0' || replaced.has(f[1])) continue;
      const mag = +f[10];
      let ly = +f[9] * LY_PER_PC;
      if (!Number.isFinite(mag) || !(ly > 0.5)) continue;
      // Parallax too small to be trusted: push the star far away, spread to avoid a visible shell.
      if (ly > 4500) ly = 2500 + Math.random() * 2500;
      const bv = parseFloat(f[f.length - 1]);
      const c = starTint(temperatureFromBV(Number.isFinite(bv) ? clamp(bv, -0.35, 2) : 0.6));
      const p = equToGal(equatorial(+f[7] * 15, +f[8])).multiplyScalar(ly);
      rows.push(p.x, p.y, p.z, absoluteMagnitude(mag, ly), c.r, c.g, c.b);
    }
    addStarField(rows, false);
  }

  // Photographic sky, shared by the two inner scales.
  const panoramas = [];
  for (const [level, gain] of [['stars', 1.25], ['solar', 1.0]]) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
      vertexShader: SHADERS.panoramaVertex, fragmentShader: SHADERS.panoramaFragment,
      uniforms: { uMap: { value: black }, uGain: { value: gain } }, side: THREE.BackSide, depthTest: false, depthWrite: false,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    if (level === 'solar') mesh.quaternion.copy(galToEcl);
    scenes[level].add(mesh);
    panoramas.push(mesh);
  }

  function removeStars(texture) {
    const { width, height } = texture.image;
    const targets = [0, 1].map(() => {
      const t = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, depthBuffer: false });
      t.texture.wrapS = THREE.RepeatWrapping;
      return t;
    });
    const material = new THREE.ShaderMaterial({
      vertexShader: SHADERS.fullscreenVertex, fragmentShader: SHADERS.starRemovalFragment, depthTest: false, blending: THREE.NoBlending,
      uniforms: { uMap: { value: texture }, uTexel: { value: new THREE.Vector2(1 / width, 1 / height) }, uRadius: { value: 4.2 } },
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    targets.forEach((target, pass) => {
      if (pass === 1) { material.uniforms.uMap.value = targets[0].texture; material.uniforms.uRadius.value = 2.3; }
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    });
    renderer.setRenderTarget(null);
    targets[0].dispose();
    texture.dispose();
    material.dispose();
    quad.geometry.dispose();
    return targets[1].texture;
  }

  // ================================================================ SOLAR SYSTEM
  const J2000 = Date.UTC(2000, 0, 1, 12);
  const daysSinceJ2000 = (ms) => (ms - J2000) / 86400000;
  let simTime = Date.now();

  // Compressed scales: ordering and angles are true, gaps and sizes are squeezed.
  const displayDistance = (au) => 40 * Math.pow(au, 0.55);
  const displayRadius = (km) => 1.1 * Math.pow(km / 6371, 0.55);
  const SUN_DISPLAY_RADIUS = 7;

  function orbitalElements(p, days) {
    const T = days / 36525;
    const v = p.el.map((x, i) => x + p.rate[i] * T);
    return { a: v[0], e: v[1], i: v[2] * DEG, L: v[3] * DEG, peri: v[4] * DEG, node: v[5] * DEG };
  }
  function eccentricAnomaly({ e, L, peri }) {
    const M = (((L - peri) % TAU) + TAU) % TAU;
    let E = M + e * Math.sin(M);
    for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    return E;
  }
  /** Writes the displayed position in out and returns the true distance in AU. */
  function orbitPoint(o, E, out) {
    const x = o.a * (Math.cos(E) - o.e), y = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E);
    const w = o.peri - o.node;
    const cw = Math.cos(w), sw = Math.sin(w), cn = Math.cos(o.node), sn = Math.sin(o.node), ci = Math.cos(o.i), si = Math.sin(o.i);
    const X = (cw * cn - sw * sn * ci) * x + (-sw * cn - cw * sn * ci) * y;
    const Y = (cw * sn + sw * cn * ci) * x + (-sw * sn + cw * cn * ci) * y;
    const Z = sw * si * x + cw * si * y;
    const r = Math.hypot(X, Y, Z);
    out.set(X, Z, -Y).multiplyScalar(displayDistance(r) / r);
    return r;
  }

  const orbitLines = [];
  function createOrbitLine(points, color, opacity) {
    const n = points.length;
    const pos = new Float32Array(n * 3), t = new Float32Array(n);
    points.forEach((p, i) => { p.toArray(pos, i * 3); t[i] = i / (n - 1); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aT', new THREE.BufferAttribute(t, 1));
    const line = new THREE.Line(g, new THREE.ShaderMaterial({
      vertexShader: SHADERS.orbitVertex, fragmentShader: SHADERS.orbitFragment, transparent: true, depthWrite: false,
      uniforms: { uColor: { value: new Color(color) }, uPhase: { value: 0 }, uOpacity: { value: opacity }, uDirection: { value: 1 } },
    }));
    line.frustumCulled = false;
    line.renderOrder = 1;
    orbitLines.push(line);
    return line;
  }

  function createBody(p, radius) {
    const u = {
      uMap: { value: blank }, uNormalMap: { value: blank }, uNight: { value: black }, uClouds: { value: black }, uSpecular: { value: black }, uRingMap: { value: black },
      uSunDir: { value: new Vector3(1, 0, 0) }, uCamRel: { value: new Vector3() },
      uAtmosphere: { value: new THREE.Vector4(...(p.atmosphere || [0, 0, 0, 0])) },
      uHasMap: { value: 0 }, uHasNormal: { value: 0 }, uEarth: { value: 0 }, uGas: { value: p.gas ? 1 : 0 }, uRings: { value: 0 },
      uGain: { value: p.gain || 1 }, uSaturation: { value: p.saturation ?? 1 }, uRadius: { value: radius }, uCloudShift: { value: 0 },
    };
    const group = new THREE.Group();
    const globe = new THREE.Mesh(sphere, new THREE.ShaderMaterial({ vertexShader: SHADERS.planetVertex, fragmentShader: SHADERS.planetFragment, uniforms: u }));
    globe.scale.set(radius, radius * (1 - (p.flattening || 0)), radius);
    group.add(globe);
    scenes.solar.add(group);

    if (p.atmosphere && !p.gas) {
      const shell = p.id === 'titan' ? 1.12 : 1.055;
      const halo = new THREE.Mesh(sphere, new THREE.ShaderMaterial({
        vertexShader: SHADERS.atmosphereVertex, fragmentShader: SHADERS.atmosphereFragment, side: THREE.BackSide, ...additive,
        uniforms: { uSunDir: u.uSunDir, uCamRel: u.uCamRel, uAtmosphere: u.uAtmosphere, uRadius: u.uRadius, uShell: { value: shell } },
      }));
      halo.scale.setScalar(radius * shell);
      group.add(halo);
    }

    const body = { group, globe, uniforms: u, data: p, radius, mapReady: null, detailReady: null };
    body.loadMap = () => (body.mapReady ??= (async () => {
      const map = await loadTexture(p.map);
      if (map && !body.hasDetail) { u.uMap.value = map; u.uHasMap.value = 1; }
      if (p.night) {
        const [night, clouds, specular] = await Promise.all([loadTexture(p.night), loadTexture(p.clouds, { srgb: false }), loadTexture(p.specular, { srgb: false })]);
        if (night && clouds && specular) {
          u.uNight.value = night; u.uClouds.value = clouds; u.uSpecular.value = specular; u.uEarth.value = 1;
        }
      }
    })());
    // Heavy textures are only fetched when the body is actually visited.
    body.loadDetail = () => (body.detailReady ??= (async () => {
      body.loadMap();
      await Promise.all([
        p.hires && loadTexture(p.hires).then((t) => { if (t) { body.hasDetail = true; u.uMap.value = t; u.uHasMap.value = 1; } }),
        p.normal && loadTexture(p.normal, { srgb: false }).then((t) => { if (t) { u.uNormalMap.value = t; u.uHasNormal.value = 1; } }),
      ]);
    })());
    return body;
  }

  const sunBody = createStarBody(scenes.solar);
  sunBody.set(SUN_DISPLAY_RADIUS, SUN.temp);
  const sun = register('solar', {
    id: 'soleil', name: 'Soleil', data: SUN, position: new Vector3(), radius: SUN_DISPLAY_RADIUS, view: 36, min: SUN_DISPLAY_RADIUS * 1.5, priority: 0, group: 'Étoile',
  });

  const planets = PLANETS.map((p) => {
    const radius = displayRadius(p.radiusKm);
    const body = createBody(p, radius);
    const pole = equToEcl(equatorial(...p.pole));
    // Where the planet's equator rises through Earth's: origin of the IAU rotation angle.
    const ascending = equToEcl(equatorial(p.pole[0] + 90, 0));
    const object = register('solar', {
      id: p.id, name: p.name, data: p, position: body.group.position, radius, view: radius * (p.rings ? 7.5 : 4.6), min: radius * 1.35,
      priority: p.id === 'pluton' ? 2 : 1, group: p.id === 'pluton' ? 'Planète naine' : 'Planètes', body,
    });
    const el = orbitalElements(p, daysSinceJ2000(simTime));
    const points = Array.from({ length: 361 }, (_, i) => { const v = new Vector3(); orbitPoint(el, (i / 360) * TAU, v); return v; });
    const line = createOrbitLine(points, 0x8fa3c4, 0.5);
    scenes.solar.add(line);
    object.orbitOpacity = line.material.uniforms.uOpacity;
    return { p, object, body, pole, ascending, line, spinDays: 0, au: el.a };
  });
  const planetById = new Map(planets.map((x) => [x.p.id, x]));

  // Saturn's rings
  {
    const saturn = planetById.get('saturne');
    const inner = 1.236, outer = 2.327; // 74 500 and 140 220 km, in equatorial radii
    const u = saturn.body.uniforms;
    const rings = new THREE.Mesh(new THREE.RingGeometry(saturn.body.radius * inner, saturn.body.radius * outer, 256, 1), new THREE.ShaderMaterial({
      vertexShader: SHADERS.ringVertex, fragmentShader: SHADERS.ringFragment, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      uniforms: {
        uRingMap: u.uRingMap, uSunDir: u.uSunDir, uCamRel: u.uCamRel, uRadius: u.uRadius, uPole: { value: saturn.pole },
        uInner: { value: saturn.body.radius * inner }, uOuter: { value: saturn.body.radius * outer },
      },
    }));
    rings.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), saturn.pole);
    rings.renderOrder = 2;
    saturn.body.group.add(rings);
    loadTexture(ASSETS.saturnRings).then((t) => {
      if (!t) return;
      t.wrapS = THREE.ClampToEdgeWrapping;
      u.uRingMap.value = t;
      u.uRings.value = 1;
    });
  }

  const moons = MOONS.map((m) => {
    const parent = planetById.get(m.parent);
    const radius = displayRadius(m.radiusKm);
    const body = createBody(m, radius);
    // Orbital plane: ecliptic for the Moon, the planet's equator for the others.
    const base = m.plane === 'ecliptic' ? new Vector3(0, 1, 0) : parent.pole.clone();
    const reference = m.plane === 'ecliptic' ? new Vector3(1, 0, 0) : parent.ascending.clone();
    const node = m.plane === 'ecliptic' ? (125.04 - 0.05295 * daysSinceJ2000(simTime)) * DEG : 0;
    const tilt = new Quaternion().setFromAxisAngle(reference.clone().applyAxisAngle(base, node), (m.inclination || 0) * DEG);
    const u = reference.clone().applyQuaternion(tilt), n = base.clone().applyQuaternion(tilt), v = n.clone().cross(u);
    const distance = m.orbit * parent.body.radius;
    const at = (angle, out) => out.copy(u).multiplyScalar(Math.cos(angle) * distance).addScaledVector(v, Math.sin(angle) * distance);
    const line = createOrbitLine(Array.from({ length: 181 }, (_, i) => at((i / 180) * TAU, new Vector3())), 0x8fa3c4, 0.42);
    line.material.uniforms.uDirection.value = Math.sign(m.period);
    parent.body.group.add(line);
    const object = register('solar', {
      id: m.id, name: m.name, data: m, position: body.group.position, radius, view: radius * 4.6, min: radius * 1.35, priority: 3, body, parent: parent.object, group: 'Planètes',
    });
    return { m, object, body, parent, at, n, node, line, days: 0 };
  });

  // Asteroid and Kuiper belts
  const uDays = { value: 0 };
  function createBelt(count, minAu, maxAu, spreadDeg, brightness) {
    const orbit = new Float32Array(count * 4), style = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      let a;
      // Jupiter has cleared these resonances (Kirkwood gaps).
      do a = minAu + (maxAu - minAu) * (Math.random() + Math.random()) / 2;
      while ([2.5, 2.82, 2.96].some((gap) => Math.abs(a - gap) < 0.025));
      orbit.set([displayDistance(a * (1 + gaussian() * 0.035)), Math.random() * TAU, gaussian() * spreadDeg * DEG, Math.random() * TAU], i * 4);
      style.set([TAU / (365.25 * Math.pow(a, 1.5)), brightness * (0.25 + 0.75 * Math.pow(Math.random(), 3))], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('aOrbit', new THREE.BufferAttribute(orbit, 4));
    g.setAttribute('aStyle', new THREE.BufferAttribute(style, 2));
    const belt = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: SHADERS.beltVertex, fragmentShader: SHADERS.pointFragment, uniforms: { uDays, uPixelRatio }, ...additive }));
    belt.frustumCulled = false;
    scenes.solar.add(belt);
  }
  createBelt(9000, 2.1, 3.35, 6, 0.9);
  createBelt(8000, 38, 49, 7, 0.8);

  const scratch = { m: new Matrix4(), x: new Vector3(), z: new Vector3(), v: new Vector3() };
  function orient(globe, xAxis, yAxis) {
    scratch.z.crossVectors(xAxis, yAxis);
    globe.quaternion.setFromRotationMatrix(scratch.m.makeBasis(xAxis, yAxis, scratch.z));
  }

  const MAX_SPIN = 0.28, MAX_MOON = 0.45; // rad per real second, beyond which motion turns into flicker
  function syncClocks() {
    const days = daysSinceJ2000(simTime);
    for (const x of planets) x.spinDays = days;
    for (const x of moons) x.days = days;
  }
  syncClocks();

  function updateSolar(dt, dtDays) {
    const days = daysSinceJ2000(simTime);
    uDays.value = days;
    for (const x of planets) {
      const el = orbitalElements(x.p, days);
      const E = eccentricAnomaly(el);
      x.au = orbitPoint(el, E, x.object.position);
      x.line.material.uniforms.uPhase.value = E / TAU;
      const limit = (MAX_SPIN * dt * 360) / TAU / Math.abs(x.p.w[1]);
      x.spinDays += Math.min(dtDays, limit);
      const W = (x.p.w[0] + x.p.w[1] * x.spinDays) % 360;
      scratch.x.copy(x.ascending).applyAxisAngle(x.pole, W * DEG);
      orient(x.body.globe, scratch.x, x.pole);
      if (x.p.clouds) x.body.uniforms.uCloudShift.value = (x.spinDays * 0.02) % 1;
    }
    for (const x of moons) {
      const limit = (MAX_MOON * dt * Math.abs(x.m.period)) / TAU;
      x.days += Math.min(dtDays, limit);
      let angle = (x.m.phase * DEG + (TAU * x.days) / x.m.period) % TAU;
      if (x.m.id === 'lune') {
        // Largest term of the Moon's uneven motion, then measured from its node.
        angle += 6.289 * DEG * Math.sin((134.963 + 13.064993 * x.days) * DEG);
        angle -= x.node;
      }
      x.at(angle, scratch.v);
      x.line.material.uniforms.uPhase.value = angle / TAU;
      scratch.x.copy(scratch.v).normalize().negate();
      orient(x.body.globe, scratch.x, x.n);
      x.object.position.copy(x.parent.object.position).add(scratch.v);
    }
  }

  /* Distances are squeezed, so from close to one planet its neighbours would loom absurdly large.
   * Shrink everything outside the visited system to give the sky believable proportions. */
  const systemOf = (object) => object.parent || object;
  function updateProportions(dt) {
    const visiting = focus !== sun && camera.position.distanceTo(focus.position) < systemOf(focus).fullRadius * 26 + focus.view * 2;
    const step = 1 - Math.exp(-dt * 3.2);
    for (const object of objects.solar) {
      const own = systemOf(object) === systemOf(focus);
      const target = !visiting || own ? 1 : object === sun ? 0.16 : 0.07;
      object.shrink += (target - object.shrink) * step;
      object.radius = object.fullRadius * object.shrink;
      if (object.orbitOpacity) object.orbitOpacity.value += ((visiting ? 0.2 : 0.5) - object.orbitOpacity.value) * step;
      if (object === sun) sunBody.set(object.radius, SUN.temp);
      else {
        object.body.globe.parent.scale.setScalar(object.shrink);
        object.body.uniforms.uRadius.value = object.radius;
      }
    }
  }

  function updateSolarView(dt) {
    updateProportions(dt);
    for (const { body, object } of [...planets, ...moons]) {
      body.uniforms.uSunDir.value.copy(object.position).normalize().negate();
      body.uniforms.uCamRel.value.copy(camera.position).sub(object.position);
    }
    for (const x of moons) {
      const near = x.parent.object.shrink > 0.9 && camera.position.distanceTo(x.parent.object.position) < x.parent.body.radius * 26;
      x.near = near;
      x.line.visible = near && showOrbits;
      x.body.group.visible = near;
      if (near) x.body.loadMap();
    }
    for (const s of skyFollowers) s.position.copy(camera.position);
  }

  for (const o of objects.solar) { o.fullRadius = o.radius; o.shrink = 1; }

  // ================================================================ NAVIGATION
  const LEVEL_ORDER = ['galaxy', 'stars', 'solar'];
  const VIEWS = {
    galaxy: { max: 260, near: 0.05, far: 3200, bloom: [0.22, 0.7, 0.9], home: galaxyCentre, homeView: 98, gate: sunInGalaxy, gateDistance: 1.7, dir: new Vector3(-0.5, 0.66, 0.56) },
    stars: { max: 3200, near: 0.002, far: 20000, bloom: [0.45, 0.6, 1.0], home: sunAmongStars, homeView: 24, gate: sunAmongStars, gateDistance: 0.075, dir: new Vector3(-0.9, 0.2, 0.32) },
    solar: { max: 1100, near: 0.02, far: 9000, bloom: [0.5, 0.65, 1.0], home: sun, homeView: 250, gate: null, dir: new Vector3(0.75, 0.42, 0.5) },
  };
  for (const v of Object.values(VIEWS)) v.dir.normalize();

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.5;
  controls.zoomSpeed = 0.9;
  controls.enablePan = false;

  let level = 'galaxy';
  let focus = galaxyCentre;
  let isHome = true;
  let anim = null;
  let showLabels = true, showOrbits = true;
  const lastFocusPosition = new Vector3();

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const offsetNow = () => camera.position.clone().sub(controls.target);

  function placeCamera(target, dir, distance) {
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(dir, distance);
    camera.lookAt(target);
  }

  /** Flies to an object. Resolves with false when the user takes over or another flight starts. */
  function fly(object, { distance, dir, duration = 1.8, easing = ease } = {}) {
    anim?.resolve(false);
    const offset = offsetNow();
    const fromDistance = Math.max(offset.length(), 1e-6);
    const fromDir = offset.divideScalar(fromDistance);
    return new Promise((resolve) => {
      anim = {
        object, resolve, easing,
        fromTarget: controls.target.clone(), fromDir, fromDistance,
        toDir: (dir || fromDir).clone().normalize(), toDistance: distance,
        // Pull back on long trips so the journey stays readable.
        hump: controls.target.distanceTo(object.position) * 0.35,
        start: performance.now(), duration: reducedMotion.matches ? 1 : duration * 1000,
      };
      controls.enabled = false;
    });
  }

  function slerpDirection(a, b, t) {
    const q = new Quaternion().setFromUnitVectors(a, b);
    return a.clone().applyQuaternion(new Quaternion().slerp(q, t)).normalize();
  }

  function stepAnimation(now) {
    const raw = clamp((now - anim.start) / anim.duration, 0, 1);
    const t = anim.easing(raw);
    const target = anim.fromTarget.clone().lerp(anim.object.position, t);
    const base = Math.exp(Math.log(anim.fromDistance) * (1 - t) + Math.log(anim.toDistance) * t);
    placeCamera(target, slerpDirection(anim.fromDir, anim.toDir, t), base + anim.hump * Math.pow(Math.sin(Math.PI * t), 2));
    if (raw >= 1) {
      const { resolve } = anim;
      anim = null;
      controls.enabled = true;
      resolve(true);
    }
  }

  /** Direction from which a body shows a mostly lit face with a visible terminator. */
  function viewingDirection(object) {
    if (level !== 'solar' || object === sun) return offsetNow().normalize();
    const toSun = object.position.clone().normalize().negate();
    const dir = toSun.applyAxisAngle(new Vector3(0, 1, 0), 48 * DEG);
    dir.y += object.data.rings ? 0.34 : 0.2;
    return dir.normalize();
  }

  const fadeCanvas = $('crossfade');
  function switchLevel(next) {
    if (!reducedMotion.matches) {
      // Freeze the outgoing view on top, then let it dissolve.
      composer.render();
      fadeCanvas.width = canvas.width;
      fadeCanvas.height = canvas.height;
      fadeCanvas.getContext('2d').drawImage(canvas, 0, 0);
      fadeCanvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1100, easing: 'ease-out' });
    }
    const dir = offsetNow().normalize();
    if (next === 'solar') dir.applyQuaternion(galToEcl);
    else if (level === 'solar') dir.applyQuaternion(eclToGal);
    level = next;
    renderPass.scene = scenes[next];
    const v = VIEWS[next];
    camera.near = v.near;
    camera.far = v.far;
    camera.updateProjectionMatrix();
    [bloomPass.strength, bloomPass.radius, bloomPass.threshold] = v.bloom;
    buildIndex();
    buildLabels();
    updateScales();
    $('time').hidden = next !== 'solar';
    $('toggle-orbits-label').hidden = next !== 'solar';
    return dir;
  }

  let journey = 0;
  async function goTo(object, { home = false } = {}) {
    const id = ++journey;
    const targetLevel = object.level;
    const from = LEVEL_ORDER.indexOf(level), to = LEVEL_ORDER.indexOf(targetLevel);

    if (to !== from) {
      const v = VIEWS[level];
      if (to > from) {
        await fly(v.gate, { distance: v.gateDistance, duration: 1.7, easing: (t) => t * t * t });
      } else {
        await fly({ position: controls.target.clone() }, { distance: v.max, duration: 1.1, easing: (t) => t * t });
      }
      if (id !== journey) return;
      anim?.resolve(false);
      anim = null;
      const dir = switchLevel(targetLevel);
      const w = VIEWS[targetLevel];
      if (to > from) placeCamera(w.home.position, dir, w.max);
      else placeCamera(w.gate.position, dir, w.gateDistance * 1.5);
    }

    focus = object;
    isHome = home;
    if (level === 'stars') showStarBody(object);
    if (object.body) object.body.loadDetail();
    const v = VIEWS[level];
    controls.minDistance = 0;
    controls.maxDistance = Infinity;
    updatePanel();
    updateCurrent();
    history.replaceState(null, '', `#${home ? { galaxy: 'galaxie', stars: 'etoiles', solar: 'systeme-solaire' }[level] : object.id}`);
    await fly(object, {
      distance: (home ? v.homeView : object.view) * (camera.aspect < 0.8 ? 1.5 : 1),
      dir: home ? v.dir : viewingDirection(object),
      duration: to !== from ? 3.2 : 2.2,
      easing: to !== from ? (t) => 1 - Math.pow(1 - t, 4) : ease,
    });
    if (id !== journey) return;
    controls.minDistance = object.min;
    controls.maxDistance = v.max;
    lastFocusPosition.copy(object.position);
  }
  const goHome = (name) => goTo(VIEWS[name].home, { home: true });

  function changeScale(step) {
    const next = LEVEL_ORDER[LEVEL_ORDER.indexOf(level) + step];
    if (next) goHome(next);
  }

  // Zooming past either end of a scale moves on to the next one.
  const atOuterLimit = () => offsetNow().length() > controls.maxDistance * 0.985;
  const atInnerLimit = () => focus === VIEWS[level].gate && offsetNow().length() < controls.minDistance * 1.03;

  let scrollPush = 0;
  canvas.addEventListener('wheel', (event) => {
    if (anim) return;
    const out = event.deltaY > 0 && atOuterLimit();
    const into = event.deltaY < 0 && atInnerLimit();
    scrollPush = out || into ? scrollPush + 1 : 0;
    if (scrollPush >= 2) {
      scrollPush = 0;
      changeScale(out ? -1 : 1);
    }
  }, { passive: true });

  // Same with a pinch. The change waits for a finger to lift: OrbitControls would otherwise resume
  // the gesture after the flight and make the zoom jump.
  const PINCH_PUSH = 1.25;
  const touches = new Map();
  let pinchStart = 0, pinchStep = 0;
  const resetPinch = () => { pinchStart = pinchStep = 0; };
  const trackTouch = (event) => touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    trackTouch(event);
    resetPinch();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!touches.has(event.pointerId)) return;
    trackTouch(event);
    const out = atOuterLimit();
    if (anim || touches.size !== 2 || !(out || atInnerLimit())) {
      resetPinch();
      return;
    }
    const [a, b] = touches.values();
    const spread = Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1);
    // Only what is pinched once the limit is reached counts.
    pinchStart ||= spread;
    if (out) pinchStep = pinchStart / spread > PINCH_PUSH ? -1 : 0;
    else pinchStep = spread / pinchStart > PINCH_PUSH ? 1 : 0;
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (event) => {
      if (!touches.delete(event.pointerId)) return;
      const step = type === 'pointerup' && !anim ? pinchStep : 0;
      resetPinch();
      if (!step) return;
      pressed = null; // not a tap on an object
      changeScale(step);
    });
  }

  // ================================================================ LABELS AND PICKING
  const labelsEl = $('labels');
  let labels = [];
  function buildLabels() {
    labelsEl.textContent = '';
    labels = objects[level].filter((o) => !o.hidden).sort((a, b) => a.priority - b.priority).map((object) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `label${object.region ? ' region' : ''}`;
      el.textContent = object.name;
      // The index offers the same destinations to keyboard users, in a stable order.
      el.tabIndex = -1;
      el.addEventListener('click', () => goTo(object));
      labelsEl.append(el);
      return { object, el, width: el.offsetWidth, height: el.offsetHeight, x: 0, y: 0, px: 0, onScreen: false };
    });
  }

  // Areas covered by the interface, where a label would be unreadable.
  let uiRects = [];
  function measureInterface() {
    uiRects = ['scales', 'index', 'panel', 'bar'].map((id) => $(id).getBoundingClientRect())
      .filter((r) => r.width > 0).map((r) => [r.left, r.top, r.right, r.bottom]);
  }

  const projected = new Vector3();
  function isOccluded(object) {
    if (level !== 'solar') return false;
    const ray = scratch.v.copy(object.position).sub(camera.position);
    const distance = ray.length();
    ray.divideScalar(distance);
    for (const other of objects.solar) {
      if (other === object || (other.parent && !other.body.group.visible)) continue;
      projected.copy(other.position).sub(camera.position);
      const along = projected.dot(ray);
      if (along > 0 && along < distance && projected.lengthSq() - along * along < other.radius * other.radius) return true;
    }
    return false;
  }

  function updateLabels() {
    const w = window.innerWidth, h = window.innerHeight;
    const focal = h / 2 / Math.tan((camera.fov * DEG) / 2);
    const taken = uiRects.slice();
    for (const label of labels) {
      const { object, el } = label;
      const distance = camera.position.distanceTo(object.position);
      projected.copy(object.position).project(camera);
      label.x = ((projected.x + 1) / 2) * w;
      label.y = ((1 - projected.y) / 2) * h;
      label.px = (object.radius / distance) * focal;
      const inFront = projected.z < 1 && projected.z > -1;
      label.onScreen = inFront && label.x > -40 && label.x < w + 20 && label.y > 0 && label.y < h
        && !(object.parent && !object.body.group.visible) && !isOccluded(object);
      let visible = label.onScreen && showLabels && label.px < 90;
      const left = object.region ? label.x - label.width / 2 : label.x + label.px * 0.75 + 7;
      const top = object.region ? label.y - label.height / 2 : label.y - label.height / 2;
      if (visible) {
        for (const r of taken) {
          if (left < r[2] && left + label.width > r[0] && top < r[3] && top + label.height > r[1]) { visible = false; break; }
        }
      }
      if (visible) {
        taken.push([left, top, left + label.width, top + label.height]);
        el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
      }
      el.classList.toggle('shown', visible);
    }
  }

  function pick(x, y) {
    let best = null, bestScore = Infinity;
    for (const label of labels) {
      if (!label.onScreen || label.object.region) continue;
      const d = Math.hypot(label.x - x, label.y - y);
      if (d < Math.max(label.px, 14) && d - label.px < bestScore) { best = label.object; bestScore = d - label.px; }
    }
    return best;
  }

  let pressed = null;
  canvas.addEventListener('pointerdown', (e) => {
    pressed = { x: e.clientX, y: e.clientY };
    $('index').classList.remove('open');
    $('index-toggle').setAttribute('aria-expanded', 'false');
  });
  canvas.addEventListener('pointerup', (e) => {
    if (pressed && e.button === 0 && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) < 5) {
      const object = pick(e.clientX, e.clientY);
      if (object && (object !== focus || isHome)) goTo(object);
    }
    pressed = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pressed && e.pointerType === 'mouse') canvas.classList.toggle('over-object', Boolean(pick(e.clientX, e.clientY)));
  });

  // ================================================================ INTERFACE
  const scalesEl = $('scales');
  for (const name of LEVEL_ORDER) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.level = name;
    b.append(LEVELS[name].name);
    const extent = document.createElement('span');
    extent.textContent = LEVELS[name].extent;
    b.append(extent);
    b.addEventListener('click', () => goHome(name));
    scalesEl.append(b);
  }
  function updateScales() {
    for (const b of scalesEl.children) b.setAttribute('aria-current', String(b.dataset.level === level));
  }

  const indexEl = $('index');
  function buildIndex() {
    indexEl.textContent = '';
    const groups = new Map();
    for (const o of objects[level]) {
      if (o.hidden || o.parent) continue;
      if (!groups.has(o.group)) groups.set(o.group, []);
      groups.get(o.group).push(o, ...objects[level].filter((c) => c.parent === o));
    }
    for (const [title, list] of groups) {
      const h = document.createElement('h2');
      h.textContent = title;
      indexEl.append(h);
      for (const o of list) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = o.name;
        b.dataset.id = o.id;
        if (o.parent) b.className = 'child';
        b.addEventListener('click', () => {
          indexEl.classList.remove('open');
          $('index-toggle').setAttribute('aria-expanded', 'false');
          goTo(o);
        });
        indexEl.append(b);
      }
    }
    indexEl.scrollTop = 0;
  }
  $('index-toggle').addEventListener('click', () => {
    const open = indexEl.classList.toggle('open');
    $('index-toggle').setAttribute('aria-expanded', String(open));
  });

  function updateCurrent() {
    for (const b of indexEl.querySelectorAll('button')) b.setAttribute('aria-current', String(!isHome && b.dataset.id === focus.id));
    for (const l of labels) l.el.classList.toggle('current', !isHome && l.object === focus);
  }

  const panel = $('panel'), panelBody = $('panel-body');
  function element(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    return e;
  }
  function updatePanel() {
    // The galaxy overview is worth introducing; the other overviews speak for themselves.
    const visible = !isHome || focus === galaxyCentre;
    panel.hidden = !visible;
    if (compact.matches) resize();
    if (!visible) return;
    const { data } = focus;
    panelBody.textContent = '';
    panelBody.append(element('h1', '', focus.name), element('p', 'kind', data.kind));
    if (data.photo) {
      const figure = element('figure');
      const img = element('img');
      img.alt = `Photographie : ${focus.name}`;
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => figure.remove());
      img.src = data.photo;
      figure.append(img, element('figcaption', '', `Image : ${data.credit}`));
      panelBody.append(figure);
    }
    for (const t of data.text) panelBody.append(element('p', '', t));
    if (data.facts) {
      const dl = element('dl');
      for (const [k, v] of data.facts) {
        const row = element('div');
        row.append(element('dt', '', k), element('dd', '', v));
        dl.append(row);
      }
      panelBody.append(dl);
    }
    if (focus.enter) {
      const b = element('button', 'action', focus.enterLabel);
      b.type = 'button';
      const { enter } = focus;
      b.addEventListener('click', () => goHome(enter));
      panelBody.append(b);
    }
    panel.scrollTop = 0;
  }
  $('panel-close').addEventListener('click', () => {
    panel.hidden = true;
    if (compact.matches) resize();
    canvas.focus({ preventScroll: true });
  });

  // Time controls. rate: simulated seconds per real second.
  const SPEEDS = [['Temps réel', 1], ['1 heure/s', 3600], ['1 jour/s', 86400], ['1 semaine/s', 604800], ['1 mois/s', 2629800], ['1 an/s', 31557600]];
  let rate = 3600, paused = false;
  const speedEl = $('time-speed');
  for (const [name, value] of SPEEDS) speedEl.append(new Option(name, value, false, value === rate));
  speedEl.addEventListener('change', () => { rate = Number(speedEl.value); setPaused(false); });
  const ICONS = {
    pause: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/></svg>',
    play: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 2.2v11.6L13.5 8z" fill="currentColor"/></svg>',
  };
  function setPaused(value) {
    paused = value;
    $('time-play').innerHTML = paused ? ICONS.play : ICONS.pause;
    $('time-play').setAttribute('aria-label', paused ? 'Reprendre' : 'Mettre en pause');
  }
  setPaused(false);
  $('time-play').addEventListener('click', () => setPaused(!paused));
  $('time-now').addEventListener('click', () => {
    simTime = Date.now();
    rate = 1;
    speedEl.value = '1';
    setPaused(false);
    syncClocks();
  });

  $('toggle-labels').addEventListener('change', (e) => { showLabels = e.target.checked; });
  $('toggle-orbits').addEventListener('change', (e) => {
    showOrbits = e.target.checked;
    for (const l of orbitLines) l.visible = showOrbits;
  });
  $('credits-open').addEventListener('click', () => $('credits').showModal());

  window.addEventListener('keydown', (e) => {
    if ($('credits').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') goHome(level);
    else if (['1', '2', '3'].includes(e.key) && !/^(SELECT|INPUT)$/.test(e.target.tagName)) goHome(LEVEL_ORDER[e.key - 1]);
    else if (e.key === ' ' && level === 'solar' && (e.target === canvas || e.target === document.body)) { e.preventDefault(); setPaused(!paused); }
  });

  const longDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const shortDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  function lightTime(au) {
    const minutes = au * 8.3168;
    return minutes < 60 ? `${nf(minutes)} min` : `${Math.floor(minutes / 60)} h ${String(Math.round(minutes % 60)).padStart(2, '0')}`;
  }
  function updateReadout() {
    let text = '';
    if (level === 'galaxy') {
      const ly = camera.position.length() * 1000;
      text = `À ${nf(Number(ly.toPrecision(3)))} années-lumière du centre galactique`;
    } else if (level === 'stars') {
      const ly = camera.position.length();
      text = `À ${ly < 10 ? nf(ly, 2) : nf(Number(ly.toPrecision(3)))} ${ly < 2 ? 'année-lumière' : 'années-lumière'} du Soleil`;
    } else {
      const x = planetById.get(focus.parent?.id || focus.id);
      if (x) text = `${x.p.name} : ${nf(x.au, 2)} ua du Soleil, soit ${lightTime(x.au)} à la vitesse de la lumière`;
      $('time-date').textContent = Math.abs(simTime) < 8.6e15 ? (compact.matches ? shortDate : longDate).format(simTime) : '';
    }
    if ($('readout').textContent !== text) $('readout').textContent = text;
  }

  // ================================================================ MAIN LOOP
  let previous = performance.now(), frameCount = 0, slowTime = 0, sampled = 0, startedAt = previous;
  function adaptResolution(dt) {
    // Trade sharpness for smoothness on modest GPUs. Loading hitches are ignored.
    if (dt > 0.25 || performance.now() - startedAt < 4000) return;
    slowTime += dt;
    if (++sampled < 60) return;
    const average = slowTime / sampled;
    slowTime = sampled = 0;
    if (average > 0.03 && pixelRatio > 0.6) {
      pixelRatio = Math.max(0.6, pixelRatio * 0.8);
      resize();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = (now - previous) / 1000;
    previous = now;
    const dt = clamp(elapsed, 0, 0.1);
    uTime.value += dt;

    if (level === 'solar') {
      const dtMs = paused ? 0 : dt * rate * 1000;
      simTime += dtMs;
      updateSolar(dt, dtMs / 86400000);
    }

    if (anim) {
      stepAnimation(now);
      lastFocusPosition.copy(focus.position);
    } else {
      // Ride along with the body being watched.
      const drift = scratch.v.copy(focus.position).sub(lastFocusPosition);
      camera.position.add(drift);
      controls.target.add(drift);
      lastFocusPosition.copy(focus.position);
      controls.update();
    }
    camera.updateMatrixWorld();

    if (level === 'solar') updateSolarView(dt);
    composer.render();
    if (frameCount % 20 === 0) measureInterface();
    updateLabels();
    if (frameCount++ % 6 === 0) updateReadout();
    adaptResolution(elapsed);
  }

  // ================================================================ START
  updateSolar(0, 0);
  {
    const wanted = location.hash.slice(1);
    const home = { galaxie: 'galaxy', etoiles: 'stars', 'systeme-solaire': 'solar' }[wanted];
    const object = home ? VIEWS[home].home : byId.get(wanted) || galaxyCentre;
    placeCamera(galaxyCentre.position, VIEWS.galaxy.dir, 98);
    switchLevel(object.level);
    if (object.level !== 'galaxy') placeCamera(VIEWS[level].home.position, VIEWS[level].dir, VIEWS[level].homeView * 2);
    else placeCamera(galaxyCentre.position, new Vector3(-0.2, 0.95, 0.3).normalize(), 210);
    goTo(object, { home: Boolean(home) || object === galaxyCentre });
  }
  requestAnimationFrame(frame);

  statusEl.textContent = 'Chargement des étoiles et des planètes…';
  const [catalogue] = await Promise.allSettled([
    loadCatalogue(),
    loadTexture(ASSETS.panorama, { mipmaps: false }).then((t) => {
      if (!t) return;
      const sky = removeStars(t);
      for (const p of panoramas) p.material.uniforms.uMap.value = sky;
    }),
    ...planets.filter((x) => !x.p.lazy).map((x) => x.body.loadMap()),
  ]);
  statusEl.textContent = '';
  if (catalogue.status === 'rejected') {
    console.warn('Catalogue stellaire indisponible :', catalogue.reason);
    statusEl.textContent = 'Le catalogue d’étoiles n’a pas pu être chargé : seules les étoiles nommées sont affichées.';
    setTimeout(() => { statusEl.textContent = ''; }, 8000);
  }
})();
