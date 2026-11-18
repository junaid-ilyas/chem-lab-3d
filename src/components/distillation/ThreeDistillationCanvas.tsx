import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DistillationState, ReceiverCutId } from '../../types/distillation';
import { BINARY_MIXTURES } from '../../services/distillationChemistry';
import { subscribeCanvasVisibility } from '../../services/canvasVisibility';
import {
  createRigPlacementAnimator,
  isSlotLivePreviewed,
} from '../../services/rigPlacementAnimator';

export type DistillationCameraPreset = 'overview' | 'column' | 'receiver';

interface ThreeDistillationCanvasProps {
  state: DistillationState;
  stagedIds?: string[];
  onSelectReceiver: (cut: ReceiverCutId) => void;
  onReceiverAnchorUpdate?: (anchor: { x: number; y: number; visible: boolean }) => void;
}

// Reusable scratch math objects (zero GC churn inside animation loop)
const _anchorWorldPos = new THREE.Vector3();
const _screenPos = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _vTop = new THREE.Vector3();
const _vBot = new THREE.Vector3();
const _vMid = new THREE.Vector3();

const POT_BUBBLE_COUNT = 32;
const VAPOR_PUFF_COUNT = 26;
const CONDENSATE_DROP_COUNT = 16;
const ESCAPE_MIST_COUNT = 16;
const BOILING_CHIP_COUNT = 12;

