import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { flights, ships, gpsZones, noFlyZones, outages, events } from './data.js';

const R = 2.45;
const ACCENT = 0x68f7d2;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

function latLon(lat, lon, radius = R) {
  const phi = (90 - lat) * Math.PI / 180;
  const theta = (lon + 180) * Math.PI / 180;
  return new THREE.Vector3(-radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta));
}

function seededRandom(seed = 90210) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export async function createGlobe(container, onEventSelect) {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setClearColor(0x030607, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.05, 120);
  camera.position.set(0.2, 0.55, 11.0);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.minDistance = 3.6;
  controls.maxDistance = 14;
  controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.autoRotateSpeed = 0.24;
  controls.rotateSpeed = 0.48;
  controls.zoomSpeed = 0.7;

  const globe = new THREE.Group();
  globe.rotation.z = -0.12;
  globe.rotation.y = Math.PI * 0.88;
  scene.add(globe);
  const layerGroups = {};
  ['flights', 'gps', 'satellites', 'ships', 'nofly', 'outages', 'events'].forEach(id => {
    const group = new THREE.Group();
    group.name = id;
    layerGroups[id] = group;
    globe.add(group);
  });

  const texture = await new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}textures/earth_atmos_2048.jpg`);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const earthUniforms = { earthMap: { value: texture }, nightMode: { value: 0 } };
  const earthMaterial = new THREE.ShaderMaterial({
    uniforms: earthUniforms,
    vertexShader: `
      varying vec2 vUv; varying vec3 vNormalW; varying vec3 vPositionW;
      void main() {
        vUv = uv;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vPositionW = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform sampler2D earthMap; uniform float nightMode;
      varying vec2 vUv; varying vec3 vNormalW; varying vec3 vPositionW;
      void main() {
        vec3 tex = texture2D(earthMap, vUv).rgb;
        vec3 lightDir = normalize(vec3(-0.12, 0.28, 1.0));
        float light = max(dot(normalize(vNormalW), lightDir), 0.0);
        vec3 color = tex * (0.24 + light * 1.42);
        float gray = dot(tex, vec3(0.299, 0.587, 0.114));
        vec3 thermal = mix(vec3(gray * 0.24, gray * 0.38, gray * 0.37), vec3(gray * 0.82, gray * 1.18, gray * 0.94), light);
        thermal += vec3(0.0, 0.13, 0.08) * pow(gray, 3.0);
        color = mix(color, thermal, nightMode);
        vec3 viewDir = normalize(cameraPosition - vPositionW);
        float rim = pow(1.0 - max(dot(viewDir, normalize(vNormalW)), 0.0), 3.0);
        color += vec3(0.08, 0.42, 0.34) * rim * 0.28;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), earthMaterial));

  const atmosphereMaterial = new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { intensity: { value: 0.65 }, nightMode: { value: 0 } },
    vertexShader: `varying vec3 vNormal; varying vec3 vWorld; void main(){ vNormal=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vWorld=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float intensity; uniform float nightMode; varying vec3 vNormal; varying vec3 vWorld; void main(){ vec3 v=normalize(cameraPosition-vWorld); float glow=pow(0.72-dot(vNormal,v),3.6); vec3 c=mix(vec3(0.09,0.48,0.40),vec3(0.28,0.75,0.56),nightMode); gl_FragColor=vec4(c, glow*intensity*0.42); }`,
  });
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(R * 1.075, 72, 48), atmosphereMaterial);
  globe.add(atmosphere);

  const gridMaterial = new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.075, depthWrite: false });
  const grid = new THREE.Group();
  for (let lat = -60; lat <= 60; lat += 30) {
    const points = [];
    for (let lon = -180; lon <= 180; lon += 3) points.push(latLon(lat, lon, R + 0.006));
    grid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), gridMaterial));
  }
  for (let lon = -180; lon < 180; lon += 30) {
    const points = [];
    for (let lat = -90; lat <= 90; lat += 3) points.push(latLon(lat, lon, R + 0.006));
    grid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), gridMaterial));
  }
  globe.add(grid);

  const random = seededRandom();
  const starPositions = [];
  for (let i = 0; i < 1200; i++) {
    const radius = 25 + random() * 45;
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(2 * random() - 1);
    starPositions.push(radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta));
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0x85b8ae, size: 0.035, transparent: true, opacity: 0.55, sizeAttenuation: true }));
  scene.add(stars);

  const flightCurves = [];
  flights.forEach((route, index) => {
    const [aLat, aLon, bLat, bLon] = route;
    const start = latLon(aLat, aLon, R + 0.025);
    const end = latLon(bLat, bLon, R + 0.025);
    const mid = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(R + 0.35 + start.distanceTo(end) * 0.17);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    flightCurves.push(curve);
    const geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(80));
    const material = new THREE.LineBasicMaterial({ color: index % 3 === 0 ? 0x87ffe1 : 0x42bba8, transparent: true, opacity: 0.5 });
    layerGroups.flights.add(new THREE.Line(geometry, material));
    const plane = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), new THREE.MeshBasicMaterial({ color: 0xc8fff2 }));
    plane.userData.curveIndex = index;
    layerGroups.flights.add(plane);
  });

  gpsZones.forEach(([lat, lon, size], index) => {
    const group = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: 0xff923d, transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(size, 48), material);
    group.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(size * 0.78, size * 0.81, 48), new THREE.MeshBasicMaterial({ color: 0xffbb61, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false }));
    group.add(ring);
    group.position.copy(latLon(lat, lon, R + 0.018));
    group.quaternion.setFromUnitVectors(Z_AXIS, group.position.clone().normalize());
    group.userData.phase = index;
    layerGroups.gps.add(group);
  });

  const satelliteOrbits = [];
  for (let i = 0; i < 5; i++) {
    const orbit = new THREE.Group();
    const orbitRadius = R + 0.42 + i * 0.08;
    const points = [];
    for (let j = 0; j <= 128; j++) {
      const a = j / 128 * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(a) * orbitRadius, Math.sin(a) * orbitRadius, 0));
    }
    orbit.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x76aef5, transparent: true, opacity: 0.2 })));
    const satellite = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), new THREE.MeshBasicMaterial({ color: 0xa4ccff }));
    orbit.add(satellite);
    orbit.rotation.set(i * 0.42, i * 0.68, i * 0.28);
    orbit.userData = { radius: orbitRadius, phase: i * 1.3, satellite };
    satelliteOrbits.push(orbit);
    layerGroups.satellites.add(orbit);
  }

  ships.forEach(([lat, lon], index) => {
    const ship = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.026), new THREE.MeshBasicMaterial({ color: index % 4 === 0 ? 0xb2f4ff : 0x3accea }));
    ship.position.copy(latLon(lat, lon, R + 0.035));
    ship.userData.phase = index * 0.7;
    layerGroups.ships.add(ship);
  });

  noFlyZones.forEach(([lat, lon, size]) => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.CircleGeometry(size, 6), new THREE.MeshBasicMaterial({ color: 0xff3f55, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })));
    group.add(new THREE.Mesh(new THREE.RingGeometry(size * 0.94, size, 6), new THREE.MeshBasicMaterial({ color: 0xff6678, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })));
    group.position.copy(latLon(lat, lon, R + 0.022));
    group.quaternion.setFromUnitVectors(Z_AXIS, group.position.clone().normalize());
    layerGroups.nofly.add(group);
  });

  outages.forEach(([lat, lon], index) => {
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: 0xc395ff, transparent: true, opacity: 0.9 }));
    marker.position.copy(latLon(lat, lon, R + 0.075));
    marker.userData.phase = index * 0.5;
    layerGroups.outages.add(marker);
  });

  const eventMarkers = new Map();
  events.forEach(event => {
    const group = new THREE.Group();
    const color = event.level === '高优先级' ? 0xff6474 : event.level === '中优先级' ? 0xf4c76a : ACCENT;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), new THREE.MeshBasicMaterial({ color, depthTest: false }));
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.09, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthTest: false }));
    halo.quaternion.setFromUnitVectors(Z_AXIS, latLon(event.lat, event.lon).normalize());
    group.add(core, halo);
    group.position.copy(latLon(event.lat, event.lon, R + 0.09));
    group.traverse(child => { child.userData.eventId = event.id; child.renderOrder = 5; });
    group.userData.event = event;
    eventMarkers.set(event.id, group);
    layerGroups.events.add(group);
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerStart = { x: 0, y: 0 };
  renderer.domElement.addEventListener('pointerdown', e => { pointerStart = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - pointerStart.x, e.clientY - pointerStart.y) > 5) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(layerGroups.events.children, true).find(item => item.object.visible && item.object.userData.eventId);
    if (hit) {
      const marker = eventMarkers.get(hit.object.userData.eventId);
      if (marker?.visible) onEventSelect(marker.userData.event);
    }
  });

  let targetCamera = null;
  let targetLook = null;
  let lastTime = performance.now();
  let elapsed = 0;
  let frameCount = 0;
  let fps = 60;
  let lastFpsTime = performance.now();
  const clock = new THREE.Clock();

  function animate() {
    const delta = Math.min(clock.getDelta(), 0.05);
    elapsed += delta;
    if (targetCamera) {
      camera.position.lerp(targetCamera, 0.065);
      controls.target.lerp(targetLook, 0.065);
      if (camera.position.distanceTo(targetCamera) < 0.025) { camera.position.copy(targetCamera); targetCamera = null; }
    }
    layerGroups.flights.children.forEach(child => {
      if (child.userData.curveIndex !== undefined) {
        const index = child.userData.curveIndex;
        child.position.copy(flightCurves[index].getPoint((elapsed * 0.025 + index * 0.11) % 1));
      }
    });
    satelliteOrbits.forEach((orbit, i) => {
      const a = elapsed * (0.08 + i * 0.012) + orbit.userData.phase;
      orbit.userData.satellite.position.set(Math.cos(a) * orbit.userData.radius, Math.sin(a) * orbit.userData.radius, 0);
    });
    layerGroups.gps.children.forEach((group, i) => {
      const s = 1 + Math.sin(elapsed * 1.4 + i) * 0.06;
      group.scale.setScalar(s);
    });
    layerGroups.outages.children.forEach((marker, i) => { marker.rotation.y = elapsed * 1.2 + i; });
    eventMarkers.forEach((marker, id) => {
      const s = 1 + Math.sin(elapsed * 2.1 + id) * 0.14;
      marker.children[1].scale.setScalar(s);
    });
    controls.update();
    renderer.render(scene, camera);
    frameCount++;
    const now = performance.now();
    if (now - lastFpsTime > 1000) {
      fps = Math.round(frameCount * 1000 / (now - lastFpsTime));
      frameCount = 0; lastFpsTime = now;
    }
    lastTime = now;
  }
  renderer.setAnimationLoop(animate);

  window.addEventListener('resize', () => {
    const width = container.clientWidth, height = container.clientHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  });

  document.getElementById('scene-fallback')?.remove();
  return {
    setLayer(id, visible) { if (layerGroups[id]) layerGroups[id].visible = visible; },
    setView(view) {
      controls.autoRotate = view === 'space' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      targetLook = new THREE.Vector3(0, 0, 0);
      globe.updateMatrixWorld(true);
      targetCamera = view === 'near'
        ? latLon(28, 108, 4.35).applyMatrix4(globe.matrixWorld).normalize().multiplyScalar(4.35)
        : new THREE.Vector3(0.2, 0.55, 11.0);
    },
    setMode(mode) {
      const value = mode === 'night' ? 1 : 0;
      earthUniforms.nightMode.value = value;
      atmosphereMaterial.uniforms.nightMode.value = value;
      gridMaterial.opacity = mode === 'night' ? 0.13 : 0.075;
    },
    setVisual({ glow, sharp, hue }) {
      atmosphereMaterial.uniforms.intensity.value = glow / 100;
      container.style.filter = `contrast(${0.82 + sharp / 100 * 0.55}) saturate(${0.72 + sharp / 100 * 0.55}) hue-rotate(${hue}deg)`;
    },
    setTimeline(progress) {
      events.forEach(event => { eventMarkers.get(event.id).visible = event.offset <= progress; });
    },
    focusEvent(event) {
      controls.autoRotate = false;
      targetLook = new THREE.Vector3(0, 0, 0);
      globe.updateMatrixWorld(true);
      targetCamera = latLon(event.lat, event.lon, 5.1).applyMatrix4(globe.matrixWorld).normalize().multiplyScalar(5.1);
    },
    getStats() {
      const direction = camera.position.clone().normalize();
      const lat = 90 - Math.acos(THREE.MathUtils.clamp(direction.y, -1, 1)) * 180 / Math.PI;
      const lon = Math.atan2(direction.z, -direction.x) * 180 / Math.PI - 180;
      return { fps, calls: renderer.info.render.calls, lat, lon: ((lon + 540) % 360) - 180, triangles: renderer.info.render.triangles, elapsed, delta: performance.now() - lastTime };
    },
    pauseAutoRotate(paused) { controls.autoRotate = !paused; },
  };
}
