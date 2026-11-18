import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CrystallizationState, CrystallizationSolute } from '../../types/crystallization';
import { SOLUTE_PROFILES } from '../../services/crystallizationChemistry';
import { subscribeCanvasVisibility } from '../../services/canvasVisibility';
import {
  createRigPlacementAnimator,
  isSlotLivePreviewed,
  isSlotSettling,
} from '../../services/rigPlacementAnimator';

export type CrystallizationCameraPreset = 'overview' | 'beaker' | 'buchner' | 'watch_glass';

interface ThreeCrystallizationCanvasProps {
  state: CrystallizationState;
  stagedIds?: string[];
  onBeakerAnchorUpdate?: (anchor: { x: number; y: number; visible: boolean }) => void;
}

// Reusable scratch math objects (zero GC churn inside animation loop)
const _beakerWorldPos = new THREE.Vector3();
const _screenPos = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export const ThreeCrystallizationCanvas: React.FC<ThreeCrystallizationCanvasProps> = ({
  state,
  stagedIds,
  onBeakerAnchorUpdate,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<CrystallizationState>(state);
  stateRef.current = state;

  const stagedIdsRef = useRef<string[] | undefined>(stagedIds);
  stagedIdsRef.current = stagedIds;

  const anchorCallbackRef = useRef(onBeakerAnchorUpdate);
  anchorCallbackRef.current = onBeakerAnchorUpdate;

  const [activePreset, setActivePreset] = useState<CrystallizationCameraPreset | null>('overview');
  const cameraGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(0.1, 2.3, 5.2),
    target: new THREE.Vector3(0.1, 1.05, 0.0),
    active: false,
  });

  const handleSelectCameraPreset = useCallback((preset: CrystallizationCameraPreset) => {
    const goal = cameraGoalRef.current;
    const isIceBath = stateRef.current.isIceBathMounted;
    if (preset === 'overview') {
      goal.pos.set(0.1, 2.3, 5.2);
      goal.target.set(0.1, 1.05, 0.0);
    } else if (preset === 'beaker') {
      const targetY = isIceBath ? 0.72 : 1.18;
      goal.pos.set(-0.32, targetY + 0.56, 2.08);
      goal.target.set(-0.78, targetY, 0.0);
    } else if (preset === 'buchner') {
      goal.pos.set(0.68, 2.08, 1.62);
      goal.target.set(1.15, 1.16, 0.0);
    } else if (preset === 'watch_glass') {
      goal.pos.set(0.26, 0.92, 2.05);
      goal.target.set(0.26, 0.12, 0.86);
    }
    goal.active = true;
    setActivePreset(preset);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL (SwiftShader / llvmpipe / WARP) for adaptive render pacing
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 1. Scene, Camera, Renderer Setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd7d2c3); // Warm neutral laboratory wall matching Salt Analysis & Titration

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0.1, 2.3, 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 - 0.02; // Prevent camera from going beneath floor plane
    controls.minDistance = 1.15;
    controls.maxDistance = 8.5;
    controls.target.set(0.1, 1.05, 0.0);
    const handleControlsStart = () => {
      cameraGoalRef.current.active = false;
      setActivePreset(null);
    };
    controls.addEventListener('start', handleControlsStart);

    // 2. Multi-Point Studio Lighting Rig (Crisp laboratory contrast matching Salt Analysis)
    const ambientLight = new THREE.AmbientLight(0xfffbf2, 0.88);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(3.5, 7.0, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.left = -3.2;
    keyLight.shadow.camera.right = 3.2;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -3.2;
    keyLight.shadow.camera.near = 1.0;
    keyLight.shadow.camera.far = 16.0;
    keyLight.shadow.bias = -0.0003;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0e7ff, 0.5);
    fillLight.position.set(-4.5, 4.5, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.55);
    rimLight.position.set(0.0, 5.0, -4.5);
    scene.add(rimLight);

    // 3. Laboratory Tabletop (Refined Dark Epoxy Resin Benchtop with Beveled Front Edge)
    const tableGeo = new THREE.BoxGeometry(14, 0.5, 9);
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0x34363d,
      roughness: 0.55,
      metalness: 0.18,
    });
    const tableMesh = new THREE.Mesh(tableGeo, tableMat);
    tableMesh.position.set(0, -0.25, 0); // Top surface flush at y = 0.0
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    // Subtle front edge safety rim
    const tableEdge = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.03, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x4b4e57, roughness: 0.4 })
    );
    tableEdge.position.set(0, 0.005, 4.47);
    scene.add(tableEdge);

    // Common Base Materials
    const castIronMat = new THREE.MeshStandardMaterial({
      color: 0x1f2329,
      roughness: 0.68,
      metalness: 0.4,
    });

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xcfd4dc,
      roughness: 0.22,
      metalness: 0.88,
    });

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.32,
      metalness: 0.82,
    });

    // Glassware Front Material (Crystal-clear borosilicate, depthWrite: false prevents occluding inner fluid)
    const glassFrontMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      roughness: 0.02,
      metalness: 0.02,
      ior: 1.48,
      clearcoat: 0.6,
      clearcoatRoughness: 0.04,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    // Glassware Back Material (adds realistic internal refractive depth)
    const glassBackMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.08,
      roughness: 0.05,
      metalness: 0.02,
      depthWrite: false,
      side: THREE.BackSide,
    });

    // 4. HEATING STATION (Left: Tripod, Wire Gauze, Bunsen Burner, Beaker)
    const heatingStationX = -0.78;

    // 4a. Bunsen Burner Assembly
    const burnerGroup = new THREE.Group();
    burnerGroup.position.set(heatingStationX, 0.0, 0.0);
    scene.add(burnerGroup);

    // Heavy Cast Iron Hexagonal Base
    const burnerBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.27, 0.06, 6),
      castIronMat
    );
    burnerBase.position.set(0, 0.03, 0);
    burnerBase.castShadow = true;
    burnerBase.receiveShadow = true;
    burnerGroup.add(burnerBase);

    // Gas inlet horizontal spigot tube
    const gasSpigot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.14, 12),
      brassMat
    );
    gasSpigot.rotation.z = Math.PI / 2;
    gasSpigot.position.set(-0.16, 0.035, 0);
    burnerGroup.add(gasSpigot);

    // Flexible rubber gas tubing leading to back of bench
    const gasHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.23, 0.035, 0),
      new THREE.Vector3(-0.45, 0.02, -0.2),
      new THREE.Vector3(-0.75, 0.012, -0.65),
      new THREE.Vector3(-1.1, 0.012, -1.2),
    ]);
    const gasHose = new THREE.Mesh(
      new THREE.TubeGeometry(gasHoseCurve, 16, 0.012, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
    );
    burnerGroup.add(gasHose);

    // Needle valve knurled brass knob
    const needleValve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.025, 16),
      brassMat
    );
    needleValve.position.set(0.08, 0.035, 0.12);
    burnerGroup.add(needleValve);

    // Polished Chrome Burner Barrel
    const burnerBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.58, 20),
      steelMat
    );
    burnerBarrel.position.set(0, 0.06 + 0.29, 0);
    burnerBarrel.castShadow = true;
    burnerGroup.add(burnerBarrel);

    // Brass Air Regulator Collar
    const airCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.08, 20),
      brassMat
    );
    airCollar.position.set(0, 0.14, 0);
    burnerGroup.add(airCollar);

    // Flame Group
    const flameGroup = new THREE.Group();
    flameGroup.position.set(0, 0.06 + 0.58, 0);
    burnerGroup.add(flameGroup);

    // Outer flame envelope
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });
    const flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.32, 16), flameMat);
    flameMesh.position.set(0, 0.16, 0);
    flameGroup.add(flameMesh);

    // Inner bright reducing cone
    const innerCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.035, 0.16, 16),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      })
    );
    innerCone.position.set(0, 0.08, 0);
    flameGroup.add(innerCone);

    // Flame Point Light
    const flameLight = new THREE.PointLight(0x38bdf8, 1.4, 3.0);
    flameLight.position.set(0, 0.18, 0);
    flameGroup.add(flameLight);

    // 4b. Laboratory Cast-Iron Tripod Stand
    const tripodGroup = new THREE.Group();
    tripodGroup.position.set(heatingStationX, 0.0, 0.0);
    scene.add(tripodGroup);

    const tripodHeight = 0.98;
    const tripodRingRadius = 0.45;
    const tripodRingThickness = 0.038;

    const ringOuterGeo = new THREE.CylinderGeometry(
      tripodRingRadius,
      tripodRingRadius,
      tripodRingThickness,
      32,
      1,
      false
    );
    const tripodRingMesh = new THREE.Mesh(ringOuterGeo, castIronMat);
    tripodRingMesh.position.set(0, tripodHeight, 0);
    tripodRingMesh.castShadow = true;
    tripodGroup.add(tripodRingMesh);

    const ringInnerRim = new THREE.Mesh(
      new THREE.TorusGeometry(tripodRingRadius - 0.06, 0.016, 12, 32),
      castIronMat
    );
    ringInnerRim.rotation.x = Math.PI / 2;
    ringInnerRim.position.set(0, tripodHeight, 0);
    tripodGroup.add(ringInnerRim);

    const legSpreadRadius = 0.58;
    const legSocketGeo = new THREE.CylinderGeometry(0.028, 0.024, 0.05, 12);
    const legFootGeo = new THREE.CylinderGeometry(0.035, 0.04, 0.02, 16);
    for (let l = 0; l < 3; l++) {
      const angle = (l * Math.PI * 2) / 3;
      const topX = Math.cos(angle) * (tripodRingRadius - 0.04);
      const topZ = Math.sin(angle) * (tripodRingRadius - 0.04);
      const botX = Math.cos(angle) * legSpreadRadius;
      const botZ = Math.sin(angle) * legSpreadRadius;

      const socket = new THREE.Mesh(legSocketGeo, castIronMat);
      socket.position.set(topX, tripodHeight - 0.025, topZ);
      tripodGroup.add(socket);

      const legCurve = new THREE.LineCurve3(
        new THREE.Vector3(topX, tripodHeight - 0.04, topZ),
        new THREE.Vector3(botX, 0.02, botZ)
      );
      const legMesh = new THREE.Mesh(
        new THREE.TubeGeometry(legCurve, 6, 0.016, 10, false),
        castIronMat
      );
      legMesh.castShadow = true;
      tripodGroup.add(legMesh);

      const foot = new THREE.Mesh(legFootGeo, castIronMat);
      foot.position.set(botX, 0.01, botZ);
      foot.castShadow = true;
      tripodGroup.add(foot);
    }

    // 4c. Ceramic-Centered Wire Gauze
    const gauzeGroup = new THREE.Group();
    gauzeGroup.position.set(0, tripodHeight + tripodRingThickness / 2 + 0.006, 0);
    tripodGroup.add(gauzeGroup);

    const gauzePlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.008, 0.68),
      new THREE.MeshStandardMaterial({
        color: 0x71717a,
        roughness: 0.85,
        metalness: 0.55,
      })
    );
    gauzePlate.receiveShadow = true;
    gauzeGroup.add(gauzePlate);

    const borderMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 });
    const borderFrontBackGeo = new THREE.BoxGeometry(0.7, 0.014, 0.018);
    const borderSideGeo = new THREE.BoxGeometry(0.018, 0.014, 0.7);
    const b1 = new THREE.Mesh(borderFrontBackGeo, borderMat);
    b1.position.set(0, 0, 0.34);
    gauzeGroup.add(b1);
    const b2 = new THREE.Mesh(borderFrontBackGeo, borderMat);
    b2.position.set(0, 0, -0.34);
    gauzeGroup.add(b2);
    const b3 = new THREE.Mesh(borderSideGeo, borderMat);
    b3.position.set(0.34, 0, 0);
    gauzeGroup.add(b3);
    const b4 = new THREE.Mesh(borderSideGeo, borderMat);
    b4.position.set(-0.34, 0, 0);
    gauzeGroup.add(b4);

    const ceramicMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f5,
      roughness: 0.95,
      metalness: 0.02,
    });
    const ceramicDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.014, 32),
      ceramicMat
    );
    ceramicDisc.position.set(0, 0.007, 0);
    ceramicDisc.receiveShadow = true;
    gauzeGroup.add(ceramicDisc);

    // 4d. Borosilicate Glass Beaker (250 mL) with Unified Optical Solution
    const beakerGroup = new THREE.Group();
    const beakerRestY = tripodHeight + tripodRingThickness / 2 + 0.018;
    beakerGroup.position.set(heatingStationX, beakerRestY, 0.0);
    scene.add(beakerGroup);

    const beakerRadius = 0.33;
    const beakerHeight = 0.82;
    const beakerWallGeo = new THREE.CylinderGeometry(beakerRadius, beakerRadius, beakerHeight, 32, 1, true);

    const beakerBackMesh = new THREE.Mesh(beakerWallGeo, glassBackMat);
    beakerBackMesh.position.set(0, beakerHeight / 2, 0);
    beakerBackMesh.renderOrder = 1;
    beakerGroup.add(beakerBackMesh);

    const liquidMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.84,
      roughness: 0.08,
      metalness: 0.02,
      ior: 1.333,
      clearcoat: 0.4,
      clearcoatRoughness: 0.06,
      depthWrite: true,
    });
    const liquidGeo = new THREE.CylinderGeometry(beakerRadius - 0.012, beakerRadius - 0.012, 1.0, 32);
    liquidGeo.translate(0, 0.5, 0);
    const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
    liquidMesh.position.set(0, 0.025, 0);
    liquidMesh.renderOrder = 2;
    beakerGroup.add(liquidMesh);

    const meniscusRimGeo = new THREE.TorusGeometry(beakerRadius - 0.012, 0.01, 8, 32);
    const meniscusRimMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.75,
      roughness: 0.1,
    });
    const meniscusRimMesh = new THREE.Mesh(meniscusRimGeo, meniscusRimMat);
    meniscusRimMesh.rotation.x = Math.PI / 2;
    meniscusRimMesh.position.set(0, 0.025 + 0.44, 0);
    meniscusRimMesh.renderOrder = 2;
    beakerGroup.add(meniscusRimMesh);

    // Boiling & Simmer Bubble Particles inside Beaker (Single InstancedMesh draw call)
    const BUBBLE_COUNT = 24;
    const bubbleGeo = new THREE.SphereGeometry(0.012, 8, 8);
    const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
    const bubbleInstanced = new THREE.InstancedMesh(bubbleGeo, bubbleMat, BUBBLE_COUNT);
    bubbleInstanced.renderOrder = 2;
    bubbleInstanced.frustumCulled = false;
    bubbleInstanced.visible = false;
    beakerGroup.add(bubbleInstanced);

    const bubbleData = Array.from({ length: BUBBLE_COUNT }, () => {
      const r = Math.random() * (beakerRadius - 0.05);
      const th = Math.random() * Math.PI * 2;
      return {
        x: Math.cos(th) * r,
        y: 0.05 + Math.random() * 0.38,
        z: Math.sin(th) * r,
        speed: 0.55 + Math.random() * 0.85,
      };
    });

    // Solute-Specific Faceted Crystal Geometries (replaces pointed cone hills with true crystal habits)
    const triclinicGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.09, 4);
    triclinicGeo.scale(1.3, 1.0, 0.72);
    const needleGeo = new THREE.CylinderGeometry(0.0065, 0.0045, 0.16, 5);
    const orthoGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.12, 6);
    const octaGeo = new THREE.OctahedronGeometry(0.038, 0);

    const crystalGeometries: Record<CrystallizationSolute, THREE.BufferGeometry> = {
      copper_sulfate: triclinicGeo,
      benzoic_acid: needleGeo,
      potassium_nitrate: orthoGeo,
      potassium_alum: octaGeo,
    };

    const CRYSTAL_COUNT = 32;
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.18,
      metalness: 0.16,
      flatShading: true,
      transparent: true,
      opacity: 0.96,
    });
    const crystalInstanced = new THREE.InstancedMesh(crystalGeometries.copper_sulfate, crystalMat, CRYSTAL_COUNT);
    crystalInstanced.renderOrder = 2;
    crystalInstanced.frustumCulled = false;
    beakerGroup.add(crystalInstanced);

    const crystalSpecs = Array.from({ length: CRYSTAL_COUNT }, (_, idx) => {
      const cr = Math.sqrt((idx + 0.5) / CRYSTAL_COUNT) * (beakerRadius - 0.085);
      const cth = idx * 2.39996; // Golden angle distribution for natural crystal bed
      return {
        x: Math.cos(cth) * cr,
        y: 0.042 + (idx % 3) * 0.018,
        z: Math.sin(cth) * cr,
        // Tilted/lying orientations so crystals form natural prismatic/needle clusters, never upright cone hills
        rx: 0.75 + (idx % 5) * 0.15,
        ry: (idx * 1.1) % (Math.PI * 2),
        rz: ((idx % 4) - 1.5) * 0.45,
      };
    });

    // Beaker Front Glass Shell & Details
    const beakerFrontMesh = new THREE.Mesh(beakerWallGeo, glassFrontMat);
    beakerFrontMesh.position.set(0, beakerHeight / 2, 0);
    beakerFrontMesh.renderOrder = 3;
    beakerGroup.add(beakerFrontMesh);

    const beakerBase = new THREE.Mesh(
      new THREE.CylinderGeometry(beakerRadius, beakerRadius, 0.02, 32),
      glassFrontMat
    );
    beakerBase.position.set(0, 0.01, 0);
    beakerBase.renderOrder = 3;
    beakerGroup.add(beakerBase);

    const beakerRim = new THREE.Mesh(
      new THREE.TorusGeometry(beakerRadius, 0.012, 12, 32),
      glassFrontMat
    );
    beakerRim.rotation.x = Math.PI / 2;
    beakerRim.position.set(0, beakerHeight, 0);
    beakerRim.renderOrder = 3;
    beakerGroup.add(beakerRim);

    const spout = new THREE.Mesh(
      new THREE.ConeGeometry(0.04, 0.06, 3),
      glassFrontMat
    );
    spout.rotation.z = -Math.PI / 3;
    spout.position.set(-beakerRadius - 0.012, beakerHeight - 0.015, 0);
    spout.renderOrder = 3;
    beakerGroup.add(spout);

    // Silk-Screened Graduation Ticks
    const tickGeo = new THREE.BoxGeometry(0.04, 0.005, 0.005);
    const tickMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    for (let t = 1; t <= 4; t++) {
      const tick = new THREE.Mesh(tickGeo, tickMat);
      tick.position.set(beakerRadius - 0.002, 0.12 + t * 0.13, 0.08);
      tick.renderOrder = 3;
      beakerGroup.add(tick);
    }

    // 5. ICE BATH CONTAINER (Slide-in crystallization cooling dish)
    const iceBathGroup = new THREE.Group();
    iceBathGroup.position.set(heatingStationX, 0.0, 0.0);
    iceBathGroup.visible = false;
    scene.add(iceBathGroup);

    const dishMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.64, 0.38, 32),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.25 })
    );
    dishMesh.position.set(0, 0.19, 0);
    dishMesh.castShadow = true;
    dishMesh.receiveShadow = true;
    iceBathGroup.add(dishMesh);

    // Single-pass physical translucent ice cubes (avoids expensive extra transmission render pass)
    const iceCubeGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const iceCubeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.64,
      roughness: 0.08,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    const iceInstanced = new THREE.InstancedMesh(iceCubeGeo, iceCubeMat, 16);
    for (let ic = 0; ic < 16; ic++) {
      const ir = 0.25 + Math.random() * 0.35;
      const ith = (ic / 16) * Math.PI * 2 + Math.random() * 0.3;
      _dummy.position.set(Math.cos(ith) * ir, 0.27, Math.sin(ith) * ir);
      _dummy.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      iceInstanced.setMatrixAt(ic, _dummy.matrix);
    }
    iceInstanced.instanceMatrix.needsUpdate = true;
    iceInstanced.computeBoundingSphere();
    iceBathGroup.add(iceInstanced);

    // 6. BÜCHNER VACUUM FILTRATION STATION WITH RETORT RING STAND (Right Side)
    const buchnerStationX = 1.15;
    const buchnerGroup = new THREE.Group();
    buchnerGroup.position.set(buchnerStationX, 0.0, 0.0);
    scene.add(buchnerGroup);

    const standBaseHeight = 0.045;
    const flaskRadius = 0.33; // Matches 250 mL glassware scale cleanly
    const rodX = 0.5; // 0.17 units clear of flask outer base (0.33)

    // 6a. Cast Iron Retort Support Stand (Spans x: [-0.40, +0.64], z: [-0.42, +0.42])
    const retortBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, standBaseHeight, 0.84),
      castIronMat
    );
    retortBase.position.set(0.12, standBaseHeight / 2, 0);
    retortBase.castShadow = true;
    retortBase.receiveShadow = true;
    buchnerGroup.add(retortBase);

    // Threaded steel collar socket on stand base
    const rodSocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.038, 0.028, 16),
      castIronMat
    );
    rodSocket.position.set(rodX, standBaseHeight + 0.014, 0);
    buchnerGroup.add(rodSocket);

    // Vertical Stainless Steel Support Rod (Mounted cleanly behind/beside flask)
    const retortRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 1.75, 16),
      steelMat
    );
    retortRod.position.set(rodX, standBaseHeight + 0.875, 0);
    retortRod.castShadow = true;
    buchnerGroup.add(retortRod);

    // Flask Neck Clamp Level (World Y = standBaseHeight + 0.79)
    const clampY = standBaseHeight + 0.79;

    // Bosshead Clamp on Rod
    const bosshead = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.056, 0.06),
      castIronMat
    );
    bosshead.position.set(rodX, clampY, 0);
    buchnerGroup.add(bosshead);

    // Extension Clamp arm connecting bosshead (x = 0.50) to jaw back (x = 0.122)
    const jawRadius = 0.122;
    const armLen = rodX - jawRadius;
    const clampArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, armLen, 12),
      steelMat
    );
    clampArm.rotation.z = Math.PI / 2;
    clampArm.position.set(jawRadius + armLen / 2, clampY, 0);
    buchnerGroup.add(clampArm);

    // Clamp Jaws grasping flask neck (centered around +X arm, open toward -X sidearm)
    const jawGeo = new THREE.TorusGeometry(jawRadius, 0.014, 10, 24, Math.PI * 1.45);
    jawGeo.rotateZ(-0.725 * Math.PI);
    jawGeo.rotateX(Math.PI / 2);
    const jawTorus = new THREE.Mesh(
      jawGeo,
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 })
    );
    jawTorus.position.set(0, clampY, 0);
    buchnerGroup.add(jawTorus);

    // 6b. Erlenmeyer Filtering Flask (Crisp truncated cone + neck, seated flush on stand base)
    const flaskAssemblyGroup = new THREE.Group();
    flaskAssemblyGroup.position.set(0, standBaseHeight, 0);
    buchnerGroup.add(flaskAssemblyGroup);

    const flaskBodyMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, flaskRadius, 0.68, 24, 1, true),
      glassFrontMat
    );
    flaskBodyMesh.position.set(0, 0.34, 0);
    flaskBodyMesh.castShadow = true;
    flaskBodyMesh.renderOrder = 3;
    flaskAssemblyGroup.add(flaskBodyMesh);

    const flaskBaseMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(flaskRadius, flaskRadius, 0.02, 24),
      glassFrontMat
    );
    flaskBaseMesh.position.set(0, 0.01, 0);
    flaskBaseMesh.renderOrder = 3;
    flaskAssemblyGroup.add(flaskBaseMesh);

    const flaskNeckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.22, 24, 1, true),
      glassFrontMat
    );
    flaskNeckMesh.position.set(0, 0.68 + 0.11, 0);
    flaskNeckMesh.renderOrder = 3;
    flaskAssemblyGroup.add(flaskNeckMesh);

    // Vacuum sidearm tube protruding cleanly from flask neck (x = -0.11, y = 0.77)
    const sidearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.14, 12),
      glassFrontMat
    );
    sidearm.rotation.z = Math.PI / 2.6;
    sidearm.position.set(-0.165, 0.77, 0);
    sidearm.renderOrder = 3;
    flaskAssemblyGroup.add(sidearm);

    // Vacuum Rubber Hose (Dark red reinforced tubing sweeping cleanly to benchtop)
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.225, 0.795, 0),
      new THREE.Vector3(-0.43, 0.60, 0.09),
      new THREE.Vector3(-0.62, 0.18, 0.2),
      new THREE.Vector3(-0.82, -standBaseHeight + 0.018, 0.26),
    ]);
    const hoseMesh = new THREE.Mesh(
      new THREE.TubeGeometry(hoseCurve, 20, 0.018, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 })
    );
    flaskAssemblyGroup.add(hoseMesh);

    // Rubber Adapter Collar (Neoprene Gasket seated in flask top lip)
    const collarMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.105, 0.07, 24),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 })
    );
    collarMesh.position.set(0, 0.90 + 0.02, 0);
    flaskAssemblyGroup.add(collarMesh);

    // 6c. Glazed Porcelain Büchner Funnel
    const buchnerPorcelainMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });

    const buchnerOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.22, 32, 1, true),
      buchnerPorcelainMat
    );
    buchnerOuter.position.set(0, 1.03 + 0.11, 0);
    buchnerOuter.castShadow = true;
    flaskAssemblyGroup.add(buchnerOuter);

    const buchnerLip = new THREE.Mesh(
      new THREE.TorusGeometry(0.295, 0.014, 12, 32),
      buchnerPorcelainMat
    );
    buchnerLip.rotation.x = Math.PI / 2;
    buchnerLip.position.set(0, 1.03 + 0.22, 0);
    flaskAssemblyGroup.add(buchnerLip);

    const buchnerPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.02, 32),
      buchnerPorcelainMat
    );
    buchnerPlate.position.set(0, 1.03 + 0.01, 0);
    flaskAssemblyGroup.add(buchnerPlate);

    const buchnerCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.17, 32, 1, true),
      buchnerPorcelainMat
    );
    buchnerCone.rotation.x = Math.PI;
    buchnerCone.position.set(0, 1.03 - 0.085, 0);
    flaskAssemblyGroup.add(buchnerCone);

    const buchnerStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.038, 0.22, 16),
      buchnerPorcelainMat
    );
    buchnerStem.position.set(0, 0.84, 0);
    flaskAssemblyGroup.add(buchnerStem);

    // Warm off-white matte filter paper + rim ring so white crystals contrast clearly inside porcelain bowl
    const filterPaper = new THREE.Mesh(
      new THREE.CircleGeometry(0.27, 32),
      new THREE.MeshStandardMaterial({ color: 0xdfd8c8, roughness: 0.96 })
    );
    filterPaper.rotation.x = -Math.PI / 2;
    filterPaper.position.set(0, 1.03 + 0.022, 0);
    filterPaper.receiveShadow = true;
    flaskAssemblyGroup.add(filterPaper);

    const filterPaperRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.268, 0.0035, 6, 32),
      new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.9 })
    );
    filterPaperRim.rotation.x = Math.PI / 2;
    filterPaperRim.position.set(0, 1.03 + 0.023, 0);
    flaskAssemblyGroup.add(filterPaperRim);

    // Collected Crystal Filter Cake + 3D Faceted Crystals seated visibly inside Büchner funnel
    const filterCakeGroup = new THREE.Group();
    filterCakeGroup.position.set(0, 1.03 + 0.023, 0);
    filterCakeGroup.visible = false;
    flaskAssemblyGroup.add(filterCakeGroup);

    const crystalCakeBed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.235, 0.252, 0.036, 24),
      crystalMat
    );
    crystalCakeBed.position.set(0, 0.018, 0);
    crystalCakeBed.castShadow = true;
    crystalCakeBed.receiveShadow = true;
    filterCakeGroup.add(crystalCakeBed);

    const FUNNEL_CRYSTAL_COUNT = 32;
    const funnelCrystalInstanced = new THREE.InstancedMesh(
      crystalGeometries.copper_sulfate,
      crystalMat,
      FUNNEL_CRYSTAL_COUNT
    );
    funnelCrystalInstanced.castShadow = true;
    funnelCrystalInstanced.receiveShadow = true;
    funnelCrystalInstanced.frustumCulled = false;
    for (let fc = 0; fc < FUNNEL_CRYSTAL_COUNT; fc++) {
      const fr = Math.sqrt((fc + 0.4) / FUNNEL_CRYSTAL_COUNT) * 0.21;
      const fth = fc * 2.39996;
      _dummy.position.set(Math.cos(fth) * fr, 0.034 + (fc % 3) * 0.012, Math.sin(fth) * fr);
      _dummy.rotation.set(0.95 + (fc % 4) * 0.14, (fc * 1.3) % (Math.PI * 2), ((fc % 5) - 2) * 0.35);
      _dummy.scale.setScalar(0.75 + (fc % 3) * 0.15);
      _dummy.updateMatrix();
      funnelCrystalInstanced.setMatrixAt(fc, _dummy.matrix);
    }
    funnelCrystalInstanced.instanceMatrix.needsUpdate = true;
    filterCakeGroup.add(funnelCrystalInstanced);

    // Filtrate Liquid collecting cleanly inside the flat bottom of the Erlenmeyer flask
    const filtrateGeo = new THREE.CylinderGeometry(0.255, 0.305, 0.14, 28);
    filtrateGeo.translate(0, 0.07, 0);
    const filtrateMesh = new THREE.Mesh(filtrateGeo, liquidMat);
    filtrateMesh.position.set(0, 0.012, 0);
    filtrateMesh.renderOrder = 2;
    filtrateMesh.visible = false;
    flaskAssemblyGroup.add(filtrateMesh);

    // 0°C Cold Wash Rinse Droplets above Büchner funnel (active briefly on wash trigger)
    const WASH_DROP_COUNT = 12;
    const washDropGeo = new THREE.SphereGeometry(0.013, 8, 8);
    const washDropMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.85,
    });
    const washDropletsInstanced = new THREE.InstancedMesh(washDropGeo, washDropMat, WASH_DROP_COUNT);
    washDropletsInstanced.visible = false;
    washDropletsInstanced.frustumCulled = false;
    const washDropSpecs = Array.from({ length: WASH_DROP_COUNT }, (_, wi) => {
      const r = 0.04 + ((wi * 0.037) % 0.17);
      const theta = wi * 2.39996;
      return {
        x: Math.cos(theta) * r,
        z: Math.sin(theta) * r,
        phase: (wi % 4) * 0.16,
      };
    });
    flaskAssemblyGroup.add(washDropletsInstanced);

    // 6d. COMPACT ANALYTICAL BALANCE + BOROSILICATE WATCH GLASS (Foreground Center-Right)
    const balanceGroup = new THREE.Group();
    balanceGroup.position.set(0.26, 0.0, 0.84);
    scene.add(balanceGroup);

    // 4 Rubber Leveling Feet
    const footGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.014, 12);
    const footMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    [
      [-0.22, 0.007, -0.24],
      [0.22, 0.007, -0.24],
      [-0.22, 0.007, 0.24],
      [0.22, 0.007, 0.24],
    ].forEach(([fx, fy, fz]) => {
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(fx, fy, fz);
      balanceGroup.add(foot);
    });

    // Low-Profile Anodized Balance Chassis
    const balanceBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.066, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.48, metalness: 0.32 })
    );
    balanceBody.position.set(0, 0.014 + 0.033, 0);
    balanceBody.castShadow = true;
    balanceBody.receiveShadow = true;
    balanceGroup.add(balanceBody);

    // Brushed Lab Deck Bezel
    const balanceDeck = new THREE.Mesh(
      new THREE.BoxGeometry(0.51, 0.016, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xd6d3cb, roughness: 0.38, metalness: 0.22 })
    );
    balanceDeck.position.set(0, 0.088, -0.06);
    balanceDeck.receiveShadow = true;
    balanceGroup.add(balanceDeck);

    // Angled Front Display Bezel & Procedural OLED Weight Readout
    const displayHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.51, 0.056, 0.13),
      new THREE.MeshStandardMaterial({ color: 0x18191d, roughness: 0.42, metalness: 0.2 })
    );
    displayHousing.rotation.x = 0.36;
    displayHousing.position.set(0, 0.055, 0.24);
    displayHousing.castShadow = true;
    balanceGroup.add(displayHousing);

    const lcdCanvas = document.createElement('canvas');
    lcdCanvas.width = 512;
    lcdCanvas.height = 96;
    const lcdCtx = lcdCanvas.getContext('2d');
    const lcdTexture = new THREE.CanvasTexture(lcdCanvas);
    lcdTexture.colorSpace = THREE.SRGBColorSpace;
    lcdTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const drawBalanceDisplay = (weighed: boolean, massG: number) => {
      if (!lcdCtx) return;
      lcdCtx.fillStyle = '#090b0f';
      lcdCtx.fillRect(0, 0, 512, 96);
      lcdCtx.strokeStyle = weighed ? '#10b981' : '#334155';
      lcdCtx.lineWidth = 4;
      lcdCtx.strokeRect(4, 4, 504, 88);

      lcdCtx.fillStyle = '#94a3b8';
      lcdCtx.font = 'bold 20px monospace';
      lcdCtx.textAlign = 'left';
      lcdCtx.fillText(weighed ? 'NET DRY' : 'TARE', 22, 36);
      lcdCtx.font = '18px monospace';
      lcdCtx.fillText(weighed ? 'STABLE' : 'READY', 22, 70);

      lcdCtx.fillStyle = weighed ? '#34d399' : '#38bdf8';
      lcdCtx.font = 'bold 50px monospace';
      lcdCtx.textAlign = 'right';
      lcdCtx.fillText(`${(weighed ? massG : 0).toFixed(2)} g`, 490, 66);
      lcdTexture.needsUpdate = true;
    };
    drawBalanceDisplay(false, 0);

    const lcdScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.39, 0.072),
      new THREE.MeshBasicMaterial({ map: lcdTexture })
    );
    lcdScreen.rotation.x = -Math.PI / 2 + 0.36;
    lcdScreen.position.set(0, 0.082, 0.252);
    balanceGroup.add(lcdScreen);

    // Brushed Stainless-Steel Weighing Pan
    const weighingPan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.205, 0.012, 32),
      steelMat
    );
    weighingPan.position.set(0, 0.102, -0.06);
    weighingPan.castShadow = true;
    weighingPan.receiveShadow = true;
    balanceGroup.add(weighingPan);

    // Shallow Borosilicate Watch Glass (LatheGeometry saucer)
    const watchGlassPoints = [
      new THREE.Vector2(0.0, 0.002),
      new THREE.Vector2(0.085, 0.006),
      new THREE.Vector2(0.165, 0.018),
      new THREE.Vector2(0.23, 0.038),
      new THREE.Vector2(0.238, 0.043),
    ];
    const watchGlassGeo = new THREE.LatheGeometry(watchGlassPoints, 32);
    const watchGlassBack = new THREE.Mesh(watchGlassGeo, glassBackMat);
    watchGlassBack.position.set(0, 0.108, -0.06);
    watchGlassBack.renderOrder = 1;
    balanceGroup.add(watchGlassBack);

    const watchGlassFront = new THREE.Mesh(watchGlassGeo, glassFrontMat);
    watchGlassFront.position.set(0, 0.108, -0.06);
    watchGlassFront.castShadow = true;
    watchGlassFront.renderOrder = 3;
    balanceGroup.add(watchGlassFront);

    // Clean Filter Paper Sheet on Watch Glass
    const watchPaper = new THREE.Mesh(
      new THREE.CircleGeometry(0.185, 32),
      new THREE.MeshStandardMaterial({ color: 0xe2dccd, roughness: 0.96 })
    );
    watchPaper.rotation.x = -Math.PI / 2;
    watchPaper.position.set(0, 0.122, -0.06);
    watchPaper.receiveShadow = true;
    balanceGroup.add(watchPaper);

    // Transferred Pure Dried Crystal Pile on Watch Glass
    const watchGlassCrystalsGroup = new THREE.Group();
    watchGlassCrystalsGroup.position.set(0, 0.123, -0.06);
    watchGlassCrystalsGroup.visible = false;
    balanceGroup.add(watchGlassCrystalsGroup);

    const watchCrystalBed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.165, 0.026, 20),
      crystalMat
    );
    watchCrystalBed.position.set(0, 0.013, 0);
    watchCrystalBed.castShadow = true;
    watchCrystalBed.receiveShadow = true;
    watchGlassCrystalsGroup.add(watchCrystalBed);

    const WATCH_CRYSTAL_COUNT = 36;
    const watchCrystalInstanced = new THREE.InstancedMesh(
      crystalGeometries.copper_sulfate,
      crystalMat,
      WATCH_CRYSTAL_COUNT
    );
    watchCrystalInstanced.castShadow = true;
    watchCrystalInstanced.receiveShadow = true;
    watchCrystalInstanced.frustumCulled = false;
    for (let wc = 0; wc < WATCH_CRYSTAL_COUNT; wc++) {
      const wr = Math.sqrt((wc + 0.35) / WATCH_CRYSTAL_COUNT) * 0.145;
      const wth = wc * 2.39996;
      const centerLift = (1 - wr / 0.16) * 0.026;
      _dummy.position.set(
        Math.cos(wth) * wr,
        0.022 + centerLift + (wc % 3) * 0.008,
        Math.sin(wth) * wr
      );
      _dummy.rotation.set(0.85 + (wc % 4) * 0.16, (wc * 1.4) % (Math.PI * 2), ((wc % 5) - 2) * 0.35);
      _dummy.scale.setScalar(0.7 + (wc % 3) * 0.14);
      _dummy.updateMatrix();
      watchCrystalInstanced.setMatrixAt(wc, _dummy.matrix);
    }
    watchCrystalInstanced.instanceMatrix.needsUpdate = true;
    watchGlassCrystalsGroup.add(watchCrystalInstanced);

    // 7. Animation & Physics Loop
    let animId = 0;
    let isDisposed = false;
    const clock = new THREE.Clock();

    let lastSolute: CrystallizationSolute | null = null;
    let lastCrystalGrowth = -1;
    let lastCrystalFiltration = '';
    let lastFilterProgress = -1;
    let prevFiltrationStatus = 'idle';
    let filterStartElapsed = 0;
    let lastAnchorX = Number.NaN;
    let lastAnchorY = Number.NaN;
    let lastAnchorVisible: boolean | null = null;
    let slideOffset = 0; // 0 = tripod/burner in place, 1 = slid aside for ice bath
    let watchTransferAnim = 0;
    let lastWeighedState = false;
    let lastWeighedMass = -1;
    let prevHasColdWash = false;
    let washStartElapsed = -10;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        animId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (isDisposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          animId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          animId = window.setTimeout(cb, 80);
        }
      };
      animId = window.setTimeout(poll, 5);
    };

    let isLoopActive = !document.hidden;
    const placementAnimator = createRigPlacementAnimator();

    const animate = () => {
      if (isDisposed || !isLoopActive) return;
      placementAnimator.restore();

      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      if (cameraGoalRef.current.active) {
        const goal = cameraGoalRef.current;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.pos.x, 7.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.pos.y, 7.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.pos.z, 7.5, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, 7.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, 7.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, 7.5, delta);
        if (
          camera.position.distanceToSquared(goal.pos) < 0.0004 &&
          controls.target.distanceToSquared(goal.target) < 0.0004
        ) {
          camera.position.copy(goal.pos);
          controls.target.copy(goal.target);
          goal.active = false;
        }
      }

      controls.update();

      const cur = stateRef.current;

      // Phase 3: Synchronize 3D apparatus piece visibility
      const activeIds = stagedIdsRef.current;
      const hasPiece = (id: string) =>
        !activeIds || activeIds.includes(id) || isSlotLivePreviewed(id);
      const hasBurner = hasPiece('bunsen_burner');
      const hasTripod = hasBurner && hasPiece('tripod_gauze');
      const hasBeaker = hasTripod && hasPiece('dissolution_beaker');
      const hasIceBath = hasBeaker && hasPiece('ice_bath');
      const hasBuchner = hasBeaker && hasPiece('buchner_funnel');
      const hasBalance = hasBuchner && hasPiece('analytical_balance');

      burnerGroup.visible = hasBurner;
      tripodGroup.visible = hasTripod;
      beakerGroup.visible = hasBeaker;
      buchnerGroup.visible = hasBuchner;
      balanceGroup.visible = hasBalance;

      // Update liquid, crystal colors, and crystal habit geometry only when active solute changes
      if (lastSolute !== cur.solute) {
        lastSolute = cur.solute;
        const profile = SOLUTE_PROFILES[cur.solute];
        liquidMat.color.setHex(profile.solutionThreeColor);
        meniscusRimMat.color.setHex(profile.solutionThreeColor);
        crystalMat.color.setHex(profile.crystalThreeColor);
        const habitGeo = crystalGeometries[cur.solute];
        crystalInstanced.geometry = habitGeo;
        funnelCrystalInstanced.geometry = habitGeo;
        watchCrystalInstanced.geometry = habitGeo;
      }

      // Track monotonic filtration start timestamp so draining runs once cleanly without looping
      if (cur.filtrationStatus === 'filtering' && prevFiltrationStatus !== 'filtering') {
        filterStartElapsed = elapsed;
      }
      prevFiltrationStatus = cur.filtrationStatus;

      const filterProgress =
        cur.filtrationStatus === 'filtered'
          ? 1.0
          : cur.filtrationStatus === 'filtering'
          ? Math.min(1.0, Math.max(0.0, (elapsed - filterStartElapsed) / 3.0))
          : 0.0;

      // Burner flame dynamics
      if (!hasBurner || cur.burnerIntensity === 'off') {
        flameGroup.visible = false;
        flameLight.intensity = 0.0;
      } else {
        flameGroup.visible = true;
        const flameHeight = cur.burnerIntensity === 'high' ? 0.38 : 0.22;
        const flicker = 1.0 + Math.sin(elapsed * 24.0) * 0.06;
        flameMesh.scale.set(flicker, flameHeight / 0.32, flicker);
        innerCone.scale.set(1.0, flameHeight / 0.32, 1.0);
        flameLight.intensity = cur.burnerIntensity === 'high' ? 2.4 : 1.2;
      }

      // Base target liquid height in beaker computed from solvent volume
      const baseLiquidHeight = Math.min(0.68, Math.max(0.18, 0.2 + (cur.solventVolumeMl / 60.0) * 0.44));
      let currentLiquidHeight = baseLiquidHeight;

      if (cur.filtrationStatus === 'filtering') {
        currentLiquidHeight = Math.max(0.04, baseLiquidHeight * (1.0 - filterProgress * 0.92));
      } else if (cur.filtrationStatus === 'filtered') {
        currentLiquidHeight = 0.04;
      }

      liquidMesh.scale.y = currentLiquidHeight;
      liquidMesh.visible = currentLiquidHeight > 0.01;
      meniscusRimMesh.position.y = 0.025 + currentLiquidHeight;
      meniscusRimMesh.visible = currentLiquidHeight > 0.03;

      // Boiling simmer bubbles when hot (T > 85°C) - 1 InstancedMesh draw call
      const isBoiling = cur.temperatureC > 85.0 && cur.burnerIntensity !== 'off';
      const showBubbles = isBoiling && currentLiquidHeight > 0.08;
      bubbleInstanced.visible = showBubbles;
      if (showBubbles) {
        for (let b = 0; b < BUBBLE_COUNT; b++) {
          const bd = bubbleData[b];
          bd.y += bd.speed * delta;
          if (bd.y > currentLiquidHeight) {
            bd.y = 0.04 + (b % 5) * 0.012;
          }
          _dummy.position.set(bd.x, bd.y, bd.z);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          bubbleInstanced.setMatrixAt(b, _dummy.matrix);
        }
        bubbleInstanced.instanceMatrix.needsUpdate = true;
      }

      // Smoothly transition tripod/burner aside when ice bath is mounted (zero overlap with dish)
      const targetSlide = cur.isIceBathMounted ? 1 : 0;
      slideOffset = THREE.MathUtils.damp(slideOffset, targetSlide, 7, delta);
      const slideX = THREE.MathUtils.lerp(heatingStationX, -2.25, slideOffset);
      tripodGroup.position.x = slideX;
      burnerGroup.position.x = slideX;
      const isPreviewingIceBath =
        isSlotLivePreviewed('ice_bath') || isSlotSettling('ice_bath');
      iceBathGroup.position.set(
        cur.isIceBathMounted ? heatingStationX : -2.25,
        0.0,
        cur.isIceBathMounted ? 0.0 : 0.48
      );
      iceBathGroup.visible = hasIceBath && (cur.isIceBathMounted || isPreviewingIceBath);
      beakerGroup.position.set(
        heatingStationX,
        cur.isIceBathMounted ? 0.38 : beakerRestY,
        0.0
      );

      // Dynamic Crystal Growth & Slurry Transfer Scaling
      if (
        Math.abs(cur.growthProgress - lastCrystalGrowth) > 0.002 ||
        cur.filtrationStatus !== lastCrystalFiltration ||
        Math.abs(filterProgress - lastFilterProgress) > 0.005
      ) {
        lastCrystalGrowth = cur.growthProgress;
        lastCrystalFiltration = cur.filtrationStatus;
        lastFilterProgress = filterProgress;

        const hideAll = cur.filtrationStatus === 'filtered' || cur.growthProgress <= 0.001;
        crystalInstanced.visible = !hideAll;

        if (!hideAll) {
          const slurryTransferFactor =
            cur.filtrationStatus === 'filtering' ? Math.max(0.05, 1.0 - filterProgress * 0.92) : 1.0;

          for (let c = 0; c < CRYSTAL_COUNT; c++) {
            const spec = crystalSpecs[c];
            const threshold = (c / CRYSTAL_COUNT) * 0.85;
            if (cur.growthProgress > threshold) {
              const localProgress = Math.min(1.0, (cur.growthProgress - threshold) / 0.35);
              _dummy.position.set(spec.x, spec.y, spec.z);
              _dummy.rotation.set(spec.rx, spec.ry, spec.rz);
              _dummy.scale.setScalar((0.25 + localProgress * 0.75) * slurryTransferFactor);
            } else {
              _dummy.position.set(spec.x, spec.y, spec.z);
              _dummy.scale.setScalar(0);
            }
            _dummy.updateMatrix();
            crystalInstanced.setMatrixAt(c, _dummy.matrix);
          }
          crystalInstanced.instanceMatrix.needsUpdate = true;
        }
      }

      // Filtration Status Visuals in Büchner funnel & flask (clears funnel cake once transferred to watch glass)
      if (
        (cur.filtrationStatus === 'filtering' || cur.filtrationStatus === 'filtered') &&
        !cur.isWeighedOnWatchGlass
      ) {
        filterCakeGroup.visible = true;
        filtrateMesh.visible = true;
        const cakeScale = 0.15 + filterProgress * 0.85;
        filterCakeGroup.scale.set(1, cakeScale, 1);
        const targetFiltrateScaleY = Math.min(1.25, Math.max(0.45, (cur.filtrateVolumeMl / 40.0) * 1.25));
        filtrateMesh.scale.y = 0.05 + filterProgress * (targetFiltrateScaleY - 0.05);
      } else if (cur.filtrationStatus === 'filtered' && cur.isWeighedOnWatchGlass) {
        filterCakeGroup.visible = false;
        filtrateMesh.visible = true;
        const targetFiltrateScaleY = Math.min(1.25, Math.max(0.45, (cur.filtrateVolumeMl / 40.0) * 1.25));
        filtrateMesh.scale.y = targetFiltrateScaleY;
      } else {
        filterCakeGroup.visible = false;
        filtrateMesh.visible = false;
      }

      // 0°C Cold Wash Droplet Rinse Animation (1.4s pulse on wash click)
      if (cur.hasColdWash && !prevHasColdWash) {
        washStartElapsed = elapsed;
      }
      prevHasColdWash = cur.hasColdWash;

      const washElapsed = elapsed - washStartElapsed;
      if (cur.hasColdWash && washElapsed >= 0 && washElapsed < 1.4 && !cur.isWeighedOnWatchGlass) {
        washDropletsInstanced.visible = true;
        washDropMat.opacity = 0.88 * Math.max(0.15, 1.0 - washElapsed / 1.4);
        for (let wi = 0; wi < WASH_DROP_COUNT; wi++) {
          const spec = washDropSpecs[wi];
          const localT = ((washElapsed / 0.65) + spec.phase) % 1.0;
          const dropY = 1.46 - localT * 0.39;
          _dummy.position.set(spec.x, dropY, spec.z);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(0.85, 1.35, 0.85);
          _dummy.updateMatrix();
          washDropletsInstanced.setMatrixAt(wi, _dummy.matrix);
        }
        washDropletsInstanced.instanceMatrix.needsUpdate = true;
      } else {
        washDropletsInstanced.visible = false;
      }

      // Watch Glass & Analytical Balance Crystal Pile + Digital Readout
      const weighedMass =
        cur.collectedCrystalMassG > 0 ? cur.collectedCrystalMassG : cur.crystallizedMassG;
      if (cur.isWeighedOnWatchGlass !== lastWeighedState || (cur.isWeighedOnWatchGlass && Math.abs(weighedMass - lastWeighedMass) > 0.005)) {
        lastWeighedState = cur.isWeighedOnWatchGlass;
        lastWeighedMass = weighedMass;
        drawBalanceDisplay(cur.isWeighedOnWatchGlass, weighedMass);
      }

      const targetWatchScale = cur.isWeighedOnWatchGlass ? 1 : 0;
      watchTransferAnim = THREE.MathUtils.damp(watchTransferAnim, targetWatchScale, 9, delta);
      if (cur.isWeighedOnWatchGlass || watchTransferAnim > 0.02) {
        watchGlassCrystalsGroup.visible = true;
        watchGlassCrystalsGroup.scale.setScalar(Math.max(0.05, watchTransferAnim));
      } else {
        watchGlassCrystalsGroup.visible = false;
      }

      // Report active crystal vessel 2D screen coordinate ONLY when it actually changes (prevents 60fps React re-renders)
      const cb = anchorCallbackRef.current;
      if (cb) {
        if (cur.isWeighedOnWatchGlass) {
          watchGlassCrystalsGroup.getWorldPosition(_beakerWorldPos);
          _beakerWorldPos.y += 0.04;
        } else if (cur.filtrationStatus === 'filtering' || cur.filtrationStatus === 'filtered') {
          filterCakeGroup.getWorldPosition(_beakerWorldPos);
          _beakerWorldPos.y += 0.06;
        } else {
          beakerGroup.getWorldPosition(_beakerWorldPos);
          _beakerWorldPos.y += 0.48;
        }
        _screenPos.copy(_beakerWorldPos).project(camera);

        const isVisible = _screenPos.z < 1.0;
        const screenX = Math.round(((_screenPos.x + 1) / 2) * container.clientWidth);
        const screenY = Math.round(((-_screenPos.y + 1) / 2) * container.clientHeight);

        if (
          screenX !== lastAnchorX ||
          screenY !== lastAnchorY ||
          isVisible !== lastAnchorVisible
        ) {
          lastAnchorX = screenX;
          lastAnchorY = screenY;
          lastAnchorVisible = isVisible;
          cb({ x: screenX, y: screenY, visible: isVisible });
        }
      }

      placementAnimator.apply(
        [
          { id: 'bunsen_burner', objects: [burnerGroup], anchor: [slideX, 0.45, 0] },
          { id: 'tripod_gauze', objects: [tripodGroup], anchor: [slideX, 0.65, 0] },
          {
            id: 'dissolution_beaker',
            objects: [beakerGroup],
            anchor: [heatingStationX, 1.45, 0],
          },
          {
            id: 'ice_bath',
            objects: [iceBathGroup],
            anchor: [
              cur.isIceBathMounted ? heatingStationX : -2.25,
              0.22,
              cur.isIceBathMounted ? 0.0 : 0.48,
            ],
          },
          { id: 'buchner_funnel', objects: [buchnerGroup], anchor: [buchnerStationX, 0.85, 0] },
          { id: 'analytical_balance', objects: [balanceGroup], anchor: [0.26, 0.25, 0.84] },
        ],
        camera,
        renderer.domElement
      );
      renderer.render(scene, camera);
      placementAnimator.restore();

      if (!isLoopActive || isDisposed) return;
      if (isSoftwareGl) {
        afterDraw(animate);
      } else {
        animId = requestAnimationFrame(animate);
      }
    };

    if (isLoopActive) {
      animId = requestAnimationFrame(animate);
    }

    const unsubscribeVisibility = subscribeCanvasVisibility(container, (visible) => {
      if (visible && !isLoopActive && !isDisposed) {
        isLoopActive = true;
        clock.getDelta();
        animId = requestAnimationFrame(animate);
      } else if (!visible && isLoopActive) {
        isLoopActive = false;
        cancelAnimationFrame(animId);
        clearTimeout(animId);
      }
    });

    const handleResize = () => {
      if (!container || isDisposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', handleResize);

    return () => {
      isDisposed = true;
      isLoopActive = false;
      unsubscribeVisibility();
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      cancelAnimationFrame(animId);
      clearTimeout(animId);

      controls.removeEventListener('start', handleControlsStart);
      controls.dispose();

      // Dispose all geometries, textures, and materials cleanly to prevent GPU memory leaks
      lcdTexture.dispose();
      Object.values(crystalGeometries).forEach((geo) => geo.dispose());
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });

      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const presetButtons: Array<{ id: CrystallizationCameraPreset; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'beaker', label: 'Beaker' },
    { id: 'buchner', label: 'Büchner' },
    { id: 'watch_glass', label: 'Watch Glass' },
  ];

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full relative cursor-grab active:cursor-grabbing" />

      {/* Camera View Presets Switcher */}
      <div className="absolute bottom-3 right-4 z-20 flex items-center gap-1 bg-[#eae5d8] border border-[#cdc7b5] rounded-md p-1 shadow-md select-none font-mono">
        <span className="text-[9px] font-bold uppercase tracking-wider text-neutral-500 px-1.5">
          VIEW:
        </span>
        {presetButtons.map((btn) => (
          <button
            key={btn.id}
            onClick={() => handleSelectCameraPreset(btn.id)}
            className={`px-2 py-1 text-[10px] font-bold uppercase rounded transition-colors cursor-pointer ${
              activePreset === btn.id
                ? 'bg-[#141416] text-white'
                : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
};
