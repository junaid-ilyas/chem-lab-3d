import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FlowMode, TitrationState } from '../types/lab';
import { calculateTitrationPh, getIndicatorColor } from '../services/chemistryKinetics';
import { subscribeCanvasVisibility } from '../services/canvasVisibility';
import {
  createRigPlacementAnimator,
  isSlotLivePreviewed,
} from '../services/rigPlacementAnimator';
import {
  attachWebGLContextHandlers,
  disposeObject3DTree,
} from '../services/threeSceneKit';
import { RotateCcw } from 'lucide-react';

export interface BuretteAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
}

interface ThreeLabCanvasProps {
  titrationState: TitrationState;
  equivalenceVolume?: number;
  hideDigitalPh?: boolean;
  stagedIds?: string[];
  onDropLanded?: () => void;
  onBuretteAnchorUpdate?: (anchor: BuretteAnchor) => void;
  onFlowModeChange?: (mode: FlowMode) => void;
}

const _projCenter = new THREE.Vector3();
const _projTop = new THREE.Vector3();
const _projBot = new THREE.Vector3();

export const ThreeLabCanvas: React.FC<ThreeLabCanvasProps> = ({
  titrationState,
  equivalenceVolume = 25.0,
  hideDigitalPh = false,
  stagedIds,
  onDropLanded,
  onBuretteAnchorUpdate,
  onFlowModeChange,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(titrationState);
  stateRef.current = titrationState;

  const hideDigitalPhRef = useRef(hideDigitalPh);
  hideDigitalPhRef.current = hideDigitalPh;

  const equivalenceVolumeRef = useRef(equivalenceVolume);
  equivalenceVolumeRef.current = equivalenceVolume;

  const stagedIdsRef = useRef<string[] | undefined>(stagedIds);
  stagedIdsRef.current = stagedIds;

  const onDropLandedRef = useRef(onDropLanded);
  onDropLandedRef.current = onDropLanded;

  const onBuretteAnchorUpdateRef = useRef(onBuretteAnchorUpdate);
  onBuretteAnchorUpdateRef.current = onBuretteAnchorUpdate;

  const onFlowModeChangeRef = useRef(onFlowModeChange);
  onFlowModeChangeRef.current = onFlowModeChange;

  const [stopcockHover, setStopcockHover] = useState<{
    hovered: boolean;
    x: number;
    y: number;
  }>({ hovered: false, x: 0, y: 0 });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    // 1. Scene & Camera Setup (Darker warm putty 3D studio background)
    const scene = new THREE.Scene();
    const bgDarkerWarm = new THREE.Color(0xa8a08c); // Noticeably darker than the outer UI
    scene.background = bgDarkerWarm;
    // Zero fog so the absolute black table and glassware remain pitch-black and crystal clear
    scene.fog = null;

    // Start far enough back to show the complete apparatus, including the
    // burette lip and stand base, in the default viewport.
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    const framingDistance = Math.max(11.8, 12.8 / Math.max(width / height, 1));
    camera.position.set(-0.55, 3.65, framingDistance);

    // 2. High-Fidelity Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98; // Soft, calibrated exposure eliminating harsh highlight burnout
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // 3. Environment Map (RoomEnvironment) for physical glass & steel specular reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmremGenerator.fromScene(roomEnv, 0.025).texture; // Soft, non-glaring specular reflections
    pmremGenerator.dispose();

    // 4. Studio Lighting Rig - Soft, Professional Multi-Point Laboratory Illumination
    // Balanced ambient light preserving rich contrast
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.52);
    hemiLight.position.set(0, 16, 0);
    scene.add(hemiLight);

    // Main Key Light: Angled from upper-right side (45 deg) so specular glare reflects AWAY from default front view
    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.05);
    keyLight.position.set(4.5, 7.5, 3.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.bias = -0.0002;
    keyLight.shadow.normalBias = 0.03;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -2;
    scene.add(keyLight);

    // Cool Laboratory Diffuse Fill Light from upper-left
    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.42);
    fillLight.position.set(-5.0, 4.5, 2.5);
    scene.add(fillLight);

    // Back / Rim Light: Illuminates glass edges and fluid silhouettes cleanly without front glare
    const rimLight = new THREE.DirectionalLight(0xf1f5f9, 0.70);
    rimLight.position.set(-1.2, 6.2, -4.5);
    scene.add(rimLight);

    // 5. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(-0.65, 3.25, 0);
    controls.minDistance = 3.5;
    controls.maxDistance = 16.0;
    controls.maxPolarAngle = Math.PI / 2 + 0.01; // Restrict camera above table plane
    controls.minPolarAngle = 0.2;

    // 6. Absolute Black Laboratory Table (Pure #000000, zero lightness, zero washout)
    const tableGeo = new THREE.BoxGeometry(36, 1.2, 18);
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0x000000, // Absolute pure black
      roughness: 0.85,
      metalness: 0.0,
    });
    const tableMesh = new THREE.Mesh(tableGeo, tableMat);
    tableMesh.position.set(0, -0.6, 0); // Top surface at y = 0.0
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    // 7. Materials Library
    const castIronMat = new THREE.MeshStandardMaterial({
      color: 0x141619, // Deep cast-iron dark charcoal
      roughness: 0.58,
      metalness: 0.45,
    });

    const steelRodMat = new THREE.MeshStandardMaterial({
      color: 0xe5eaf2, // Polished brushed stainless steel
      roughness: 0.18,
      metalness: 0.94,
    });

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc89d42, // Classic brass thumbscrew
      roughness: 0.35,
      metalness: 0.75,
    });

    // Glassware Front Material (Crystal-clear physical glass with refined specular highlights, no occlusion of inner liquids!)
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16, // Ultra-clear transparent borosilicate glass
      roughness: 0.02,
      metalness: 0.02,
      ior: 1.48,
      clearcoat: 0.50, // Refined clearcoat eliminates harsh specular blowout
      clearcoatRoughness: 0.06,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    // Glassware Back Material (adds realistic internal refractive depth)
    const glassBackMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      transparent: true,
      opacity: 0.10,
      roughness: 0.05,
      metalness: 0.02,
      clearcoat: 0.35,
      depthWrite: false,
      side: THREE.BackSide,
    });

    const stopcockMat = new THREE.MeshStandardMaterial({
      color: 0xd94813, // Lab PTFE terracotta-orange valve
      roughness: 0.35,
      metalness: 0.15,
    });

    const clampRubberMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c, // Red vinyl coated clamp finger grips
      roughness: 0.75,
      metalness: 0.05,
    });

    // 8. Retort Stand Construction & Heavy Cast-Iron Base
    const standGroup = new THREE.Group();
    standGroup.position.set(0, 0, 0);

    // Heavy Cast Iron Retort Base - Generous Wide Lab Footprint (3.8 x 2.6)
    // Ensures flask sits entirely on the base with ample margins on all sides
    const bw = 3.8;
    const bd = 2.6;
    const baseThickness = 0.14;
    const baseBottomY = 0.03; // Resting flush on 4 rubber feet of height 0.03
    const baseTopY = baseBottomY + baseThickness; // Strictly 0.170

    const baseGeo = new THREE.BoxGeometry(bw, baseThickness, bd);
    const baseMesh = new THREE.Mesh(baseGeo, castIronMat);
    // Base center at x = -0.95 spans x: [-2.85, +0.95] and z: [-1.30, +1.30]
    baseMesh.position.set(-0.95, baseBottomY + baseThickness / 2, 0);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    standGroup.add(baseMesh);

    // 4 Rubber Non-Slip Feet under Base
    const footMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.95 });
    const footGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.03, 16);
    [
      [-2.65, 0.015, -1.15],
      [0.75, 0.015, -1.15],
      [-2.65, 0.015, 1.15],
      [0.75, 0.015, 1.15],
    ].forEach(([fx, fy, fz]) => {
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(fx, fy, fz);
      standGroup.add(foot);
    });

    // Threaded Mounting Collar where vertical rod attaches to the base
    // Placed at x = -2.25 giving >0.75 units of visible clear air gap from the flask wall!
    const rodSocketGeo = new THREE.CylinderGeometry(0.10, 0.12, 0.12, 24);
    const rodSocketMesh = new THREE.Mesh(rodSocketGeo, castIronMat);
    rodSocketMesh.position.set(-2.25, baseTopY + 0.06, 0);
    standGroup.add(rodSocketMesh);

    const rodLockNutGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.05, 6);
    const rodLockNutMesh = new THREE.Mesh(rodLockNutGeo, steelRodMat);
    rodLockNutMesh.position.set(-2.25, baseTopY + 0.125, 0);
    standGroup.add(rodLockNutMesh);

    // Vertical Stainless Steel Rod (Spaced safely away from the flask at x = -2.25)
    const rodGeo = new THREE.CylinderGeometry(0.048, 0.048, 6.4, 32);
    const rodMesh = new THREE.Mesh(rodGeo, steelRodMat);
    rodMesh.position.set(-2.25, 3.45, 0);
    rodMesh.castShadow = true;
    standGroup.add(rodMesh);

    // Dome Cap on steel rod
    const rodCapGeo = new THREE.SphereGeometry(0.048, 16, 12);
    const rodCapMesh = new THREE.Mesh(rodCapGeo, steelRodMat);
    rodCapMesh.position.set(-2.25, 6.65, 0);
    standGroup.add(rodCapMesh);

    // Bosshead (Swivel Connector Block on rod)
    const bossHeadGroup = new THREE.Group();
    bossHeadGroup.position.set(-2.25, 4.4, 0);

    const collarGeo = new THREE.BoxGeometry(0.20, 0.28, 0.18);
    const collarMesh = new THREE.Mesh(collarGeo, castIronMat);
    collarMesh.castShadow = true;
    bossHeadGroup.add(collarMesh);

    // Bosshead Thumbscrew Knob (Left)
    const knobPinGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12);
    const knobPinMesh = new THREE.Mesh(knobPinGeo, steelRodMat);
    knobPinMesh.rotation.z = Math.PI / 2;
    knobPinMesh.position.set(-0.14, 0, 0);
    bossHeadGroup.add(knobPinMesh);

    const knobGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.06, 16);
    const knobMesh = new THREE.Mesh(knobGeo, brassMat);
    knobMesh.rotation.z = Math.PI / 2;
    knobMesh.position.set(-0.20, 0, 0);
    bossHeadGroup.add(knobMesh);

    const crossPinGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.28, 12);
    const crossPinMesh = new THREE.Mesh(crossPinGeo, steelRodMat);
    crossPinMesh.position.set(-0.20, 0, 0);
    bossHeadGroup.add(crossPinMesh);

    standGroup.add(bossHeadGroup);

    // Clamp Extension Arm (Reaches horizontally from rod at x = -2.25 across to burette at x = -0.55)
    const armLength = 1.62;
    const armGeo = new THREE.CylinderGeometry(0.04, 0.04, armLength, 16);
    const armMesh = new THREE.Mesh(armGeo, steelRodMat);
    armMesh.rotation.z = Math.PI / 2;
    armMesh.position.set(-1.40, 4.4, 0);
    armMesh.castShadow = true;
    standGroup.add(armMesh);

    // 3-Prong Burette Clamp Jaws (Positioned directly over burette at x = -0.55)
    const clampJawsGroup = new THREE.Group();
    clampJawsGroup.position.set(-0.55, 4.4, 0);

    const clampBodyGeo = new THREE.BoxGeometry(0.14, 0.20, 0.16);
    const clampBody = new THREE.Mesh(clampBodyGeo, castIronMat);
    clampJawsGroup.add(clampBody);

    const wingNutGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.12, 12);
    const wingNut = new THREE.Mesh(wingNutGeo, brassMat);
    wingNut.position.set(0, 0.14, 0);
    clampJawsGroup.add(wingNut);

    const prongGeo = new THREE.CylinderGeometry(0.155, 0.155, 0.32, 32, 1, true);
    const prongMesh = new THREE.Mesh(prongGeo, clampRubberMat);
    prongMesh.castShadow = true;
    clampJawsGroup.add(prongMesh);

    const jawOuterGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.30, 32, 1, true);
    const jawOuterMesh = new THREE.Mesh(jawOuterGeo, castIronMat);
    clampJawsGroup.add(jawOuterMesh);

    standGroup.add(clampJawsGroup);
    scene.add(standGroup);

    // 9. Burette Assembly (Tube, Crisp Graduations, Funnel Lip, Stopcock, Jet Tip)
    const buretteGroup = new THREE.Group();
    buretteGroup.position.set(-0.55, 0, 0);

    const buretteLength = 4.2;
    const buretteOuterRadius = 0.118;
    const buretteInnerRadius = 0.096;

    // Burette Glass Tube (rendered with front and back glass for high physical fidelity)
    const tubeGeo = new THREE.CylinderGeometry(buretteOuterRadius, buretteOuterRadius, buretteLength, 36, 1, true);
    const tubeBackMesh = new THREE.Mesh(tubeGeo, glassBackMat);
    tubeBackMesh.position.set(0, 4.55, 0);
    tubeBackMesh.renderOrder = 1;
    buretteGroup.add(tubeBackMesh);

    const tubeFrontMesh = new THREE.Mesh(tubeGeo, glassMat);
    tubeFrontMesh.position.set(0, 4.55, 0);
    tubeFrontMesh.castShadow = true;
    tubeFrontMesh.renderOrder = 4;
    buretteGroup.add(tubeFrontMesh);

    // Flared Glass Funnel Lip at top
    const lipGeo = new THREE.TorusGeometry(buretteOuterRadius, 0.022, 16, 36);
    const lipMesh = new THREE.Mesh(lipGeo, glassMat);
    lipMesh.rotation.x = Math.PI / 2;
    lipMesh.position.set(0, 6.65, 0);
    lipMesh.renderOrder = 4;
    buretteGroup.add(lipMesh);

    // Ultra-Crisp Canvas Texture for Burette Graduations
    const gradCanvas = document.createElement('canvas');
    gradCanvas.width = 256;
    gradCanvas.height = 2048;
    const gCtx = gradCanvas.getContext('2d')!;
    gCtx.clearRect(0, 0, 256, 2048);
    gCtx.fillStyle = '#05070a'; // Solid black engraved markings
    gCtx.font = 'bold 32px "DM Mono", monospace';

    for (let i = 0; i <= 50; i++) {
      const y = (i / 50) * 1980 + 26;
      if (i % 5 === 0) {
        gCtx.fillRect(16, y, 76, 5);
        gCtx.fillText(`${i}`, 108, y + 11);
      } else if (i % 1 === 0) {
        gCtx.fillRect(16, y, 52, 3);
      }
    }
    for (let j = 0; j <= 250; j++) {
      if (j % 5 !== 0) {
        const subY = (j / 250) * 1980 + 26;
        gCtx.fillRect(16, subY, 30, 2);
      }
    }

    const gradTex = new THREE.CanvasTexture(gradCanvas);
    gradTex.colorSpace = THREE.SRGBColorSpace;
    gradTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const gradMat = new THREE.MeshBasicMaterial({
      map: gradTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const gradMesh = new THREE.Mesh(tubeGeo, gradMat);
    gradMesh.position.set(0, 4.55, 0);
    gradMesh.renderOrder = 5;
    buretteGroup.add(gradMesh);

    // Burette Liquid Column (100% visible aqueous NaOH solution - Lighter water blue #DFEFF9)
    const liquidGeo = new THREE.CylinderGeometry(buretteInnerRadius, buretteInnerRadius, buretteLength, 28);
    const buretteLiquidMat = new THREE.MeshPhysicalMaterial({
      color: 0xdfeff9, // Lighter water blue #DFEFF9
      transparent: true,
      opacity: 0.80,
      roughness: 0.08,
      metalness: 0.02,
      depthWrite: true, // Guarantees depth buffer registration
    });
    const buretteLiquidMesh = new THREE.Mesh(liquidGeo, buretteLiquidMat);
    buretteLiquidMesh.position.set(0, 4.55, 0);
    buretteLiquidMesh.renderOrder = 2;
    buretteGroup.add(buretteLiquidMesh);

    // Flat liquid surface kept inside the burette lip, including when full
    const meniscusGeo = new THREE.CircleGeometry(buretteInnerRadius, 32);
    const meniscusMat = new THREE.MeshPhysicalMaterial({
      color: 0xcfe6f6,
      transparent: true,
      opacity: 0.88,
      roughness: 0.06,
      depthWrite: true,
    });
    const meniscusMesh = new THREE.Mesh(meniscusGeo, meniscusMat);
    meniscusMesh.rotation.x = -Math.PI / 2;
    meniscusMesh.renderOrder = 3;
    buretteGroup.add(meniscusMesh);

    // Conical Glass Transition taper
    const glassTaperGeo = new THREE.CylinderGeometry(buretteOuterRadius, 0.055, 0.42, 32);
    const glassTaperMesh = new THREE.Mesh(glassTaperGeo, glassMat);
    glassTaperMesh.position.set(0, 2.24, 0);
    glassTaperMesh.renderOrder = 4;
    buretteGroup.add(glassTaperMesh);

    // Refined PTFE Stopcock Valve Assembly
    const stopcockY = 2.03;

    // Glass Stopcock Outer Housing Barrel
    const barrelGlassGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.42, 28);
    const barrelGlassMesh = new THREE.Mesh(barrelGlassGeo, glassMat);
    barrelGlassMesh.rotation.z = Math.PI / 2;
    barrelGlassMesh.position.set(0, stopcockY, 0);
    barrelGlassMesh.renderOrder = 4;
    buretteGroup.add(barrelGlassMesh);

    // PTFE Inner Plug Core
    const innerPlugGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.44, 28);
    const innerPlugMesh = new THREE.Mesh(innerPlugGeo, stopcockMat);
    innerPlugMesh.rotation.z = Math.PI / 2;
    innerPlugMesh.position.set(0, stopcockY, 0);
    buretteGroup.add(innerPlugMesh);

    // Retaining O-Ring Washer & Nut on Left Side
    const nutGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.06, 24);
    const nutMesh = new THREE.Mesh(nutGeo, stopcockMat);
    nutMesh.rotation.z = Math.PI / 2;
    nutMesh.position.set(-0.19, stopcockY, 0);
    buretteGroup.add(nutMesh);

    // Dedicated Material with Hover Emissive Highlight for Interactive Handle
    const stopcockHandleMat = new THREE.MeshStandardMaterial({
      color: 0xd94813,
      roughness: 0.35,
      metalness: 0.15,
      emissive: 0x000000,
    });

    // Rotating Valve Key / Handle on Right Side
    const valveHandleGroup = new THREE.Group();
    valveHandleGroup.position.set(0, stopcockY, 0);

    const handleStemGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.46, 24);
    const handleStemMesh = new THREE.Mesh(handleStemGeo, stopcockHandleMat);
    handleStemMesh.rotation.x = Math.PI / 2;
    valveHandleGroup.add(handleStemMesh);

    const handleWingGeo = new THREE.BoxGeometry(0.42, 0.18, 0.08);
    const handleWingMesh = new THREE.Mesh(handleWingGeo, stopcockHandleMat);
    handleWingMesh.position.set(0.19, 0, 0);
    handleWingMesh.rotation.y = Math.PI / 2;
    valveHandleGroup.add(handleWingMesh);

    buretteGroup.add(valveHandleGroup);

    // Invisible generous hitbox for responsive clicking & dragging on touch/desktop
    const stopcockHitGeo = new THREE.BoxGeometry(0.55, 0.40, 0.40);
    const stopcockHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const stopcockHitMesh = new THREE.Mesh(stopcockHitGeo, stopcockHitMat);
    stopcockHitMesh.position.set(0.14, stopcockY, 0);
    buretteGroup.add(stopcockHitMesh);

    const stopcockInteractables: THREE.Object3D[] = [
      stopcockHitMesh,
      handleWingMesh,
      handleStemMesh,
      innerPlugMesh,
      barrelGlassMesh,
    ];

    // Precision Glass Capillary Jet Tip below Stopcock
    const jetTipGeo = new THREE.CylinderGeometry(0.052, 0.030, 0.58, 28);
    const jetTipMesh = new THREE.Mesh(jetTipGeo, glassMat);
    jetTipMesh.position.set(0, 1.70, 0);
    jetTipMesh.renderOrder = 4;
    buretteGroup.add(jetTipMesh);

    scene.add(buretteGroup);

    // 10. Refined 250 mL Erlenmeyer Flask & GUARANTEED 100% VISIBLE FLUID
    const flaskGroup = new THREE.Group();
    const flaskBaseY = baseTopY; // Exactly 0.170 - Sits cleanly flush on top of the solid black base!
    flaskGroup.position.set(-0.55, flaskBaseY, 0);

    // Erlenmeyer Flask Geometry Spline - bottom exterior at y = 0.00 touches base plate, bottom interior at y = 0.035
    const flaskPoints: THREE.Vector2[] = [];
    flaskPoints.push(new THREE.Vector2(0, 0.00));
    flaskPoints.push(new THREE.Vector2(0.92, 0.00)); // Flat base resting solidly on top of black base plate
    flaskPoints.push(new THREE.Vector2(0.92, 0.08)); // Rounded heel
    flaskPoints.push(new THREE.Vector2(0.33, 1.08)); // Conical body
    flaskPoints.push(new THREE.Vector2(0.33, 1.48)); // Cylindrical neck
    flaskPoints.push(new THREE.Vector2(0.38, 1.51)); // Flared lip
    flaskPoints.push(new THREE.Vector2(0.35, 1.54));
    flaskPoints.push(new THREE.Vector2(0.30, 1.52));
    flaskPoints.push(new THREE.Vector2(0.30, 1.08)); // Inner neck
    flaskPoints.push(new THREE.Vector2(0.86, 0.10)); // Inner conical wall
    flaskPoints.push(new THREE.Vector2(0.86, 0.035)); // Inner glass bottom heel
    flaskPoints.push(new THREE.Vector2(0, 0.035)); // Inner glass bottom center (3.5mm thick bottom)

    const flaskGeo = new THREE.LatheGeometry(flaskPoints, 48);

    // 10a. Flask Inner/Back Glass Shell (Rendered first at renderOrder 1)
    const flaskBackMesh = new THREE.Mesh(flaskGeo, glassBackMat);
    flaskBackMesh.renderOrder = 1;
    flaskGroup.add(flaskBackMesh);

    // 10b. Conical Liquid Frustum inside Erlenmeyer Flask (Rendered second at renderOrder 2 with depthWrite: true)
    // Tapers along the inner conical glass wall: botR = 0.85, topR decreases as height increases.
    // Mutates a single pre-allocated BufferGeometry in place to avoid per-frame geometry allocation.
    const flaskFluidGeo = new THREE.CylinderGeometry(1, 1, 1, 48);
    const flaskFluidBasePos = new Float32Array(
      (flaskFluidGeo.attributes.position as THREE.BufferAttribute).array as Float32Array
    );
    const updateFlaskFluidGeometry = (h: number) => {
      const botR = 0.85;
      const topR = Math.max(0.31, 0.85 - (h / 1.0) * 0.52);
      const posAttr = flaskFluidGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = flaskFluidBasePos[i * 3];
        const by = flaskFluidBasePos[i * 3 + 1];
        const bz = flaskFluidBasePos[i * 3 + 2];
        const radius = by > 0 ? topR : botR;
        posAttr.setXYZ(i, bx * radius, by * h, bz * radius);
      }
      posAttr.needsUpdate = true;
      flaskFluidGeo.computeVertexNormals();
      flaskFluidGeo.computeBoundingSphere();
    };

    let currentFluidH = 0.38; // Initial height for 25 mL acid solution
    updateFlaskFluidGeometry(currentFluidH);

    // High-visibility aqueous physical liquid material: depthWrite: true ensures it is NEVER culled by glass!
    const flaskFluidMat = new THREE.MeshPhysicalMaterial({
      color: 0xdfeff9, // Lighter water blue #DFEFF9
      roughness: 0.06,
      metalness: 0.02,
      transparent: true,
      opacity: 0.85, // Rich, tangible aqueous body visible from every angle
      depthWrite: true,
    });
    const flaskFluidMesh = new THREE.Mesh(flaskFluidGeo, flaskFluidMat);
    flaskFluidMesh.position.set(0, 0.035 + currentFluidH / 2, 0);
    flaskFluidMesh.renderOrder = 2;
    flaskGroup.add(flaskFluidMesh);

    // 10c. Liquid Top Surface Meniscus Disk (Reflective, clear, distinct liquid level)
    const topSurfaceGeo = new THREE.CircleGeometry(1, 48);
    const topSurfaceMat = new THREE.MeshPhysicalMaterial({
      color: 0xebf5fc,
      roughness: 0.03,
      metalness: 0.05,
      transparent: true,
      opacity: 0.92,
      depthWrite: true,
    });
    const liquidSurfaceMesh = new THREE.Mesh(topSurfaceGeo, topSurfaceMat);
    liquidSurfaceMesh.rotation.x = -Math.PI / 2;
    const initialTopR = 0.85 - (currentFluidH / 1.0) * 0.52;
    liquidSurfaceMesh.scale.set(initialTopR, initialTopR, 1);
    liquidSurfaceMesh.position.set(0, 0.035 + currentFluidH, 0);
    liquidSurfaceMesh.renderOrder = 2;
    flaskGroup.add(liquidSurfaceMesh);

    // Meniscus perimeter boundary ring where liquid wets the glass
    const meniscusRimGeo = new THREE.TorusGeometry(1, 0.012, 12, 48);
    const meniscusRimMat = new THREE.MeshStandardMaterial({
      color: 0xb3ddf5,
      transparent: true,
      opacity: 0.85,
    });
    const meniscusRimMesh = new THREE.Mesh(meniscusRimGeo, meniscusRimMat);
    meniscusRimMesh.rotation.x = Math.PI / 2;
    meniscusRimMesh.scale.set(initialTopR, initialTopR, 1);
    meniscusRimMesh.position.set(0, 0.035 + currentFluidH, 0);
    meniscusRimMesh.renderOrder = 2;
    flaskGroup.add(meniscusRimMesh);

    // 10d. Magnetic Stir Bar (Submerged at the bottom of the liquid)
    const stirBarGeo = new THREE.CapsuleGeometry(0.045, 0.28, 8, 16);
    const stirBarMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc, // Pure white PTFE
      roughness: 0.22,
      metalness: 0.05,
    });
    const stirBarMesh = new THREE.Mesh(stirBarGeo, stirBarMat);
    stirBarMesh.rotation.z = Math.PI / 2;
    stirBarMesh.position.set(0, 0.080, 0);
    stirBarMesh.castShadow = true;
    stirBarMesh.renderOrder = 3;
    flaskGroup.add(stirBarMesh);

    // Surface Ripple Ring when droplet lands
    const rippleGeo = new THREE.RingGeometry(0.015, 0.045, 36);
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
    rippleMesh.rotation.x = -Math.PI / 2;
    rippleMesh.position.set(0, 0.035 + currentFluidH + 0.002, 0);
    rippleMesh.renderOrder = 3;
    flaskGroup.add(rippleMesh);

    // 10e. Transient Localized Droplet Plumes (Realistic Multi-Indicator Mixing Kinetics)
    // When droplets of NaOH strike the acidic solution, localized indicator flashes
    // vibrant color at the contact point and swirls with the magnetic vortex before neutralizing.
    const plumeCanvas = document.createElement('canvas');
    plumeCanvas.width = 256;
    plumeCanvas.height = 256;
    const pCtx = plumeCanvas.getContext('2d')!;
    const pGrad = pCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
    pGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)'); // Saturated core
    pGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0.92)'); // Vibrant indicator plume
    pGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.55)'); // Soft swirling margin
    pGrad.addColorStop(0.85, 'rgba(255, 255, 255, 0.15)');
    pGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pCtx.fillStyle = pGrad;
    pCtx.fillRect(0, 0, 256, 256);

    const plumeTex = new THREE.CanvasTexture(plumeCanvas);
    const plumeGeo = new THREE.PlaneGeometry(0.48, 0.48);

    interface ActivePlume {
      mesh: THREE.Mesh;
      active: boolean;
      life: number;
      maxLife: number;
      scale: number;
      angle: number;
      radius: number;
      baseX: number;
      baseZ: number;
    }

    const MAX_PLUMES = 8;
    const plumePool: ActivePlume[] = [];
    for (let i = 0; i < MAX_PLUMES; i++) {
      const pMat = new THREE.MeshBasicMaterial({
        map: plumeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const pMesh = new THREE.Mesh(plumeGeo, pMat);
      pMesh.rotation.x = -Math.PI / 2;
      pMesh.visible = false;
      pMesh.renderOrder = 3;
      flaskGroup.add(pMesh);
      plumePool.push({
        mesh: pMesh,
        active: false,
        life: 0,
        maxLife: 1.0,
        scale: 0.50,
        angle: 0,
        radius: 0.05,
        baseX: 0,
        baseZ: 0,
      });
    }

    // 10f. Flask Outer/Front Glass Shell (Rendered last at renderOrder 4 so liquid inside is 100% visible)
    const flaskFrontMesh = new THREE.Mesh(flaskGeo, glassMat);
    flaskFrontMesh.castShadow = true;
    flaskFrontMesh.renderOrder = 4;
    flaskGroup.add(flaskFrontMesh);

    scene.add(flaskGroup);

    // 10g. 3D Glass Combination pH Electrode (All the way down submerged inside flask solution)
    const electrodeGroup = new THREE.Group();

    // Cast-iron bosshead on vertical retort rod at x = -2.25, y = 2.15
    const bossCollarGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.12, 16);
    const bossCollarMesh = new THREE.Mesh(bossCollarGeo, castIronMat);
    bossCollarMesh.position.set(-2.25, 2.15, 0);
    electrodeGroup.add(bossCollarMesh);

    // Stainless steel mounting arm extending from retort rod across to flask mouth holding collar
    const electrodeArmLength = 1.88;
    const electrodeArmGeo = new THREE.CylinderGeometry(0.018, 0.018, electrodeArmLength, 16);
    const electrodeArmMesh = new THREE.Mesh(electrodeArmGeo, steelRodMat);
    electrodeArmMesh.rotation.z = Math.PI / 2;
    electrodeArmMesh.position.set(-1.31, 2.15, -0.02);
    electrodeGroup.add(electrodeArmMesh);

    // Electrode Clamp Jaw Collar holding the probe stem firmly above flask mouth
    const electrodeCollarGeo = new THREE.CylinderGeometry(0.040, 0.040, 0.10, 16);
    const electrodeCollarMesh = new THREE.Mesh(electrodeCollarGeo, castIronMat);
    electrodeCollarMesh.position.set(-0.38, 2.15, -0.02);
    electrodeGroup.add(electrodeCollarMesh);

    // Upper cable strain relief cap & boot
    const capGeo = new THREE.CylinderGeometry(0.034, 0.028, 0.12, 16);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
    const capMesh = new THREE.Mesh(capGeo, capMat);
    capMesh.position.set(-0.38, 2.22, -0.02);
    electrodeGroup.add(capMesh);

    // Long borosilicate & epoxy composite electrode body stem reaching ALL THE WAY DOWN into flask liquid
    // Top at y = 2.18, Bottom at y = 0.35 (Total vertical length = 1.83 units)
    const stemLength = 1.83;
    const stemGeo = new THREE.CylinderGeometry(0.024, 0.024, stemLength, 24);
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.25,
      metalness: 0.15,
    });
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    // Center at y = 1.265, slightly angled down into the liquid body
    stemMesh.position.set(-0.365, 1.265, -0.02);
    stemMesh.rotation.z = -0.016;
    electrodeGroup.add(stemMesh);

    // Ceramic Porous Liquid Junction Ring (Submerged inside liquid)
    const junctionGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.04, 24);
    const junctionMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const junctionMesh = new THREE.Mesh(junctionGeo, junctionMat);
    junctionMesh.position.set(-0.35, 0.38, -0.02);
    electrodeGroup.add(junctionMesh);

    // Sensitive pH Glass Bulb (Submerged deep into bottom liquid body, safely above stir bar)
    const bulbGeo = new THREE.SphereGeometry(0.034, 24, 24);
    const bulbMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.04,
      metalness: 0.08,
      transparent: true,
      opacity: 0.72,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 0.95,
      ior: 1.48,
    });
    const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
    bulbMesh.position.set(-0.35, 0.32, -0.02); // Deeply submerged in flask solution!
    electrodeGroup.add(bulbMesh);

    // Internal Silver/Silver Chloride (Ag/AgCl) Reference Wire inside glass probe
    const wireGeo = new THREE.CylinderGeometry(0.005, 0.005, 1.70, 8);
    const wireMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.1 });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    wireMesh.position.set(-0.365, 1.24, -0.02);
    wireMesh.rotation.z = -0.016;
    electrodeGroup.add(wireMesh);

    // Flexible curved BNC Cable arching gracefully from electrode head over to the vertical pH meter
    const cableCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.38, 2.22, -0.02),
      new THREE.Vector3(0.25, 1.55, 0.05),
      new THREE.Vector3(0.87, 0.98, 0.12)
    );
    const cableGeo = new THREE.TubeGeometry(cableCurve, 28, 0.012, 8, false);
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const cableMesh = new THREE.Mesh(cableGeo, cableMat);
    electrodeGroup.add(cableMesh);

    scene.add(electrodeGroup);

    // 10h. Benchtop Digital pH Meter Console Unit - VERTICAL STANDING & ULTRA-VISIBLE DISPLAY
    const meterGroup = new THREE.Group();
    // Positioned beside the flask on top of the black base, matching reference image
    meterGroup.position.set(1.05, 0.17, 0.12);
    meterGroup.rotation.y = -0.15; // Gently angled toward user camera
    meterGroup.rotation.x = -0.03; // Very slight ergonomic tilt, directly facing camera eye level

    // Heavy Cast Instrument Pedestal Base
    const standBaseGeo = new THREE.BoxGeometry(0.76, 0.04, 0.30);
    const standBaseMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      metalness: 0.2,
    });
    const standBaseMesh = new THREE.Mesh(standBaseGeo, standBaseMat);
    standBaseMesh.position.set(0, 0.02, 0);
    standBaseMesh.castShadow = true;
    standBaseMesh.receiveShadow = true;
    meterGroup.add(standBaseMesh);

    // Upright Vertical Meter Housing Body
    const meterHousingGeo = new THREE.BoxGeometry(0.72, 0.80, 0.18);
    const meterHousingMat = new THREE.MeshStandardMaterial({
      color: 0xe2ded4, // Professional laboratory putty casing
      roughness: 0.32,
      metalness: 0.08,
    });
    const meterHousingMesh = new THREE.Mesh(meterHousingGeo, meterHousingMat);
    meterHousingMesh.position.set(0, 0.40, 0);
    meterHousingMesh.castShadow = true;
    meterHousingMesh.receiveShadow = true;
    meterGroup.add(meterHousingMesh);

    // Dark Slate Front Bezel Faceplate
    const bezelGeo = new THREE.BoxGeometry(0.68, 0.76, 0.02);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a, // Obsidian dark instrument bezel
      roughness: 0.35,
    });
    const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
    bezelMesh.position.set(0, 0.40, 0.095);
    meterGroup.add(bezelMesh);

    // Rear A-Frame Kickstand / Easel Support
    const kickstandGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.55, 12);
    const kickstandMesh = new THREE.Mesh(kickstandGeo, steelRodMat);
    kickstandMesh.rotation.x = 0.55;
    kickstandMesh.position.set(0, 0.26, -0.14);
    meterGroup.add(kickstandMesh);

    // High-Resolution 2D Canvas for Live Digital LCD Display (1024 x 800 Ultra-Sharp Retina)
    const meterCanvas = document.createElement('canvas');
    meterCanvas.width = 1024;
    meterCanvas.height = 800;
    const mCtx = meterCanvas.getContext('2d')!;

    const updateMeterDisplay = (ph: number, tempC: number = 25.0, masked: boolean = false) => {
      // 1. Light Laboratory LCD Screen Background
      mCtx.fillStyle = masked ? '#fef3c7' : '#edf3eb'; // Amber tint when masked in Strict Optical mode
      mCtx.fillRect(0, 0, 1024, 800);

      // 2. High-Contrast Outer Border Frame
      mCtx.strokeStyle = '#1e293b';
      mCtx.lineWidth = 6;
      mCtx.strokeRect(16, 16, 992, 768);

      // Corner Accent Brackets
      mCtx.strokeStyle = '#0f172a';
      mCtx.lineWidth = 10;
      mCtx.beginPath();
      mCtx.moveTo(16, 70); mCtx.lineTo(16, 16); mCtx.lineTo(70, 16);
      mCtx.moveTo(954, 16); mCtx.lineTo(1008, 16); mCtx.lineTo(1008, 70);
      mCtx.moveTo(16, 730); mCtx.lineTo(16, 784); mCtx.lineTo(70, 784);
      mCtx.moveTo(954, 784); mCtx.lineTo(1008, 784); mCtx.lineTo(1008, 730);
      mCtx.stroke();

      // 3. Top Header Bar (Solid Black Text)
      mCtx.shadowColor = 'transparent';
      mCtx.shadowBlur = 0;
      mCtx.fillStyle = '#0f172a';
      mCtx.font = 'bold 30px "DM Mono", monospace';
      mCtx.fillText('BENCHTOP POTENTIOMETRIC pH METER', 44, 76);

      // Calibration status badge
      mCtx.fillStyle = masked ? '#b45309' : '#15803d';
      mCtx.font = 'bold 28px "DM Mono", monospace';
      mCtx.fillText(masked ? 'STRICT OPTICAL' : 'CAL: OK [100%]', masked ? 680 : 730, 76);

      // Horizontal separator line
      mCtx.strokeStyle = '#94a3b8';
      mCtx.lineWidth = 3;
      mCtx.beginPath();
      mCtx.moveTo(40, 105);
      mCtx.lineTo(984, 105);
      mCtx.stroke();

      // 4. GIANT CRISP DIGITAL pH READOUT (Masked in Strict Optical Exam Mode)
      mCtx.fillStyle = '#0f172a';
      mCtx.font = 'bold 76px "DM Mono", monospace';
      mCtx.fillText('pH', 70, 360);

      mCtx.fillStyle = masked ? '#b45309' : '#000000';
      mCtx.font = masked ? 'bold 160px "DM Mono", monospace' : 'bold 220px "DM Mono", monospace';
      mCtx.fillText(masked ? 'MASKED' : `${ph.toFixed(2)}`, 240, 395);

      // 5. Secondary Environmental & Potential Metrics Box
      mCtx.fillStyle = masked ? '#fde68a' : '#dbe4d9';
      mCtx.fillRect(40, 480, 944, 130);
      mCtx.strokeStyle = '#94a3b8';
      mCtx.lineWidth = 3;
      mCtx.strokeRect(40, 480, 944, 130);

      // Crisp Black Telemetry
      mCtx.fillStyle = '#000000';
      mCtx.font = 'bold 36px "DM Mono", monospace';
      mCtx.fillText(`ATC: ${tempC.toFixed(1)}°C`, 64, 560);

      const nernstMv = (7.0 - ph) * 59.16;
      mCtx.fillStyle = '#000000';
      mCtx.font = 'bold 36px "DM Mono", monospace';
      mCtx.fillText(
        masked ? 'NERNST: ---- mV' : `NERNST: ${nernstMv >= 0 ? '+' : ''}${nernstMv.toFixed(1)} mV`,
        420,
        560
      );

      // Sensor Stability Indicator
      mCtx.fillStyle = masked ? '#92400e' : '#166534';
      mCtx.font = 'bold 32px "DM Mono", monospace';
      mCtx.fillText(masked ? 'BLIND EXAM' : 'STABLE [✓]', masked ? 750 : 780, 560);

      // 6. Technical Scale Indicator
      mCtx.fillStyle = '#475569';
      mCtx.font = 'bold 24px "DM Mono", monospace';
      mCtx.fillText(
        masked
          ? 'STRICT OPTICAL EXAM: RELY ON VISUAL INDICATOR ENDPOINT TRANSITION'
          : 'RANGE: 0.00 – 14.00 pH · RESOLUTION: 0.01 pH · BNC COMBINATION INPUT',
        44,
        725
      );
    };

    updateMeterDisplay(1.00);

    const meterTex = new THREE.CanvasTexture(meterCanvas);
    meterTex.colorSpace = THREE.SRGBColorSpace;
    const meterScreenMat = new THREE.MeshBasicMaterial({
      map: meterTex,
    });
    // Upright Vertical Screen Plane on front face (Facing Camera directly)
    const meterScreenGeo = new THREE.PlaneGeometry(0.64, 0.50);
    const meterScreenMesh = new THREE.Mesh(meterScreenGeo, meterScreenMat);
    meterScreenMesh.position.set(0, 0.48, 0.108); // Elevated upper half of the upright housing
    meterGroup.add(meterScreenMesh);

    // Tactile Keypad Controls on Lower Vertical Front Face (CAL, MODE, READ, SETUP)
    const buttonPanelGeo = new THREE.PlaneGeometry(0.64, 0.16);
    const btnCanvas = document.createElement('canvas');
    btnCanvas.width = 768;
    btnCanvas.height = 220;
    const bCtx = btnCanvas.getContext('2d')!;
    bCtx.fillStyle = '#1e293b'; // Dark slate lower bezel
    bCtx.fillRect(0, 0, 768, 220);
    const btnLabels = ['CAL', 'MODE', 'READ', 'SETUP'];
    btnLabels.forEach((lbl, idx) => {
      const bx = 24 + idx * 186;
      bCtx.fillStyle = '#f1f5f9'; // Crisp light buttons
      bCtx.strokeStyle = '#94a3b8';
      bCtx.lineWidth = 4;
      bCtx.beginPath();
      bCtx.roundRect(bx, 28, 160, 160, 16);
      bCtx.fill();
      bCtx.stroke();

      bCtx.fillStyle = '#0f172a'; // Black text on buttons
      bCtx.font = 'bold 36px "DM Mono", monospace';
      bCtx.textAlign = 'center';
      bCtx.fillText(lbl, bx + 80, 122);
    });
    const btnTex = new THREE.CanvasTexture(btnCanvas);
    btnTex.colorSpace = THREE.SRGBColorSpace;
    const btnMat = new THREE.MeshBasicMaterial({ map: btnTex });
    const btnMesh = new THREE.Mesh(buttonPanelGeo, btnMat);
    btnMesh.position.set(0, 0.14, 0.108); // Lower vertical front face
    meterGroup.add(btnMesh);

    // Top BNC Input Connector Socket where the coaxial cable plugs in
    const bncGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.06, 16);
    const bncMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 });
    const bncMesh = new THREE.Mesh(bncGeo, bncMat);
    bncMesh.position.set(-0.18, 0.81, 0.0);
    meterGroup.add(bncMesh);

    scene.add(meterGroup);
    const MAX_DROPS = 8;
    const dropGeo = new THREE.SphereGeometry(0.024, 16, 16);
    const dropMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f4ff, // Pure clear aqueous specular highlight
      roughness: 0.02,
      metalness: 0.05,
      ior: 1.333,
      reflectivity: 1.0,
      transparent: true,
      opacity: 0.58,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      depthWrite: false,
    });
    const dropPool: THREE.Mesh[] = [];
    for (let i = 0; i < MAX_DROPS; i++) {
      const drop = new THREE.Mesh(dropGeo, dropMat);
      drop.scale.set(0.85, 1.35, 0.85); // Realistic teardrop profile
      drop.visible = false;
      drop.renderOrder = 3;
      scene.add(drop);
      dropPool.push(drop);
    }

    // 11a. Continuous Stream Mesh (unit-height cylinder scaled via .scale.y during STREAM flow)
    const streamGeo = new THREE.CylinderGeometry(0.015, 0.015, 1, 16);
    const streamMesh = new THREE.Mesh(streamGeo, dropMat);
    streamMesh.visible = false;
    streamMesh.renderOrder = 3;
    scene.add(streamMesh);

    // 11b. Physical Hanging Half-Drop Mesh (Suspended on jet tip by surface tension)
    const hangingDropGeo = new THREE.SphereGeometry(0.022, 20, 20);
    const hangingDropMesh = new THREE.Mesh(hangingDropGeo, dropMat);
    hangingDropMesh.scale.set(0.85, 1.35, 0.85); // Teardrop bead
    hangingDropMesh.position.set(-0.55, 1.395, 0); // Positioned directly at the capillary nozzle tip
    hangingDropMesh.visible = false;
    hangingDropMesh.renderOrder = 3;
    scene.add(hangingDropMesh);

    // 12. Animation State Variables
    let lastTime = performance.now();
    let dropTimer = 0;
    let rippleActive = false;
    let rippleScale = 0.5;
    let rippleOpacity = 0;
    let prevHanging = false;
    let lastAnchor = { x: -9999, y: -9999, width: -9999, height: -9999, visible: false };
    let lastMeterPh = -999;
    let lastMeterMasked = false;

    // Render Loop
    let animId = 0;
    let isDisposed = false;
    let isLoopActive = !document.hidden;
    const placementAnimator = createRigPlacementAnimator({ dropHeight: 0.7 });
    const animate = (currentTime: number) => {
      if (!isLoopActive) return;
      animId = requestAnimationFrame(animate);
      placementAnimator.restore();
      const delta = Math.min((currentTime - lastTime) / 1000, 0.1);
      lastTime = currentTime;

      const state = stateRef.current;
      controls.update();

      // Phase 3: Synchronize 3D apparatus group visibility when in Build Rig mode
      const activeIds = stagedIdsRef.current;
      const hasPiece = (id: string) =>
        !activeIds || activeIds.includes(id) || isSlotLivePreviewed(id);
      const hasStand = hasPiece('retort_stand');
      const hasClamp = hasStand && hasPiece('burette_clamp');
      const hasBurette = hasClamp && hasPiece('burette');
      const hasFlask = hasPiece('erlenmeyer');
      const hasElectrode = hasFlask && hasPiece('ph_electrode');
      const hasMeter = hasElectrode && hasPiece('ph_meter');

      standGroup.visible = hasStand;
      bossHeadGroup.visible = hasClamp;
      armMesh.visible = hasClamp;
      clampJawsGroup.visible = hasClamp;
      buretteGroup.visible = hasBurette;
      flaskGroup.visible = hasFlask;
      electrodeGroup.visible = hasElectrode;
      meterGroup.visible = hasMeter;

      // Dynamic Burette Liquid Height (tracks 0–50 mL column independently of cumulative refills)
      const columnDispensed =
        state.columnDispensedMl ?? Math.min(50.0, state.dispensedVolume);
      const fractionRemaining = Math.max(0, 1 - columnDispensed / 50.0);
      const currentLiquidHeight = buretteLength * fractionRemaining;
      buretteLiquidMesh.scale.set(1, fractionRemaining, 1);
      const liquidCenterY = 2.45 + (buretteLength * fractionRemaining) / 2;
      buretteLiquidMesh.position.y = liquidCenterY;

      // Meniscus Position
      const meniscusY = 2.45 + currentLiquidHeight - 0.006;
      meniscusMesh.position.y = meniscusY;
      meniscusMesh.visible = fractionRemaining > 0.01;

      // Stopcock rotation animation (0 deg = closed, 36 deg = dropwise throttled, 90 deg = stream open, 22.5 deg = half-drop cracked)
      const targetAngle =
        state.flowMode === 'STREAM'
          ? Math.PI / 2
          : state.flowMode === 'DROPWISE'
          ? Math.PI / 5
          : state.hasHangingHalfDrop
          ? Math.PI / 8
          : 0;
      valveHandleGroup.rotation.x = THREE.MathUtils.damp(
        valveHandleGroup.rotation.x,
        targetAngle,
        14,
        delta
      );

      // Dynamic Flask Liquid Volume & Surface Height (Rises visibly up to 100 mL total dispensed)
      const targetFluidH = Math.min(0.84, 0.38 + (state.dispensedVolume / 50.0) * 0.38);
      if (Math.abs(currentFluidH - targetFluidH) > 0.002) {
        currentFluidH = targetFluidH;
        updateFlaskFluidGeometry(currentFluidH);
        flaskFluidMesh.position.set(0, 0.035 + currentFluidH / 2, 0);

        const currentTopR = Math.max(0.31, 0.85 - (currentFluidH / 1.0) * 0.52);
        liquidSurfaceMesh.scale.set(currentTopR, currentTopR, 1);
        liquidSurfaceMesh.position.set(0, 0.035 + currentFluidH, 0);

        meniscusRimMesh.scale.set(currentTopR, currentTopR, 1);
        meniscusRimMesh.position.set(0, 0.035 + currentFluidH, 0);
      }

      // Solution Chemical Color in Flask
      const ph = calculateTitrationPh(
        state.dispensedVolume,
        state.acidVolume,
        state.acidConcentration,
        state.baseConcentration,
        state.acidType
      );
      const redoxContext =
        state.acidType === 'redox_oxalate'
          ? {
              dispensedVolume: state.dispensedVolume,
              equivalenceVolume: equivalenceVolumeRef.current,
            }
          : undefined;
      const colorProfile = getIndicatorColor(state.indicator, ph, false, redoxContext);
      flaskFluidMat.color.setHex(colorProfile.threeColor);
      flaskFluidMat.opacity = colorProfile.opacity;
      topSurfaceMat.color.setHex(colorProfile.threeColor);
      topSurfaceMat.opacity = Math.min(0.96, colorProfile.opacity + 0.08);
      meniscusRimMat.color.setHex(colorProfile.threeColor);

      // Refresh 3D Benchtop Digital pH Meter Display
      const isMeterMasked = hideDigitalPhRef.current;
      if (Math.abs(ph - lastMeterPh) >= 0.01 || isMeterMasked !== lastMeterMasked) {
        lastMeterPh = ph;
        lastMeterMasked = isMeterMasked;
        updateMeterDisplay(ph, 25.0, isMeterMasked);
        meterTex.needsUpdate = true;
      }

      // Check whether solution is prior to the active indicator's complete alkaline/basic transition
      const isPriorToTransition = (
        (state.indicator === 'phenolphthalein' && ph < 8.2) ||
        (state.indicator === 'bromothymol_blue' && ph < 7.6) ||
        (state.indicator === 'starch' && ph < 7.0) ||
        (state.indicator === 'kmno4' &&
          (state.acidType === 'redox_oxalate'
            ? state.dispensedVolume < equivalenceVolumeRef.current
            : state.dispensedVolume <= 0)) ||
        (state.indicator === 'methyl_orange' && ph < 4.4)
      );

      // Magnetic Stir Bar Rotation (submerged at bottom)
      if (state.isStirring) {
        const stirSpeed = (state.stirrerSpeed / 60) * Math.PI * 2 * 0.4;
        stirBarMesh.rotation.y += stirSpeed * delta;
        liquidSurfaceMesh.rotation.z += 0.6 * delta;
      }

      // Droplet Spawning & Physics
      const tipY = 1.44;
      const flaskSurfaceWorldY = flaskBaseY + 0.035 + currentFluidH;

      const isStreaming = state.flowMode === 'STREAM' && fractionRemaining > 0 && hasBurette;
      streamMesh.visible = isStreaming;
      if (isStreaming) {
        const streamHeight = Math.max(0.01, tipY - flaskSurfaceWorldY);
        streamMesh.scale.set(1, streamHeight, 1);
        streamMesh.position.set(-0.55, (tipY + flaskSurfaceWorldY) / 2, 0);
      }

      if (state.flowMode !== 'CLOSED' && fractionRemaining > 0) {
        const dropInterval = state.flowMode === 'STREAM' ? 0.04 : 0.45;
        dropTimer += delta;

        if (dropTimer >= dropInterval) {
          dropTimer = 0;
          const freeDrop = dropPool.find((d) => !d.visible);
          if (freeDrop) {
            freeDrop.visible = true;
            freeDrop.position.set(-0.55, tipY, 0);
          }
        }
      }

      // Update active drops in flight
      dropPool.forEach((drop) => {
        if (drop.visible) {
          drop.position.y -= (state.flowMode === 'STREAM' ? 4.8 : 3.8) * delta;
          if (drop.position.y <= flaskSurfaceWorldY) {
            drop.visible = false;
            rippleActive = true;
            rippleScale = 0.4;
            rippleOpacity = 0.85;

            // Trigger Transient Localized Plume
            if (isPriorToTransition) {
              const freePlume = plumePool.find((p) => !p.active) || plumePool[0];
              const burstProfile = getIndicatorColor(state.indicator, ph, true);
              (freePlume.mesh.material as THREE.MeshBasicMaterial).color.setHex(burstProfile.threeColor);
              // Calculate dispersion duration based on proximity to equivalence point
              const volumeRemaining = Math.max(
                0,
                equivalenceVolumeRef.current - state.dispensedVolume
              );
              let plumeDuration = 0.45;
              if (volumeRemaining < 1.0) {
                // Near equivalence: up to 3.2 seconds
                plumeDuration = 2.2 + (1.0 - volumeRemaining) * 1.0;
              } else if (volumeRemaining < 5.0) {
                // Approaching equivalence: 0.8s - 1.8s
                plumeDuration = 0.8 + (5.0 - volumeRemaining) * 0.28;
              }

              // Realistic fluid impact landing position with subtle random offset
              const randAngle = Math.random() * Math.PI * 2;
              const randR = 0.02 + Math.random() * 0.08;
              const hitX = Math.cos(randAngle) * randR;
              const hitZ = Math.sin(randAngle) * randR;

              freePlume.active = true;
              freePlume.life = plumeDuration;
              freePlume.maxLife = plumeDuration;
              freePlume.scale = 0.50;
              freePlume.angle = randAngle;
              freePlume.radius = randR;
              freePlume.baseX = hitX;
              freePlume.baseZ = hitZ;
              freePlume.mesh.visible = true;
              (freePlume.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
              freePlume.mesh.scale.set(0.50, 0.50, 1);
              freePlume.mesh.position.set(hitX, 0.035 + currentFluidH + 0.005, hitZ);
            }

            if (onDropLandedRef.current) {
              onDropLandedRef.current();
            }
          }
        }
      });

      // Update Physical Hanging Half-Drop (Suspended on capillary tip by surface tension)
      const hasHanging = !!state.hasHangingHalfDrop;
      hangingDropMesh.visible = hasHanging && hasBurette;
      if (hasHanging && hasBurette) {
        const wobble = 1.0 + Math.sin(currentTime * 0.008) * 0.05;
        hangingDropMesh.scale.set(0.85 * wobble, 1.35 * (2.0 - wobble), 0.85 * wobble);
      }

      // Detect Touch-Off / Wash Down transition (hanging drop transferred into flask solution)
      if (prevHanging && !hasHanging && hasBurette) {
        rippleActive = true;
        rippleScale = 0.35;
        rippleOpacity = 0.90;

        if (isPriorToTransition) {
          const freePlume = plumePool.find((p) => !p.active) || plumePool[0];
          const burstProfile = getIndicatorColor(state.indicator, ph, true);
          (freePlume.mesh.material as THREE.MeshBasicMaterial).color.setHex(burstProfile.threeColor);
          const volumeRemaining = Math.max(
            0,
            equivalenceVolumeRef.current - state.dispensedVolume
          );
          let plumeDuration = 0.45;
          if (volumeRemaining < 1.0) {
            plumeDuration = 2.4 + (1.0 - volumeRemaining) * 1.0;
          } else if (volumeRemaining < 5.0) {
            plumeDuration = 0.9 + (5.0 - volumeRemaining) * 0.28;
          }

          const randAngle = Math.random() * Math.PI * 2;
          const randR = 0.02 + Math.random() * 0.06;
          const hitX = Math.cos(randAngle) * randR;
          const hitZ = Math.sin(randAngle) * randR;

          freePlume.active = true;
          freePlume.life = plumeDuration;
          freePlume.maxLife = plumeDuration;
          freePlume.scale = 0.45;
          freePlume.angle = randAngle;
          freePlume.radius = randR;
          freePlume.baseX = hitX;
          freePlume.baseZ = hitZ;
          freePlume.mesh.visible = true;
          (freePlume.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
          freePlume.mesh.scale.set(0.45, 0.45, 1);
          freePlume.mesh.position.set(hitX, 0.035 + currentFluidH + 0.005, hitZ);
        }

        if (onDropLandedRef.current) {
          onDropLandedRef.current();
        }
      }
      prevHanging = hasHanging;

      // Liquid Surface Ripple animation
      if (rippleActive) {
        rippleScale += 4.8 * delta;
        rippleOpacity = Math.max(0, rippleOpacity - 3.5 * delta);
        rippleMesh.scale.set(rippleScale, rippleScale, 1);
        rippleMesh.position.y = 0.035 + currentFluidH + 0.002;
        rippleMat.opacity = rippleOpacity;
        const burstProfile = getIndicatorColor(state.indicator, ph, true);
        rippleMat.color.setHex(isPriorToTransition ? 0x38bdf8 : burstProfile.threeColor);

        if (rippleOpacity <= 0.01) {
          rippleActive = false;
        }
      }

      // Update and Animate Transient Localized Plumes (Realistic Multi-Indicator Mixing Kinetics)
      const plumeStirSpeed = (state.stirrerSpeed / 60) * Math.PI * 2 * 0.4;
      plumePool.forEach((plume) => {
        if (plume.active) {
          // If bulk has already permanently transitioned, hide localized burst
          if (!isPriorToTransition) {
            plume.active = false;
            plume.mesh.visible = false;
            return;
          }

          if (state.isStirring) {
            // Convective mixing: plume swirls around the magnetic vortex, expands, and neutralizes
            plume.life -= delta;
            plume.angle += plumeStirSpeed * delta * 0.8;
            plume.radius = Math.min(0.60, plume.radius + delta * 0.10);
            plume.scale += delta * (0.85 / plume.maxLife);

            const px = Math.cos(plume.angle) * plume.radius;
            const pz = Math.sin(plume.angle) * plume.radius;
            plume.mesh.position.set(px, 0.035 + currentFluidH + 0.005, pz);
            plume.mesh.rotation.z += plumeStirSpeed * delta * 0.6;
          } else {
            // Unstirred diffusion: 3.5x slower decay, static position on surface
            plume.life -= delta * 0.32;
            plume.scale += delta * 0.05;
            plume.mesh.position.set(plume.baseX, 0.035 + currentFluidH + 0.005, plume.baseZ);
          }

          const progress = Math.max(0, plume.life / plume.maxLife);
          (plume.mesh.material as THREE.MeshBasicMaterial).opacity = Math.pow(progress, 0.75) * 0.92;
          plume.mesh.scale.set(plume.scale, plume.scale, 1);

          if (plume.life <= 0) {
            plume.active = false;
            plume.mesh.visible = false;
          }
        }
      });

      // Project Burette Viewfinder Anchor to 2D Screen - Compact Square
      if (onBuretteAnchorUpdateRef.current && container) {
        _projCenter.set(-0.55, 4.4, 0).project(camera);
        _projTop.set(-0.55, 4.54, 0).project(camera);
        _projBot.set(-0.55, 4.26, 0).project(camera);

        const w = container.clientWidth;
        const h = container.clientHeight;

        const screenX = (_projCenter.x * 0.5 + 0.5) * w;
        const screenY = (-(_projCenter.y * 0.5) + 0.5) * h;
        const topY = (-(_projTop.y * 0.5) + 0.5) * h;
        const botY = (-(_projBot.y * 0.5) + 0.5) * h;
        // Exactly equal width and height: a compact square (approx 18-20px)
        const squareSize = Math.max(16, Math.min(22, Math.round(Math.abs(botY - topY) * 0.65)));
        const isVisible = _projCenter.z < 1.0;

        if (
          Math.abs(lastAnchor.x - screenX) > 0.5 ||
          Math.abs(lastAnchor.y - screenY) > 0.5 ||
          Math.abs(lastAnchor.width - squareSize) > 0.5 ||
          lastAnchor.visible !== isVisible
        ) {
          lastAnchor = {
            x: screenX,
            y: screenY,
            width: squareSize,
            height: squareSize,
            visible: isVisible,
          };

          onBuretteAnchorUpdateRef.current(lastAnchor);
        }
      }

      placementAnimator.apply(
        [
          { id: 'retort_stand', objects: [standGroup], anchor: [-2.25, 2.2, 0] },
          {
            id: 'burette_clamp',
            objects: [bossHeadGroup, armMesh, clampJawsGroup],
            anchor: [-1.4, 4.4, 0],
          },
          { id: 'burette', objects: [buretteGroup], anchor: [-0.55, 3.85, 0] },
          { id: 'erlenmeyer', objects: [flaskGroup], anchor: [-0.55, 1.05, 0] },
          { id: 'ph_electrode', objects: [electrodeGroup], anchor: [-1.15, 1.65, 0] },
          { id: 'ph_meter', objects: [meterGroup], anchor: [1.05, 0.85, 0.12] },
        ],
        camera,
        renderer.domElement
      );
      renderer.render(scene, camera);
      placementAnimator.restore();
    };

    const detachContextHandlers = attachWebGLContextHandlers(
      renderer.domElement,
      () => {
        isLoopActive = false;
        cancelAnimationFrame(animId);
      },
      () => {
        if (!isDisposed && !document.hidden && !isLoopActive) {
          isLoopActive = true;
          lastTime = performance.now();
          animId = requestAnimationFrame(animate);
        }
      }
    );

    if (isLoopActive) {
      animId = requestAnimationFrame(animate);
    }

    const unsubscribeVisibility = subscribeCanvasVisibility(container, (visible) => {
      if (visible && !isLoopActive && !isDisposed) {
        isLoopActive = true;
        lastTime = performance.now();
        animId = requestAnimationFrame(animate);
      } else if (!visible && isLoopActive) {
        isLoopActive = false;
        cancelAnimationFrame(animId);
      }
    });

    // Resize Handler (observes container directly so drawer toggles resize canvas immediately)
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', handleResize);

    // Direct Click & Drag Stopcock Manipulation
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isHovering = false;
    let isDragging = false;
    let dragStartY = 0;
    let startFlowMode: FlowMode = 'CLOSED';
    let pointerDownTime = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const domEl = renderer.domElement;

    const onPointerMove = (e: PointerEvent) => {
      const rect = domEl.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (isDragging) {
        const deltaY = dragStartY - e.clientY;
        let newMode: FlowMode = startFlowMode;
        if (deltaY > 45) {
          newMode = 'STREAM';
        } else if (deltaY < -45) {
          newMode = 'CLOSED';
        } else if (deltaY > 12 || deltaY < -12) {
          newMode = 'DROPWISE';
        }
        if (newMode !== stateRef.current.flowMode && onFlowModeChangeRef.current) {
          onFlowModeChangeRef.current(newMode);
        }
        setStopcockHover({
          hovered: true,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
        return;
      }

      let hit = false;
      if (buretteGroup.visible) {
        raycaster.setFromCamera(pointer, camera);
        const intersects = raycaster.intersectObjects(stopcockInteractables, true);
        hit = intersects.length > 0;
      }

      if (hit !== isHovering) {
        isHovering = hit;
        domEl.style.cursor = hit ? 'pointer' : '';
        stopcockHandleMat.emissive.setHex(hit ? 0x662200 : 0x000000);
      }

      if (hit) {
        setStopcockHover({
          hovered: true,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
      } else {
        setStopcockHover((prev) => (prev.hovered ? { ...prev, hovered: false } : prev));
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || !buretteGroup.visible) return;
      const rect = domEl.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const intersects = raycaster.intersectObjects(stopcockInteractables, true);
      if (intersects.length > 0) {
        isDragging = true;
        dragStartY = e.clientY;
        startFlowMode = stateRef.current.flowMode;
        pointerDownTime = performance.now();
        pointerDownPos = { x: e.clientX, y: e.clientY };
        controls.enabled = false;
        e.stopPropagation();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      controls.enabled = true;

      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      const duration = performance.now() - pointerDownTime;

      // Click or short tap without dragging: cycle mode CLOSED -> DROPWISE -> STREAM -> CLOSED
      if (dist < 10 && duration < 600) {
        const currentMode = stateRef.current.flowMode;
        let nextMode: FlowMode = 'CLOSED';
        if (currentMode === 'CLOSED') {
          nextMode = 'DROPWISE';
        } else if (currentMode === 'DROPWISE') {
          nextMode = 'STREAM';
        } else {
          nextMode = 'CLOSED';
        }
        if (onFlowModeChangeRef.current) {
          onFlowModeChangeRef.current(nextMode);
        }
      }
    };

    const onPointerLeave = () => {
      if (isHovering && !isDragging) {
        isHovering = false;
        domEl.style.cursor = '';
        stopcockHandleMat.emissive.setHex(0x000000);
        setStopcockHover((prev) => (prev.hovered ? { ...prev, hovered: false } : prev));
      }
    };

    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointerleave', onPointerLeave);

    return () => {
      isDisposed = true;
      isLoopActive = false;
      unsubscribeVisibility();
      detachContextHandlers();
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      roomEnv.dispose();
      scene.environment?.dispose();
      gradTex.dispose();
      plumeTex.dispose();
      meterTex.dispose();
      btnTex.dispose();
      disposeObject3DTree(scene);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {stopcockHover.hovered && (
        <div
          className="absolute pointer-events-none transition-all duration-75 z-20 flex flex-col gap-0.5 bg-[#141416]/95 text-white border border-[#404040] shadow-xl rounded px-2.5 py-1.5 backdrop-blur-sm -translate-y-1/2"
          style={{ left: `${stopcockHover.x + 24}px`, top: `${stopcockHover.y}px` }}
        >
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-amber-400 font-bold uppercase tracking-wider">
            <RotateCcw className="w-3 h-3 text-amber-400" />
            <span>PTFE STOPCOCK VALVE</span>
          </div>
          <div className="text-xs font-mono font-semibold text-neutral-200">
            Flow: <span className="text-white font-bold">{titrationState.flowMode}</span>
          </div>
          <div className="text-[10px] font-mono text-neutral-400">
            Click to cycle · Drag to throttle
          </div>
        </div>
      )}
    </div>
  );
};