export const ThreeDistillationCanvas: React.FC<ThreeDistillationCanvasProps> = ({
  state,
  stagedIds,
  onSelectReceiver,
  onReceiverAnchorUpdate,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<DistillationState>(state);
  stateRef.current = state;

  const stagedIdsRef = useRef<string[] | undefined>(stagedIds);
  stagedIdsRef.current = stagedIds;

  const onSelectReceiverRef = useRef(onSelectReceiver);
  onSelectReceiverRef.current = onSelectReceiver;

  const onAnchorRef = useRef(onReceiverAnchorUpdate);
  onAnchorRef.current = onReceiverAnchorUpdate;

  const [activePreset, setActivePreset] = useState<DistillationCameraPreset | null>('overview');
  const [contextLost, setContextLost] = useState(false);

  const cameraGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(0.05, 2.45, 5.85),
    target: new THREE.Vector3(-0.05, 1.32, 0.0),
    active: false,
  });

  const handleSelectPreset = useCallback((preset: DistillationCameraPreset) => {
    const goal = cameraGoalRef.current;
    if (preset === 'overview') {
      goal.pos.set(0.05, 2.45, 5.85);
      goal.target.set(-0.05, 1.32, 0.0);
    } else if (preset === 'column') {
      goal.pos.set(-0.92, 2.42, 2.75);
      goal.target.set(-1.32, 1.72, 0.0);
    } else if (preset === 'receiver') {
      goal.pos.set(1.45, 1.28, 2.35);
      goal.target.set(1.38, 0.48, 0.0);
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

    // Crisp laboratory scene matching Titration, Salt & Crystallization (no milky haze fog)
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd7d2c3);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    camera.position.set(0.05, 2.45, 5.85);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minDistance = 1.35;
    controls.maxDistance = 9.5;
    controls.target.set(-0.05, 1.32, 0.0);

    const handleControlsStart = () => {
      cameraGoalRef.current.active = false;
      setActivePreset(null);
    };
    controls.addEventListener('start', handleControlsStart);

    // Multi-point high-contrast laboratory lighting matching Crystallization & Salt Analysis
    const ambientLight = new THREE.AmbientLight(0xfffbf2, 0.78);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x3b3832, 0.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.32);
    keyLight.position.set(3.5, 7.2, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.left = -3.8;
    keyLight.shadow.camera.right = 3.8;
    keyLight.shadow.camera.top = 3.8;
    keyLight.shadow.camera.bottom = -3.8;
    keyLight.shadow.camera.near = 1.0;
    keyLight.shadow.camera.far = 16.0;
    keyLight.shadow.bias = -0.0003;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0e7ff, 0.48);
    fillLight.position.set(-4.5, 4.5, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.58);
    rimLight.position.set(0.0, 5.0, -4.5);
    scene.add(rimLight);

    // Benchtop (deep black epoxy resin flush at y = 0, matching Titration table contrast)
    const tableMesh = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.5, 10),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        roughness: 0.85,
        metalness: 0.0,
        envMapIntensity: 0.12,
      })
    );
    tableMesh.position.set(0, -0.25, 0);
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    const tableEdge = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.035, 0.07),
      new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.55,
        metalness: 0.15,
        envMapIntensity: 0.25,
      })
    );
    tableEdge.position.set(0, 0.005, 4.96);
    scene.add(tableEdge);

    // Crisp Laboratory Materials
    const castIronMat = new THREE.MeshStandardMaterial({
      color: 0x1c1e24,
      roughness: 0.65,
      metalness: 0.42,
    });
    const steelRodMat = new THREE.MeshStandardMaterial({
      color: 0xcfd4dc,
      roughness: 0.18,
      metalness: 0.9,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.3,
      metalness: 0.84,
    });
    const clampMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.58,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.85,
      metalness: 0.05,
    });
    const ceramicMat = new THREE.MeshStandardMaterial({
      color: 0xf1efe8,
      roughness: 0.55,
      metalness: 0.05,
    });

    // Crystal-clear front/back borosilicate glass matching Crystallization & Salt Analysis
    const glassFrontMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.18,
      roughness: 0.02,
      metalness: 0.03,
      ior: 1.48,
      clearcoat: 0.75,
      clearcoatRoughness: 0.04,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const glassBackMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.08,
      roughness: 0.05,
      metalness: 0.02,
      depthWrite: false,
      side: THREE.BackSide,
    });
    const groundJointMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.48,
      metalness: 0.05,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const keckClipMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.4,
      metalness: 0.1,
    });

    const POT_X = -1.38;
    const POT_Y = 0.72;
    const COLUMN_BASE_Y = POT_Y + 0.62; // 1.34

    // =========================================================================
    // 1. LEFT & RIGHT RETORT STANDS (ZERO COLLISION WITH MANTLE)
    // =========================================================================
    const leftStandBaseX = -1.94;
    const leftStandBaseZ = -0.68;
    const leftRodX = -1.94;
    const leftRodZ = -0.58;

    const rightStandBaseX = 0.08;
    const rightStandBaseZ = -0.74;
    const rightRodX = 0.08;
    const rightRodZ = -0.64;

    const buildRetortStand = (bx: number, bz: number, rx: number, rz: number, height: number) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.055, 0.48), castIronMat);
      base.position.set(bx, 0.0275, bz);
      base.castShadow = true;
      base.receiveShadow = true;
      scene.add(base);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.06, 16), clampMat);
      collar.position.set(rx, 0.08, rz);
      scene.add(collar);

      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, height, 16), steelRodMat);
      rod.position.set(rx, height / 2 + 0.03, rz);
      rod.castShadow = true;
      scene.add(rod);
    };

    buildRetortStand(leftStandBaseX, leftStandBaseZ, leftRodX, leftRodZ, 2.95);
    buildRetortStand(rightStandBaseX, rightStandBaseZ, rightRodX, rightRodZ, 2.65);

    // Dynamic Left Column Clamp (tracks vertical neck/column height seamlessly)
    const leftClampGroup = new THREE.Group();
    const leftBoss = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.07), clampMat);
    leftClampGroup.add(leftBoss);

    const leftArmDx = POT_X - leftRodX;
    const leftArmDz = 0 - leftRodZ;
    const leftArmLen = Math.hypot(leftArmDx, leftArmDz) - 0.075;
    const leftArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, leftArmLen, 10),
      steelRodMat
    );
    leftArm.position.set(leftArmDx * 0.45, 0, leftArmDz * 0.45);
    leftArm.rotation.x = Math.PI / 2;
    leftArm.rotation.z = -Math.atan2(leftArmDx, leftArmDz);
    leftClampGroup.add(leftArm);

    const leftClampCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.045, 24, 1, true),
      rubberMat
    );
    leftClampCollar.position.set(leftArmDx, 0, leftArmDz);
    leftClampGroup.add(leftClampCollar);
    leftClampGroup.position.set(leftRodX, 1.78, leftRodZ);
    scene.add(leftClampGroup);

    // Dynamic Right Condenser Clamp (rotates perpendicularly around tilted condenser!)
    const rightClampBoss = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.07), clampMat);
    scene.add(rightClampBoss);

    const rightClampArmGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.0, 10);
    const rightClampArm = new THREE.Mesh(rightClampArmGeo, steelRodMat);
    scene.add(rightClampArm);

    const rightClampRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.106, 0.106, 0.055, 24, 1, true),
      rubberMat
    );
    rightClampRing.rotation.z = Math.PI / 2; // local axis along X when wrapped inside holder
    const rightClampHolder = new THREE.Group();
    rightClampHolder.add(rightClampRing);
    scene.add(rightClampHolder);

    // =========================================================================
    // 2. BENCHTOP COOLING WATER MANIFOLD (ANCHORS SILICONE HOSES CLEANLY)
    // =========================================================================
    const manifoldGrp = new THREE.Group();
    manifoldGrp.position.set(-0.35, 0, -1.05);
    const manifoldBlock = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.18), castIronMat);
    manifoldBlock.position.y = 0.04;
    manifoldBlock.castShadow = true;
    manifoldGrp.add(manifoldBlock);

    const inletPortWorld = new THREE.Vector3(-0.1, 0.09, -1.05);
    const drainPortWorld = new THREE.Vector3(-0.6, 0.09, -1.05);

    const portInNipple = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.06, 12), brassMat);
    portInNipple.position.set(0.25, 0.09, 0);
    manifoldGrp.add(portInNipple);

    const portOutNipple = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.06, 12), brassMat);
    portOutNipple.position.set(-0.25, 0.09, 0);
    manifoldGrp.add(portOutNipple);
    scene.add(manifoldGrp);

    // =========================================================================
    // 3. HEATING MANTLE & ROUND-BOTTOM DISTILLATION FLASK
    // =========================================================================
    const mantleGrp = new THREE.Group();
    mantleGrp.position.set(POT_X, 0, 0);

    const mantleBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.49, 0.44, 32),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.5 })
    );
    mantleBody.position.y = 0.22;
    mantleBody.castShadow = true;
    mantleBody.receiveShadow = true;
    mantleGrp.add(mantleBody);

    const mantleTrim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.02, 12, 32), steelRodMat);
    mantleTrim.position.y = 0.44;
    mantleTrim.rotation.x = Math.PI / 2;
    mantleGrp.add(mantleTrim);

    const mantleCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.24, 0.16, 28, 1, true),
      ceramicMat
    );
    mantleCup.position.y = 0.37;
    mantleGrp.add(mantleCup);

    const coilMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      emissive: 0xea580c,
      emissiveIntensity: 0,
      roughness: 0.35,
      metalness: 0.55,
    });
    const heatingCoil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 10, 28), coilMat);
    heatingCoil.position.y = 0.36;
    heatingCoil.rotation.x = Math.PI / 2;
    mantleGrp.add(heatingCoil);

    const mantleDial = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.04, 18), castIronMat);
    mantleDial.rotation.x = Math.PI / 2;
    mantleDial.position.set(0, 0.2, 0.48);
    mantleGrp.add(mantleDial);

    const mantleLedMat = new THREE.MeshStandardMaterial({
      color: 0x3f3f46,
      emissive: 0xf97316,
      emissiveIntensity: 0,
      roughness: 0.3,
    });
    const mantleLed = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), mantleLedMat);
    mantleLed.position.set(0.14, 0.22, 0.47);
    mantleGrp.add(mantleLed);
    scene.add(mantleGrp);

    // Round-bottom flask glass (back + front pass for crisp depth)
    const addGlassPair = (
      geo: THREE.BufferGeometry,
      parent: THREE.Object3D,
      pos: [number, number, number],
      rotZ = 0
    ) => {
      const back = new THREE.Mesh(geo, glassBackMat);
      back.position.set(pos[0], pos[1], pos[2]);
      back.rotation.z = rotZ;
      back.renderOrder = 3;
      parent.add(back);

      const front = new THREE.Mesh(geo, glassFrontMat);
      front.position.set(pos[0], pos[1], pos[2]);
      front.rotation.z = rotZ;
      front.renderOrder = 5;
      parent.add(front);
    };

    const potGlassGroup = new THREE.Group();
    const bulbGeo = new THREE.SphereGeometry(0.35, 32, 24);
    addGlassPair(bulbGeo, potGlassGroup, [POT_X, POT_Y, 0]);

    const neckGeo = new THREE.CylinderGeometry(0.082, 0.088, 0.32, 24, 1, true);
    addGlassPair(neckGeo, potGlassGroup, [POT_X, POT_Y + 0.46, 0]);
    scene.add(potGlassGroup);

    // Ground glass joint + Keck clip at pot-to-column junction
    const potJoint = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.088, 0.1, 24, 1, true),
      groundJointMat
    );
    potJoint.position.set(POT_X, COLUMN_BASE_Y, 0);
    potJoint.renderOrder = 5;
    scene.add(potJoint);

    const potKeck = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.013, 8, 22), keckClipMat);
    potKeck.rotation.x = Math.PI / 2;
    potKeck.position.set(POT_X, COLUMN_BASE_Y + 0.03, 0);
    scene.add(potKeck);

    // Pot internal liquid
    const potLiquidMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.12,
      metalness: 0.0,
      transparent: true,
      opacity: 0.78,
      ior: 1.35,
      depthWrite: false,
    });
    const potLiquidMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.328, 28, 20, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58),
      potLiquidMat
    );
    potLiquidMesh.position.set(POT_X, POT_Y, 0);
    potLiquidMesh.renderOrder = 1;
    scene.add(potLiquidMesh);

    const potMeniscusMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.318, 28),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        roughness: 0.08,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
      })
    );
    potMeniscusMesh.rotation.x = -Math.PI / 2;
    potMeniscusMesh.position.set(POT_X, POT_Y + 0.05, 0);
    potMeniscusMesh.renderOrder = 2;
    scene.add(potMeniscusMesh);

    // Boiling Chips InstancedMesh
    const chipsMesh = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.022, 0),
      ceramicMat,
      BOILING_CHIP_COUNT
    );
    chipsMesh.frustumCulled = false;
    for (let i = 0; i < BOILING_CHIP_COUNT; i++) {
      const ang = (i / BOILING_CHIP_COUNT) * Math.PI * 2 + (i % 3) * 0.4;
      const rad = 0.04 + (i % 4) * 0.032;
      _dummy.position.set(
        POT_X + Math.cos(ang) * rad,
        POT_Y - 0.305 + (i % 2) * 0.008,
        Math.sin(ang) * rad
      );
      _dummy.rotation.set(i * 0.7, i * 1.1, 0);
      _dummy.scale.set(1, 0.75, 1.1);
      _dummy.updateMatrix();
      chipsMesh.setMatrixAt(i, _dummy.matrix);
    }
    chipsMesh.instanceMatrix.needsUpdate = true;
    scene.add(chipsMesh);

    // Boiling Bubbles InstancedMesh
    const bubbleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.1,
      transparent: true,
      opacity: 0.72,
    });
    const bubblesMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.015, 8, 8),
      bubbleMat,
      POT_BUBBLE_COUNT
    );
    bubblesMesh.frustumCulled = false;
    bubblesMesh.renderOrder = 3;
    scene.add(bubblesMesh);
    const bubbleSeeds = Array.from({ length: POT_BUBBLE_COUNT }, (_, i) => ({
      angle: (i / POT_BUBBLE_COUNT) * Math.PI * 2 * 2.3,
      rad: 0.03 + (((i * 37) % 100) / 100) * 0.19,
      phase: i / POT_BUBBLE_COUNT,
      speed: 0.8 + ((i * 19) % 10) * 0.08,
    }));

    // =========================================================================
    // 4. MODULAR COLUMN (SIMPLE ADAPTER vs FRACTIONAL VIGREUX)
    // =========================================================================
    const SIMPLE_COL_H = 0.34;
    const VIGREUX_COL_H = 0.88;

    const simpleColumnGroup = new THREE.Group();
    addGlassPair(
      new THREE.CylinderGeometry(0.068, 0.072, SIMPLE_COL_H, 22, 1, true),
      simpleColumnGroup,
      [POT_X, COLUMN_BASE_Y + SIMPLE_COL_H / 2, 0]
    );
    scene.add(simpleColumnGroup);

    const vigreuxColumnGroup = new THREE.Group();
    addGlassPair(
      new THREE.CylinderGeometry(0.08, 0.08, VIGREUX_COL_H, 24, 1, true),
      vigreuxColumnGroup,
      [POT_X, COLUMN_BASE_Y + VIGREUX_COL_H / 2, 0]
    );

    const prongGeo = new THREE.ConeGeometry(0.015, 0.052, 8);
    const prongInstanced = new THREE.InstancedMesh(prongGeo, groundJointMat, 24);
    for (let i = 0; i < 24; i++) {
      const level = Math.floor(i / 3);
      const ang = (i % 3) * ((Math.PI * 2) / 3) + level * 0.55;
      _dummy.position.set(
        POT_X + Math.cos(ang) * 0.052,
        COLUMN_BASE_Y + 0.11 + level * 0.095,
        Math.sin(ang) * 0.052
      );
      _dummy.rotation.set(0, -ang, Math.PI / 2);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      prongInstanced.setMatrixAt(i, _dummy.matrix);
    }
    prongInstanced.instanceMatrix.needsUpdate = true;
    vigreuxColumnGroup.add(prongInstanced);
    scene.add(vigreuxColumnGroup);

    // =========================================================================
    // 5. STILL HEAD + THERMOMETER (RIGIDLY SEALED TO COLUMN TOP)
    // =========================================================================
    const stillHeadGroup = new THREE.Group();

    const headCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.086, 0.09, 22, 1, true),
      groundJointMat
    );
    headCollar.position.set(0, 0.02, 0);
    stillHeadGroup.add(headCollar);

    const headKeck = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 8, 20), keckClipMat);
    headKeck.rotation.x = Math.PI / 2;
    headKeck.position.set(0, 0.05, 0);
    stillHeadGroup.add(headKeck);

    addGlassPair(
      new THREE.CylinderGeometry(0.068, 0.068, 0.36, 22, 1, true),
      stillHeadGroup,
      [0, 0.2, 0]
    );

    const thermometerCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.05, 0.075, 16),
      rubberMat
    );
    thermometerCap.position.set(0, 0.4, 0);
    stillHeadGroup.add(thermometerCap);

    const thermometerStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.64, 12),
      glassFrontMat
    );
    thermometerStem.position.set(0, 0.49, 0);
    thermometerStem.renderOrder = 6;
    stillHeadGroup.add(thermometerStem);

    const thermFluidMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    const thermMercuryBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.0065, 0.44, 8),
      thermFluidMat
    );
    thermMercuryBar.position.set(0, 0.42, 0);
    stillHeadGroup.add(thermMercuryBar);

    // Textbook bulb placement: directly centered at side-arm vapor takeoff (y = 0.20)
    const thermBulb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), thermFluidMat);
    thermBulb.position.set(0, 0.2, 0);
    stillHeadGroup.add(thermBulb);

    // Short side-arm stub pointing toward condenser joint (exact joint socket at local (0.24, 0.14, 0))
    const headSideArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.26, 18, 1, true),
      glassFrontMat
    );
    headSideArm.position.set(0.13, 0.19, 0);
    headSideArm.rotation.z = Math.PI / 2 - 0.38;
    headSideArm.renderOrder = 5;
    stillHeadGroup.add(headSideArm);

    const headSideCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.075, 18, 1, true),
      groundJointMat
    );
    headSideCollar.position.set(0.24, 0.145, 0);
    headSideCollar.rotation.z = Math.PI / 2 - 0.38;
    stillHeadGroup.add(headSideCollar);

    scene.add(stillHeadGroup);

    // Vapor Plume InstancedMesh
    const vaporMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.9,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    const vaporMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.044, 10, 10),
      vaporMat,
      VAPOR_PUFF_COUNT
    );
    vaporMesh.frustumCulled = false;
    vaporMesh.renderOrder = 2;
    scene.add(vaporMesh);

    // =========================================================================
    // 6. EXACT-SPAN LIEBIG CONDENSER + ANCHORED WATER HOSES
    // =========================================================================
    const P_BOT = new THREE.Vector3(0.76, 1.16, 0); // Fixed lower condenser joint socket

    const condenserGroup = new THREE.Group();
    const BASE_COND_LEN = 2.0;

    const condInnerBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, BASE_COND_LEN, 18, 1, true),
      glassBackMat
    );
    condInnerBack.rotation.z = Math.PI / 2;
    condInnerBack.renderOrder = 3;
    condenserGroup.add(condInnerBack);

    const condInnerFront = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, BASE_COND_LEN, 18, 1, true),
      glassFrontMat
    );
    condInnerFront.rotation.z = Math.PI / 2;
    condInnerFront.renderOrder = 5;
    condenserGroup.add(condInnerFront);

    const condJacketMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.06,
      transparent: true,
      opacity: 0.24,
      clearcoat: 0.8,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const condJacket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.094, 0.094, BASE_COND_LEN - 0.28, 24, 1, true),
      condJacketMat
    );
    condJacket.rotation.z = Math.PI / 2;
    condJacket.renderOrder = 6;
    condenserGroup.add(condJacket);

    // End seal rings of cooling jacket
    const jacketSealL = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.028, 10, 22), groundJointMat);
    jacketSealL.rotation.y = Math.PI / 2;
    condenserGroup.add(jacketSealL);

    const jacketSealR = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.028, 10, 22), groundJointMat);
    jacketSealR.rotation.y = Math.PI / 2;
    condenserGroup.add(jacketSealR);

    // Water inlet (lower end, toward bench) and outlet (upper end, away from head)
    const portLower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.13, 12),
      glassFrontMat
    );
    portLower.rotation.x = -Math.PI / 3;
    condenserGroup.add(portLower);

    const portUpper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.13, 12),
      glassFrontMat
    );
    portUpper.rotation.x = -Math.PI / 3;
    condenserGroup.add(portUpper);

    const lowerBarbAnchor = new THREE.Object3D();
    condenserGroup.add(lowerBarbAnchor);
    const upperBarbAnchor = new THREE.Object3D();
    condenserGroup.add(upperBarbAnchor);

    scene.add(condenserGroup);

    // Silicone Hoses dynamically connecting condenser barbs to benchtop manifold!
    const hoseInMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.62 });
    const hoseOutMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.62 });
    let hoseInMesh: THREE.Mesh | null = null;
    let hoseOutMesh: THREE.Mesh | null = null;
    let builtHoseMode: string | null = null;

    const rebuildCoolingHoses = (modeKey: string) => {
      condenserGroup.updateMatrixWorld(true);
      const lowerWorld = new THREE.Vector3();
      const upperWorld = new THREE.Vector3();
      lowerBarbAnchor.getWorldPosition(lowerWorld);
      upperBarbAnchor.getWorldPosition(upperWorld);

      if (hoseInMesh) {
        scene.remove(hoseInMesh);
        hoseInMesh.geometry.dispose();
      }
      if (hoseOutMesh) {
        scene.remove(hoseOutMesh);
        hoseOutMesh.geometry.dispose();
      }

      const inCurve = new THREE.CatmullRomCurve3([
        lowerWorld.clone(),
        new THREE.Vector3(lowerWorld.x + 0.08, lowerWorld.y * 0.55, -0.55),
        new THREE.Vector3(inletPortWorld.x + 0.04, 0.25, -0.92),
        inletPortWorld.clone(),
      ]);
      hoseInMesh = new THREE.Mesh(new THREE.TubeGeometry(inCurve, 22, 0.016, 8, false), hoseInMat);
      hoseInMesh.castShadow = true;
      scene.add(hoseInMesh);

      const outCurve = new THREE.CatmullRomCurve3([
        upperWorld.clone(),
        new THREE.Vector3(upperWorld.x - 0.12, upperWorld.y * 0.68, -0.58),
        new THREE.Vector3(drainPortWorld.x - 0.06, 0.35, -0.92),
        drainPortWorld.clone(),
      ]);
      hoseOutMesh = new THREE.Mesh(new THREE.TubeGeometry(outCurve, 22, 0.016, 8, false), hoseOutMat);
      hoseOutMesh.castShadow = true;
      scene.add(hoseOutMesh);

      builtHoseMode = modeKey;
    };

    // Condensate droplets & uncondensed mist
    const dropletMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.06,
      transparent: true,
      opacity: 0.88,
    });
    const dropletsMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.018, 10, 10),
      dropletMat,
      CONDENSATE_DROP_COUNT
    );
    dropletsMesh.frustumCulled = false;
    dropletsMesh.renderOrder = 4;
    scene.add(dropletsMesh);

    const escapeMistMat = new THREE.MeshStandardMaterial({
      color: 0xfca5a5,
      roughness: 0.9,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    const escapeMistMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      escapeMistMat,
      ESCAPE_MIST_COUNT
    );
    escapeMistMesh.frustumCulled = false;
    escapeMistMesh.renderOrder = 5;
    scene.add(escapeMistMesh);

    // =========================================================================
    // 7. VACUUM ELBOW + CONSTANT-RADIUS COW ADAPTER + 3 RECEIVER FLASKS
    // =========================================================================
    const COW_HUB_X = 1.12;
    const COW_HUB_Y = 0.88;
    const COW_RADIUS = 0.5;

    // Ground-glass vacuum adapter linking P_BOT (0.76, 1.16, 0) cleanly into Cow Hub (1.12, 0.88, 0)
    const elbowCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.08, 18, 1, true),
      groundJointMat
    );
    elbowCollar.position.copy(P_BOT);
    elbowCollar.rotation.z = Math.PI / 2 - 0.55;
    scene.add(elbowCollar);

    const elbowKeck = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.01, 8, 18), keckClipMat);
    elbowKeck.position.copy(P_BOT);
    elbowKeck.rotation.y = Math.PI / 2;
    scene.add(elbowKeck);

    const elbowCurve = new THREE.CatmullRomCurve3([
      P_BOT.clone(),
      new THREE.Vector3(0.98, 1.08, 0),
      new THREE.Vector3(COW_HUB_X, 0.99, 0),
      new THREE.Vector3(COW_HUB_X, COW_HUB_Y, 0),
    ]);
    const elbowGlassGroup = new THREE.Group();
    addGlassPair(new THREE.TubeGeometry(elbowCurve, 18, 0.036, 12, false), elbowGlassGroup, [0, 0, 0]);
    scene.add(elbowGlassGroup);

    // Circular rubber receiver tray centered at (COW_HUB_X + 0.38, 0.005, 0)
    const receiverPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.64, 0.016, 36),
      rubberMat
    );
    receiverPad.position.set(1.48, 0.008, 0);
    receiverPad.receiveShadow = true;
    scene.add(receiverPad);

    // Exact circular-arc positions at constant R = COW_RADIUS around (COW_HUB_X, 0)
    const RECEIVER_CONFIGS: Array<{
      id: ReceiverCutId;
      angleDeg: number;
      x: number;
      z: number;
      ringColor: number;
    }> = [
      {
        id: 'forerun',
        angleDeg: 44,
        x: COW_HUB_X + COW_RADIUS * Math.cos(THREE.MathUtils.degToRad(44)),
        z: COW_RADIUS * Math.sin(THREE.MathUtils.degToRad(44)),
        ringColor: 0xf59e0b,
      },
      {
        id: 'heart',
        angleDeg: 0,
        x: COW_HUB_X + COW_RADIUS,
        z: 0,
        ringColor: 0x10b981,
      },
      {
        id: 'tail',
        angleDeg: -44,
        x: COW_HUB_X + COW_RADIUS * Math.cos(THREE.MathUtils.degToRad(-44)),
        z: COW_RADIUS * Math.sin(THREE.MathUtils.degToRad(-44)),
        ringColor: 0x0284c7,
      },
    ];

    // Rotating Cow Spout centered at (COW_HUB_X, COW_HUB_Y, 0)
    const cowSpoutPivot = new THREE.Group();
    cowSpoutPivot.position.set(COW_HUB_X, COW_HUB_Y, 0);

    const cowSocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.064, 0.1, 20, 1, true),
      groundJointMat
    );
    cowSpoutPivot.add(cowSocket);

    const cowSpoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(0.26, -0.15, 0),
      new THREE.Vector3(COW_RADIUS, -0.34, 0), // Exact radius R = 0.50, world Y = 0.54 (right inside flask neck!)
    ]);
    addGlassPair(
      new THREE.TubeGeometry(cowSpoutCurve, 18, 0.022, 10, false),
      cowSpoutPivot,
      [0, 0, 0]
    );

    const dripTipWorldAnchor = new THREE.Object3D();
    dripTipWorldAnchor.position.set(COW_RADIUS, -0.34, 0);
    cowSpoutPivot.add(dripTipWorldAnchor);
    scene.add(cowSpoutPivot);

    // Build 3 Erlenmeyer Receiver Flasks seated on the receiver pad (y = 0.016)
    const receiverGroups: THREE.Group[] = [];
    const receiverMeshes: THREE.Mesh[] = [];
    const receiverLiquidMeshes: Record<
      ReceiverCutId,
      { liquid: THREE.Mesh; ring: THREE.MeshStandardMaterial }
    > = {} as any;

    const erlenmeyerPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.165, 0.0),
      new THREE.Vector2(0.175, 0.03),
      new THREE.Vector2(0.065, 0.36),
      new THREE.Vector2(0.062, 0.50),
      new THREE.Vector2(0.074, 0.52),
    ];
    const erlenmeyerGeo = new THREE.LatheGeometry(erlenmeyerPoints, 24);

    RECEIVER_CONFIGS.forEach((cfg) => {
      const flaskGrp = new THREE.Group();
      flaskGrp.position.set(cfg.x, 0.016, cfg.z);

      const glassBack = new THREE.Mesh(erlenmeyerGeo, glassBackMat);
      glassBack.renderOrder = 3;
      flaskGrp.add(glassBack);

      const glassFlask = new THREE.Mesh(erlenmeyerGeo, glassFrontMat);
      glassFlask.renderOrder = 5;
      glassFlask.userData.receiverId = cfg.id;
      flaskGrp.add(glassFlask);
      receiverMeshes.push(glassFlask);

      const collarMat = new THREE.MeshStandardMaterial({
        color: cfg.ringColor,
        roughness: 0.32,
        emissive: cfg.ringColor,
        emissiveIntensity: 0.2,
      });
      const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.01, 8, 22), collarMat);
      neckCollar.rotation.x = Math.PI / 2;
      neckCollar.position.y = 0.44;
      flaskGrp.add(neckCollar);

      const liqMat = new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.08,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      });
      const liqMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.158, 0.26, 20), liqMat);
      liqMesh.position.y = 0.13;
      liqMesh.renderOrder = 2;
      liqMesh.visible = false;
      flaskGrp.add(liqMesh);

      receiverLiquidMeshes[cfg.id] = { liquid: liqMesh, ring: collarMat };
      receiverGroups.push(flaskGrp);
      scene.add(flaskGrp);
    });

    // Raycast click to select receiver flask directly in 3D
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(receiverMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.receiverId as ReceiverCutId | undefined;
        if (hitId) {
          onSelectReceiverRef.current(hitId);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let isDisposed = false;
    let isLoopActive = !document.hidden;
    let currentCowYaw = 0;
    let currentHeadY = COLUMN_BASE_Y + VIGREUX_COL_H;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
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
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const placementAnimator = createRigPlacementAnimator({ dropHeight: 0.35 });
    const tick = () => {
      if (isDisposed || !isLoopActive) return;
      placementAnimator.restore();

      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      const st = stateRef.current;
      const mix = BINARY_MIXTURES[st.mixtureId];

      // 1. Camera Preset Damping
      const goal = cameraGoalRef.current;
      if (goal.active) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.pos.x, 5.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.pos.y, 5.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.pos.z, 5.5, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, 5.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, 5.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, 5.5, delta);
        if (
          camera.position.distanceTo(goal.pos) < 0.015 &&
          controls.target.distanceTo(goal.target) < 0.015
        ) {
          goal.active = false;
        }
      }
      controls.update();

      // Phase 3: Synchronize 3D apparatus rig visibility
      const activeIds = stagedIdsRef.current;
      const hasPiece = (id: string) =>
        !activeIds || activeIds.includes(id) || isSlotLivePreviewed(id);
      const hasMantle = hasPiece('heating_mantle');
      const hasFlask = hasMantle && hasPiece('boiling_flask');
      const hasColumn = hasFlask && hasPiece('column_assembly');
      const hasHead = hasColumn && hasPiece('still_head_thermometer');
      const hasCondenser = hasHead && hasPiece('liebig_condenser');
      const hasReceiver = hasCondenser && hasPiece('receiver_manifold');

      mantleGrp.visible = hasMantle;
      potGlassGroup.visible = hasFlask;
      potJoint.visible = hasFlask;
      potKeck.visible = hasFlask;
      potLiquidMesh.visible = hasFlask;
      potMeniscusMesh.visible = hasFlask;
      leftClampGroup.visible = hasFlask;

      // 2. Column Mode, Still Head, Exact-Span Condenser & Clamps
      const isFractional = st.apparatusMode === 'fractional';
      simpleColumnGroup.visible = hasColumn && !isFractional;
      vigreuxColumnGroup.visible = hasColumn && isFractional;
      stillHeadGroup.visible = hasHead;
      condenserGroup.visible = hasCondenser;
      rightClampBoss.visible = hasCondenser;
      rightClampArm.visible = hasCondenser;
      rightClampHolder.visible = hasCondenser;
      manifoldGrp.visible = hasCondenser;
      if (hoseInMesh) hoseInMesh.visible = hasCondenser;
      if (hoseOutMesh) hoseOutMesh.visible = hasCondenser;

      elbowCollar.visible = hasReceiver;
      elbowKeck.visible = hasReceiver;
      elbowGlassGroup.visible = hasReceiver;
      receiverPad.visible = hasReceiver;
      cowSpoutPivot.visible = hasReceiver;
      for (const rg of receiverGroups) {
        rg.visible = hasReceiver;
      }

      const targetHeadY = COLUMN_BASE_Y + (isFractional ? VIGREUX_COL_H : SIMPLE_COL_H);
      currentHeadY = THREE.MathUtils.damp(currentHeadY, targetHeadY, 10.0, delta);
      stillHeadGroup.position.set(POT_X, currentHeadY, 0);

      // Left clamp grips column/head smoothly
      leftClampGroup.position.y = isFractional ? COLUMN_BASE_Y + 0.44 : COLUMN_BASE_Y + 0.18;

      // Exact top socket of still head side-arm -> bottom socket P_BOT
      _vTop.set(POT_X + 0.24, currentHeadY + 0.145, 0);
      _vBot.copy(P_BOT);
      _vMid.addVectors(_vTop, _vBot).multiplyScalar(0.5);

      const condSpan = _vTop.distanceTo(_vBot);
      const condAngle = Math.atan2(_vBot.y - _vTop.y, _vBot.x - _vTop.x);

      condenserGroup.position.copy(_vMid);
      condenserGroup.rotation.z = condAngle;

      const innerScale = condSpan / BASE_COND_LEN;
      condInnerBack.scale.y = innerScale;
      condInnerFront.scale.y = innerScale;
      const jacketScale = Math.max(0.5, (condSpan - 0.24) / (BASE_COND_LEN - 0.28));
      condJacket.scale.y = jacketScale;

      const halfJacket = (condSpan - 0.24) * 0.5;
      jacketSealL.position.set(-halfJacket, 0, 0);
      jacketSealR.position.set(halfJacket, 0, 0);
      portLower.position.set(halfJacket - 0.14, -0.075, -0.11);
      portUpper.position.set(-halfJacket + 0.14, -0.075, -0.11);
      lowerBarbAnchor.position.set(halfJacket - 0.14, -0.11, -0.16);
      upperBarbAnchor.position.set(-halfJacket + 0.14, -0.11, -0.16);

      // Right Stand Clamp connects rod (rightRodX, _vMid.y, rightRodZ) -> condenser midpoint _vMid
      rightClampBoss.position.set(rightRodX, _vMid.y, rightRodZ);
      const rDx = _vMid.x - rightRodX;
      const rDz = _vMid.z - rightRodZ;
      const rArmDist = Math.hypot(rDx, rDz) - 0.085;
      rightClampArm.position.set(rightRodX + rDx * 0.44, _vMid.y, rightRodZ + rDz * 0.44);
      rightClampArm.scale.set(1, Math.max(0.1, rArmDist), 1);
      rightClampArm.rotation.x = Math.PI / 2;
      rightClampArm.rotation.z = -Math.atan2(rDx, rDz);

      rightClampHolder.position.copy(_vMid);
      rightClampHolder.rotation.z = condAngle;

      // Rebuild flexible cooling hoses once settled to column mode
      const hoseKey = `${isFractional ? 'F' : 'S'}_${Math.round(currentHeadY * 20)}`;
      if (builtHoseMode !== hoseKey && Math.abs(currentHeadY - targetHeadY) < 0.015) {
        rebuildCoolingHoses(hoseKey);
      } else if (!builtHoseMode) {
        rebuildCoolingHoses(hoseKey);
      }

      // 3. Heating Mantle Glow & Thermometer Mercury Rise
      const powerFrac = st.heaterPowerPct / 100;
      coilMat.emissiveIntensity = THREE.MathUtils.damp(coilMat.emissiveIntensity, powerFrac * 2.4, 6, delta);
      mantleLedMat.emissiveIntensity = powerFrac > 0.02 ? 1.8 : 0.0;

      const thermFrac = THREE.MathUtils.clamp((st.headTempC - 20) / 100, 0.05, 1.0);
      thermMercuryBar.scale.y = thermFrac;
      thermMercuryBar.position.y = 0.2 + thermFrac * 0.22;

      // 4. Pot Liquid Volume, Color & Boiling Chips
      const potFillRatio = THREE.MathUtils.clamp(st.potVolumeMl / Math.max(1, st.initialChargeMl), 0.08, 1);
      potLiquidMat.color.setHex(mix.potThreeColor);
      potLiquidMesh.scale.set(1, 0.45 + potFillRatio * 0.6, 1);
      potMeniscusMesh.position.y = POT_Y - 0.1 + potFillRatio * 0.18;
      potMeniscusMesh.scale.setScalar(0.75 + potFillRatio * 0.25);
      chipsMesh.visible = hasFlask && st.hasBoilingChips;

      // 5. Boiling Bubbles inside Pot
      bubblesMesh.visible = hasFlask && st.isBoiling;
      if (st.isBoiling) {
        for (let i = 0; i < POT_BUBBLE_COUNT; i++) {
          const b = bubbleSeeds[i];
          const t = (elapsed * b.speed + b.phase) % 1;
          const y = POT_Y - 0.28 + t * (0.2 + potFillRatio * 0.14);
          const wobble = Math.sin(elapsed * 8 + i) * 0.015;
          _dummy.position.set(
            POT_X + Math.cos(b.angle) * b.rad + wobble,
            y,
            Math.sin(b.angle) * b.rad
          );
          _dummy.scale.setScalar(0.55 + t * 0.85);
          _dummy.updateMatrix();
          bubblesMesh.setMatrixAt(i, _dummy.matrix);
        }
        bubblesMesh.instanceMatrix.needsUpdate = true;
      }

      // 6. Vapor Plume Rising through Column
      const vaporActive = hasHead && st.vaporFrontProgress > 0.04;
      vaporMesh.visible = vaporActive;
      if (vaporActive) {
        const riseHeight = (currentHeadY - POT_Y + 0.18) * st.vaporFrontProgress;
        for (let i = 0; i < VAPOR_PUFF_COUNT; i++) {
          const frac = (elapsed * 0.65 + i / VAPOR_PUFF_COUNT) % 1;
          const y = POT_Y + 0.15 + frac * riseHeight;
          const swirlX = Math.sin(elapsed * 3.5 + i * 1.4) * 0.022;
          const swirlZ = Math.cos(elapsed * 3.1 + i * 1.7) * 0.022;
          _dummy.position.set(POT_X + swirlX, y, swirlZ);
          _dummy.scale.setScalar(0.55 + Math.sin(frac * Math.PI) * 0.65);
          _dummy.updateMatrix();
          vaporMesh.setMatrixAt(i, _dummy.matrix);
        }
        vaporMesh.instanceMatrix.needsUpdate = true;
      }

      // 7. Condenser Jacket Tint & Condensate Drops (sliding P_top -> P_bot -> active flask)
      condJacketMat.color.setHex(st.isCondenserWaterOn ? 0x38bdf8 : 0xe2e8f0);
      condJacketMat.opacity = st.isCondenserWaterOn ? 0.28 : 0.16;

      const dripping = hasCondenser && st.condensateFlowRateMlPerSec > 0.01;
      dropletsMesh.visible = dripping;
      if (dripping) {
        dropletMat.color.setHex(mix.distillateThreeColor);
        const dropSpeed = 0.55 + st.condensateFlowRateMlPerSec * 0.85;
        const activeCfg =
          RECEIVER_CONFIGS.find((c) => c.id === st.activeReceiver) ?? RECEIVER_CONFIGS[1];

        for (let i = 0; i < CONDENSATE_DROP_COUNT; i++) {
          const p = (elapsed * dropSpeed + i / CONDENSATE_DROP_COUNT) % 1;
          if (p < 0.62) {
            const u = p / 0.62;
            _dummy.position.set(
              THREE.MathUtils.lerp(_vTop.x, _vBot.x, u),
              THREE.MathUtils.lerp(_vTop.y, _vBot.y, u),
              0
            );
            _dummy.scale.set(1.15, 0.85, 0.85);
          } else {
            const u = (p - 0.62) / 0.38;
            _dummy.position.set(
              activeCfg.x,
              THREE.MathUtils.lerp(COW_HUB_Y - 0.34, 0.22, u * u),
              activeCfg.z
            );
            _dummy.scale.set(0.75, 1.35, 0.75);
          }
          _dummy.updateMatrix();
          dropletsMesh.setMatrixAt(i, _dummy.matrix);
        }
        dropletsMesh.instanceMatrix.needsUpdate = true;
      }

      // 8. Uncondensed Escape Mist (when cooling water OFF while boiling)
      const escaping = hasCondenser && st.isBoiling && st.vaporFrontProgress >= 0.85 && !st.isCondenserWaterOn;
      escapeMistMesh.visible = escaping;
      if (escaping) {
        for (let i = 0; i < ESCAPE_MIST_COUNT; i++) {
          const t = (elapsed * 0.9 + i / ESCAPE_MIST_COUNT) % 1;
          _dummy.position.set(
            COW_HUB_X + t * 0.25 + Math.sin(elapsed * 4 + i) * 0.04,
            COW_HUB_Y + 0.08 + t * 0.68,
            Math.cos(elapsed * 3 + i) * 0.05
          );
          _dummy.scale.setScalar(0.65 + t * 1.3);
          _dummy.updateMatrix();
          escapeMistMesh.setMatrixAt(i, _dummy.matrix);
        }
        escapeMistMesh.instanceMatrix.needsUpdate = true;
      }

      // 9. Rotary Cow Spout Alignment & Receiver Liquid Levels
      const activeTarget =
        RECEIVER_CONFIGS.find((c) => c.id === st.activeReceiver) ?? RECEIVER_CONFIGS[1];
      const targetYaw = -THREE.MathUtils.degToRad(activeTarget.angleDeg);
      currentCowYaw = THREE.MathUtils.damp(currentCowYaw, targetYaw, 9.0, delta);
      cowSpoutPivot.rotation.y = currentCowYaw;

      RECEIVER_CONFIGS.forEach((cfg) => {
        const vol = st.receivers[cfg.id].volumeMl;
        const entry = receiverLiquidMeshes[cfg.id];
        const fill = THREE.MathUtils.clamp(vol / 35.0, 0, 1);
        entry.liquid.visible = vol > 0.05;
        if (entry.liquid.visible) {
          entry.liquid.scale.set(1, Math.max(0.06, fill), 1);
          entry.liquid.position.y = 0.015 + Math.max(0.06, fill) * 0.13;
          (entry.liquid.material as THREE.MeshPhysicalMaterial).color.setHex(mix.distillateThreeColor);
        }
        entry.ring.emissiveIntensity = st.activeReceiver === cfg.id ? 0.95 : 0.12;
      });

      // 10. Project Drip Tip World Anchor inside container space
      if (onAnchorRef.current) {
        dripTipWorldAnchor.getWorldPosition(_anchorWorldPos);
        _screenPos.copy(_anchorWorldPos).project(camera);
        const visible = _screenPos.z >= -1 && _screenPos.z <= 1;
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        onAnchorRef.current({
          x: (_screenPos.x * 0.5 + 0.5) * cw,
          y: (-_screenPos.y * 0.5 + 0.5) * ch,
          visible,
        });
      }

      placementAnimator.apply(
        [
          { id: 'heating_mantle', objects: [mantleGrp], anchor: [POT_X, 0.35, 0] },
          {
            id: 'boiling_flask',
            objects: [
              potGlassGroup,
              potJoint,
              potKeck,
              potLiquidMesh,
              potMeniscusMesh,
              leftClampGroup,
              chipsMesh,
            ],
            anchor: [POT_X, 0.82, 0],
          },
          {
            id: 'column_assembly',
            objects: [simpleColumnGroup, vigreuxColumnGroup],
            anchor: [POT_X, 1.65, 0],
          },
          {
            id: 'still_head_thermometer',
            objects: [stillHeadGroup],
            anchor: [POT_X, currentHeadY + 0.15, 0],
          },
          {
            id: 'liebig_condenser',
            objects: [
              condenserGroup,
              rightClampBoss,
              rightClampArm,
              rightClampHolder,
              manifoldGrp,
              hoseInMesh,
              hoseOutMesh,
            ],
            anchor: [_vMid.x, _vMid.y, _vMid.z],
          },
          {
            id: 'receiver_manifold',
            objects: [
              elbowCollar,
              elbowKeck,
              elbowGlassGroup,
              receiverPad,
              cowSpoutPivot,
              ...receiverGroups,
            ],
            anchor: [1.32, 0.52, 0],
          },
        ],
        camera,
        renderer.domElement
      );
      renderer.render(scene, camera);
      placementAnimator.restore();

      if (!isLoopActive || isDisposed) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isLoopActive) {
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    const unsubscribeVisibility = subscribeCanvasVisibility(container, (visible) => {
      if (visible && !isLoopActive && !isDisposed) {
        isLoopActive = true;
        clock.getDelta();
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      } else if (!visible && isLoopActive) {
        isLoopActive = false;
        cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
      }
    });

    return () => {
      isDisposed = true;
      isLoopActive = false;
      unsubscribeVisibility();
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 bg-[#eae5d8] flex items-center justify-center z-30">
          <div className="bg-[#f5f2e9] border-2 border-neutral-900 rounded-md px-4 py-3 text-xs font-mono text-neutral-900">
            WebGL rendering context interrupted. Restoring glassware benchtop...
          </div>
        </div>
      )}

      {/* Camera Preset Switcher (Bottom-Right above controls, matching Crystallization & Salt) */}
      <div className="absolute bottom-3 right-4 z-20 flex items-center gap-1 bg-[#eae5d8] border border-neutral-900 rounded-md px-2 py-1 shadow-md select-none">
        <span className="text-[10px] font-mono font-bold text-neutral-700 uppercase mr-1">
          VIEW:
        </span>
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'column', label: 'Column & Head' },
            { id: 'receiver', label: 'Receivers' },
          ] as Array<{ id: DistillationCameraPreset; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => handleSelectPreset(item.id)}
            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
              activePreset === item.id
                ? 'bg-[#141416] text-white'
                : 'text-neutral-800 hover:bg-[#ded8c7]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
};
