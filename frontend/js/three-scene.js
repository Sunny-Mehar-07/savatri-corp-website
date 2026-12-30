/* ============================================================================
   SAVATRI CORP — Procedural Architectural 3D Twin-Wing Hero Visualization
   Built with Three.js (gracefully falls back to architectural still if unavailable)
   Clearly marked illustrative 3D concept visualization — NOT a final CAD model.
   ============================================================================ */

(function () {
  "use strict";

  const canvas = document.getElementById("heroThreeCanvas");
  const fallbackBg = document.getElementById("heroFallbackBg");
  if (!canvas) return;

  function showFallbackOnly() {
    canvas.style.display = "none";
    if (fallbackBg) {
      fallbackBg.style.backgroundImage =
        "linear-gradient(120deg, rgba(10,24,19,0.72), rgba(10,24,19,0.28)), url('assets/tower-exterior.jpg')";
      fallbackBg.style.backgroundSize = "cover";
      fallbackBg.style.backgroundPosition = "center 42%";
    }
  }

  if (typeof window.THREE === "undefined") {
    showFallbackOnly();
    return;
  }

  const THREE = window.THREE;
  const isMobile = window.matchMedia("(max-width: 768px)").matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch (err) {
    showFallbackOnly();
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !isMobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c1b16);
  scene.fog = new THREE.FogExp2(0x11251e, 0.0155);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 220);

  // Camera spherical orbit state (interactive drag + scroll drift)
  const targetPoint = new THREE.Vector3(2.2, 8.8, 0);
  let targetTheta = 0.62;
  let targetPhi = 1.24;
  let targetRadius = 39;
  let currentTheta = targetTheta;
  let currentPhi = targetPhi;
  let currentRadius = targetRadius;
  let autoRotate = true;
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;
  let scrollProgress = 0;
  let lightingMode = "golden"; // "golden" | "twilight"

  // ---- Lighting ----
  const hemiLight = new THREE.HemisphereLight(0xf3e4c7, 0x162b22, 0.9);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe0b2, 2.35);
  sunLight.position.set(28, 36, 22);
  if (!isMobile) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 95;
    const sc = 26;
    sunLight.shadow.camera.left = -sc;
    sunLight.shadow.camera.right = sc;
    sunLight.shadow.camera.top = sc;
    sunLight.shadow.camera.bottom = -sc;
    sunLight.shadow.bias = -0.0005;
  }
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x6c9a8b, 0.95);
  rimLight.position.set(-28, 18, -22);
  scene.add(rimLight);

  const courtyardGlow = new THREE.PointLight(0xffcb80, 3.2, 28, 1.5);
  courtyardGlow.position.set(0, 3.2, 5.5);
  scene.add(courtyardGlow);

  // ---- Architectural Materials ----
  const matTravertine = new THREE.MeshStandardMaterial({
    color: 0xeae1d0,
    roughness: 0.72,
    metalness: 0.05,
  });
  const matStoneDark = new THREE.MeshStandardMaterial({
    color: 0x222926,
    roughness: 0.58,
    metalness: 0.25,
  });
  const matGold = new THREE.MeshStandardMaterial({
    color: 0xc9a366,
    roughness: 0.28,
    metalness: 0.85,
  });
  const matGlass = new THREE.MeshPhysicalMaterial({
    color: 0x1b3430,
    roughness: 0.14,
    metalness: 0.15,
    transmission: 0.08,
    transparent: true,
    opacity: 0.78,
    reflectivity: 0.8,
  });
  const matBalconyGlass = new THREE.MeshStandardMaterial({
    color: 0x7ba59c,
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.38,
  });
  const matWoodSoffit = new THREE.MeshStandardMaterial({
    color: 0x7c5334,
    roughness: 0.68,
    metalness: 0.05,
  });
  const matWindowWarm = new THREE.MeshStandardMaterial({
    color: 0xffe2ad,
    emissive: 0xffc66e,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const matWindowSoft = new THREE.MeshStandardMaterial({
    color: 0x99b3aa,
    emissive: 0x2d4a41,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  const matLawn = new THREE.MeshStandardMaterial({
    color: 0x1f3d2d,
    roughness: 0.92,
    metalness: 0.02,
  });
  const matWater = new THREE.MeshStandardMaterial({
    color: 0x183c3b,
    roughness: 0.08,
    metalness: 0.78,
  });
  const matFoliage = new THREE.MeshStandardMaterial({
    color: 0x2d5a3b,
    roughness: 0.84,
    metalness: 0.02,
  });
  const matFoliageLight = new THREE.MeshStandardMaterial({
    color: 0x3e6f46,
    roughness: 0.8,
    metalness: 0.02,
  });
  const matTrunk = new THREE.MeshStandardMaterial({
    color: 0x4b3828,
    roughness: 0.9,
  });

  // ---- World Root ----
  const world = new THREE.Group();
  // Shift architecture slightly right so editorial hero headline has clean contrast
  world.position.set(5.2, 0, -1.5);
  scene.add(world);

  // Extended Ground Plane
  const groundGeo = new THREE.CircleGeometry(95, 48);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x0f1f19, roughness: 0.95 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);

  // Architectural Site Podium Plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(28, 0.8, 22), matStoneDark);
  plinth.position.set(0, 0.4, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  world.add(plinth);

  const plinthTrim = new THREE.Mesh(new THREE.BoxGeometry(28.3, 0.14, 22.3), matGold);
  plinthTrim.position.set(0, 0.82, 0);
  world.add(plinthTrim);

  // Landscaped Courtyard Lawn
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(25.5, 0.16, 19.5), matLawn);
  lawn.position.set(0, 0.88, 0);
  lawn.receiveShadow = true;
  world.add(lawn);

  // Reflective Water Feature Pool in front courtyard
  const poolBorder = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.24, 3.8), matTravertine);
  poolBorder.position.set(0, 0.96, 6.2);
  world.add(poolBorder);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(8.1, 3.1), matWater);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 1.1, 6.2);
  world.add(water);

  // Grand Connecting Entrance Podium Pavilion (Lobby)
  const lobbyBase = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.9, 6.8), matStoneDark);
  lobbyBase.position.set(0, 2.25, -0.5);
  lobbyBase.castShadow = true;
  lobbyBase.receiveShadow = true;
  world.add(lobbyBase);

  const lobbyGlass = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.2, 6.95), matWindowWarm);
  lobbyGlass.position.set(0, 2.1, -0.5);
  world.add(lobbyGlass);

  // Double-height lobby canopy with gold fascia
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.28, 8.2), matStoneDark);
  canopy.position.set(0, 3.85, 0.4);
  canopy.castShadow = true;
  world.add(canopy);
  const canopyGold = new THREE.Mesh(new THREE.BoxGeometry(10.72, 0.1, 8.32), matGold);
  canopyGold.position.set(0, 3.96, 0.4);
  world.add(canopyGold);

  // Lobby structural columns
  for (const cx of [-4.2, -1.5, 1.5, 4.2]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.0, 0.32), matGold);
    col.position.set(cx, 2.35, 3.8);
    world.add(col);
  }

  // ---- Helper: Build One Luxury Residential Wing ----
  const warmWindowsList = [];

  function buildResidentialWing(posX, posZ, floors, width, depth, yawOffset) {
    const wing = new THREE.Group();
    wing.position.set(posX, 0.85, posZ);
    wing.rotation.y = yawOffset;

    const floorH = 1.18;
    const totalH = floors * floorH;

    // Podium Stilt Level
    const stilt = new THREE.Mesh(new THREE.BoxGeometry(width - 0.5, 2.1, depth - 0.5), matStoneDark);
    stilt.position.y = 1.05;
    stilt.castShadow = true;
    wing.add(stilt);

    const startY = 2.1;

    // Core Tower Mass
    const core = new THREE.Mesh(new THREE.BoxGeometry(width - 0.8, totalH, depth - 0.8), matTravertine);
    core.position.y = startY + totalH / 2;
    core.castShadow = true;
    core.receiveShadow = true;
    wing.add(core);

    // Recessed Dark Glazed Core Bands + Warm Illuminated Residences
    for (let f = 0; f < floors; f++) {
      const fy = startY + f * floorH;

      // Floor slab ledge (creates crisp horizontal architectural lines)
      const slab = new THREE.Mesh(new THREE.BoxGeometry(width + 0.55, 0.16, depth + 0.55), matTravertine);
      slab.position.y = fy + 0.08;
      slab.castShadow = true;
      slab.receiveShadow = true;
      wing.add(slab);

      // Champagne gold accent trim every 2nd floor
      if (f % 2 === 0 || f === floors - 1) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.62, 0.055, depth + 0.62), matGold);
        trim.position.y = fy + 0.16;
        wing.add(trim);
      }

      // Balcony Glass Balustrades (front & back)
      const railFront = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.34, 0.05), matBalconyGlass);
      railFront.position.set(0, fy + 0.34, depth / 2 + 0.24);
      wing.add(railFront);

      const railBack = railFront.clone();
      railBack.position.z = -(depth / 2 + 0.24);
      wing.add(railBack);

      // Corner Three-Side-Open Side Balcony Railings
      const railLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, depth * 0.56), matBalconyGlass);
      railLeft.position.set(-(width / 2 + 0.24), fy + 0.34, 0.6);
      wing.add(railLeft);
      const railRight = railLeft.clone();
      railRight.position.x = width / 2 + 0.24;
      wing.add(railRight);

      // Warm Wood Soffit under projecting front balcony
      const soffit = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.04, 0.85), matWoodSoffit);
      soffit.position.set(0, fy + floorH - 0.02, depth / 2 - 0.06);
      wing.add(soffit);

      // Windows around front & back facade (alternating warm interior glow for realism!)
      for (let w = -1; w <= 1; w++) {
        const seed = Math.sin((f + 1) * 12.9898 + (w + 2) * 78.233 + posX * 4.1);
        const isWarm = seed > 0.08;
        const winMat = isWarm ? matWindowWarm : matWindowSoft;
        if (isWarm) warmWindowsList.push(winMat);

        const winFront = new THREE.Mesh(new THREE.BoxGeometry(width * 0.24, 0.72, 0.08), winMat);
        winFront.position.set(w * (width * 0.28), fy + 0.56, depth / 2 - 0.36);
        wing.add(winFront);

        const winBack = new THREE.Mesh(new THREE.BoxGeometry(width * 0.24, 0.72, 0.08), (f + w) % 2 === 0 ? matWindowWarm : matWindowSoft);
        winBack.position.set(w * (width * 0.28), fy + 0.56, -(depth / 2 - 0.36));
        wing.add(winBack);
      }

      // Subtle alternating balcony planter greenery boxes
      if (f % 3 === 1) {
        const bush = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.32), f % 2 === 0 ? matFoliage : matFoliageLight);
        bush.position.set((f % 6 === 1 ? -1 : 1) * (width * 0.32), fy + 0.28, depth / 2 + 0.14);
        wing.add(bush);
      }
    }

    // Vertical Travertine Architectural Fins (signature modern luxury rhythm)
    for (const fx of [-width / 2 - 0.02, -width * 0.16, width * 0.16, width / 2 + 0.02]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.28, totalH + 0.8, 0.75), matTravertine);
      fin.position.set(fx, startY + totalH / 2 + 0.2, depth / 2 - 0.12);
      fin.castShadow = true;
      wing.add(fin);

      const finBack = fin.clone();
      finBack.position.z = -(depth / 2 - 0.12);
      wing.add(finBack);
    }

    // Vertical Champagne Gold Crown Strips on side edges
    const edgeGoldL = new THREE.Mesh(new THREE.BoxGeometry(0.12, totalH + 1.0, 0.12), matGold);
    edgeGoldL.position.set(-width / 2 - 0.24, startY + totalH / 2 + 0.3, depth / 2 + 0.22);
    wing.add(edgeGoldL);
    const edgeGoldR = edgeGoldL.clone();
    edgeGoldR.position.x = width / 2 + 0.24;
    wing.add(edgeGoldR);

    // Rooftop Parapet Crown + Rooftop Gazebo Pergola
    const roofY = startY + totalH;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(width + 0.85, 0.45, depth + 0.85), matStoneDark);
    crown.position.y = roofY + 0.28;
    wing.add(crown);

    const crownGold = new THREE.Mesh(new THREE.BoxGeometry(width + 0.92, 0.12, depth + 0.92), matGold);
    crownGold.position.y = roofY + 0.54;
    wing.add(crownGold);

    // Rooftop Gazebo Pergola
    const pergola = new THREE.Group();
    pergola.position.set(0, roofY + 0.55, 0);
    const pRoof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.62, 0.16, depth * 0.52), matStoneDark);
    pRoof.position.y = 1.45;
    pergola.add(pRoof);
    const pGlow = new THREE.Mesh(new THREE.BoxGeometry(width * 0.54, 0.08, depth * 0.44), matWindowWarm);
    pGlow.position.y = 1.35;
    pergola.add(pGlow);
    for (const px of [-width * 0.26, width * 0.26]) {
      for (const pz of [-depth * 0.2, depth * 0.2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.14), matGold);
        post.position.set(px, 0.72, pz);
        pergola.add(post);
      }
    }
    wing.add(pergola);

    return wing;
  }

  // Two signature residential wings (Wing A & Wing B)
  const wingA = buildResidentialWing(-6.8, -0.6, 13, 7.6, 6.2, 0.08);
  const wingB = buildResidentialWing(6.6, -1.6, 13, 7.6, 6.2, -0.08);
  world.add(wingA);
  world.add(wingB);

  // ---- Landscaped Architectural Trees ----
  function addTree(x, z, scale) {
    const g = new THREE.Group();
    g.position.set(x, 0.95, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * scale, 0.16 * scale, 1.7 * scale, 7), matTrunk);
    trunk.position.y = 0.85 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    const crown1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95 * scale, 1), matFoliage);
    crown1.position.set(0, 2.0 * scale, 0);
    crown1.scale.set(1.15, 0.82, 1.15);
    crown1.castShadow = true;
    g.add(crown1);

    const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68 * scale, 1), matFoliageLight);
    crown2.position.set(0.45 * scale, 1.75 * scale, 0.28 * scale);
    g.add(crown2);
    world.add(g);
  }

  const treeCoords = [
    [-11.2, 5.2, 1.05], [-9.2, 7.2, 0.85], [10.8, 4.8, 1.1],
    [8.8, 7.1, 0.82], [-11.5, -5.8, 1.15], [11.6, -6.2, 1.05],
    [-3.2, 7.6, 0.72], [3.5, 7.6, 0.74], [0, -7.8, 1.2],
  ];
  treeCoords.forEach(([x, z, s]) => addTree(x, z, s));

  // Ambient floating golden light motes (depth & luxury atmosphere)
  const particleCount = isMobile ? 60 : 140;
  const particlePositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    particlePositions[i * 3] = (Math.random() - 0.5) * 44;
    particlePositions[i * 3 + 1] = 2 + Math.random() * 24;
    particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 34;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0xd8b982,
    size: isMobile ? 0.14 : 0.18,
    transparent: true,
    opacity: 0.48,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  world.add(particles);

  // ---- Subtle Distant Skyline Blocks for Urban Context ----
  const skylineMat = new THREE.MeshStandardMaterial({ color: 0x11241d, roughness: 0.9 });
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const dist = 34 + (i % 3) * 7;
    const h = 4 + (i % 5) * 2.4;
    const block = new THREE.Mesh(new THREE.BoxGeometry(5.5, h, 4.5), skylineMat);
    block.position.set(Math.cos(angle) * dist, h / 2, Math.sin(angle) * dist);
    block.rotation.y = angle;
    world.add(block);
  }

  // ---- Resize Handler ----
  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(rect.width, 300);
    const h = Math.max(rect.height, 400);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);

  // ---- Pointer Drag Orbit Controls ----
  function onPointerDown(e) {
    isDragging = true;
    autoRotate = false;
    lastX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
    lastY = e.clientY || (e.touches && e.touches[0].clientY) || 0;
  }
  function onPointerMove(e) {
    if (!isDragging) return;
    const cx = e.clientX || (e.touches && e.touches[0].clientX) || 0;
    const cy = e.clientY || (e.touches && e.touches[0].clientY) || 0;
    const dx = cx - lastX;
    const dy = cy - lastY;
    lastX = cx;
    lastY = cy;
    targetTheta -= dx * 0.0065;
    targetPhi = Math.max(0.55, Math.min(1.42, targetPhi - dy * 0.0045));
  }
  function onPointerUp() {
    isDragging = false;
  }

  canvas.addEventListener("mousedown", onPointerDown);
  window.addEventListener("mousemove", onPointerMove);
  window.addEventListener("mouseup", onPointerUp);
  canvas.addEventListener("touchstart", onPointerDown, { passive: true });
  window.addEventListener("touchmove", onPointerMove, { passive: true });
  window.addEventListener("touchend", onPointerUp);

  // ---- Scroll-linked Perspective Shift ----
  window.addEventListener(
    "scroll",
    () => {
      const hero = document.getElementById("home");
      if (!hero) return;
      const h = hero.offsetHeight || 700;
      scrollProgress = Math.max(0, Math.min(1, window.scrollY / h));
    },
    { passive: true }
  );

  // ---- Scene Preset Buttons ----
  document.querySelectorAll("[data-scene-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-scene-view]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const view = btn.dataset.sceneView;
      autoRotate = false;
      if (view === "hero") {
        targetTheta = 0.62;
        targetPhi = 1.24;
        targetRadius = 39;
        autoRotate = true;
      } else if (view === "courtyard") {
        targetTheta = 0.05;
        targetPhi = 1.38;
        targetRadius = 29;
      } else if (view === "aerial") {
        targetTheta = 0.85;
        targetPhi = 0.72;
        targetRadius = 42;
      }
    });
  });

  const moodBtn = document.getElementById("sceneMoodBtn");
  if (moodBtn) {
    moodBtn.addEventListener("click", () => {
      if (lightingMode === "golden") {
        lightingMode = "twilight";
        scene.background.setHex(0x071014);
        scene.fog.color.setHex(0x0a161c);
        sunLight.color.setHex(0x7ca2c9);
        sunLight.intensity = 1.15;
        hemiLight.intensity = 0.52;
        matWindowWarm.emissiveIntensity = 1.65;
        courtyardGlow.intensity = 5.4;
        moodBtn.textContent = "Golden Hour";
      } else {
        lightingMode = "golden";
        scene.background.setHex(0x0c1b16);
        scene.fog.color.setHex(0x11251e);
        sunLight.color.setHex(0xffe0b2);
        sunLight.intensity = 2.35;
        hemiLight.intensity = 0.9;
        matWindowWarm.emissiveIntensity = 0.9;
        courtyardGlow.intensity = 3.2;
        moodBtn.textContent = "Twilight View";
      }
    });
  }

  // ---- Render Loop (paused when scrolled far away for battery efficiency) ----
  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    if (scrollProgress >= 0.99 && !isDragging) return;

    const elapsed = clock.getElapsedTime();
    if (autoRotate) {
      targetTheta = 0.62 + Math.sin(elapsed * 0.14) * 0.34;
    }

    const scrollTheta = targetTheta + scrollProgress * 0.32;
    const scrollPhi = Math.max(0.55, targetPhi - scrollProgress * 0.16);
    const scrollRadius = targetRadius + scrollProgress * 7;

    currentTheta += (scrollTheta - currentTheta) * 0.055;
    currentPhi += (scrollPhi - currentPhi) * 0.055;
    currentRadius += (scrollRadius - currentRadius) * 0.055;

    const camX = targetPoint.x + currentRadius * Math.sin(currentPhi) * Math.sin(currentTheta);
    const camY = targetPoint.y + currentRadius * Math.cos(currentPhi);
    const camZ = targetPoint.z + currentRadius * Math.sin(currentPhi) * Math.cos(currentTheta);

    camera.position.set(camX, camY, camZ);
    camera.lookAt(targetPoint.x - 1.2, targetPoint.y - scrollProgress * 1.4, targetPoint.z);

    particles.rotation.y = elapsed * 0.018;
    renderer.render(scene, camera);
  }
  animate();
})();
