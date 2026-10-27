import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SaltAnalysisState, CationType } from '../../types/salt';
import { FLAME_EMISSIONS } from '../../services/saltChemistry';
import { audioEngine } from '../../services/audioEngine';
import { Flame, Hand, RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';

interface ThreeSaltCanvasProps {
  saltState: SaltAnalysisState;
  onSelectTube: (index: number) => void;
  onTriggerFlameTest?: () => void;
  onActiveTubeAnchorUpdate?: (anchor: { x: number; y: number; visible: boolean }) => void;
  onWandCoated?: (cation: CationType, fluidColorHex: string) => void;
  onWandFlameIgnited?: (cation: CationType) => void;
}

export const ThreeSaltCanvas: React.FC<ThreeSaltCanvasProps> = ({
  saltState,
  onSelectTube,
  onTriggerFlameTest,
  onActiveTubeAnchorUpdate,
  onWandCoated,
  onWandFlameIgnited,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<SaltAnalysisState>(saltState);
  stateRef.current = saltState;

  // Local interactive wand guidance status
  const [wandModeNotice, setWandModeNotice] = useState<string>(
    'Grab Nichrome Wand: Lift above tube mouth to dip, or click Flame Test for auto-run'
  );
  const [isWandDipped, setIsWandDipped] = useState<boolean>(false);
  const [coatedCationLabel, setCoatedCationLabel] = useState<string | null>(null);
  const [isSolidWallCollision, setIsSolidWallCollision] = useState<boolean>(false);

  const resetWandTriggerRef = useRef<(() => void) | null>(null);

  // Animation controller for flame test sequence & dropper
  const animStateRef = useRef<{
    flameTestProgress: number; // 0..1 for auto-run, -1 for idle
    isFlameTesting: boolean;
    isManualDragging: boolean;
    coatedCation: CationType | null;
    coatedColor: number;
    dropperProgress: number;
    isDropping: boolean;
    dropperTargetTube: number;
  }>({
    flameTestProgress: -1,
    isFlameTesting: false,
    isManualDragging: false,
    coatedCation: null,
    coatedColor: 0x1d4ed8,
    dropperProgress: -1,
    isDropping: false,
    dropperTargetTube: 0,
  });

  // Track if wand is currently inside a tube (null if free in air)
  const wandInsideTubeRef = useRef<number | null>(null);

  // Expose triggering flame test from parent button
  useEffect(() => {
    if (saltState.isFlameTestRunning && !animStateRef.current.isFlameTesting) {
      // Each automatic run must start with a clean wand so a previous tube
      // cannot determine the flame color for the newly selected tube.
      animStateRef.current.coatedCation = null;
      animStateRef.current.coatedColor = 0x1d4ed8;
      animStateRef.current.isFlameTesting = true;
      animStateRef.current.flameTestProgress = 0;
      wandInsideTubeRef.current = null;
      setWandModeNotice('Auto-Run: Dipping loop through top mouth and introducing into flame...');
    }
  }, [saltState.isFlameTestRunning]);

  // Expose triggering dropper from parent
  useEffect(() => {
    if (saltState.isDropperActive && !animStateRef.current.isDropping) {
      animStateRef.current.isDropping = true;
      animStateRef.current.dropperProgress = 0;
      animStateRef.current.dropperTargetTube = saltState.activeTubeIndex;
    }
  }, [saltState.isDropperActive]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd7d2c3); // Warm neutral laboratory wall

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0.15, 2.45, 7.10);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.target.set(0.0, 1.40, 0.0);
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minDistance = 3.2;
    controls.maxDistance = 11.0;

    // 2. High-Legibility Balanced Lighting Setup
    const ambientLight = new THREE.AmbientLight(0xfffbf2, 0.88);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
    keyLight.position.set(3.5, 7.5, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.55);
    fillLight.position.set(-4.0, 5.0, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.5);
    rimLight.position.set(0.0, 4.0, -5.0);
    scene.add(rimLight);

    // Dynamic Flame Point Light (illuminates burner chimney and surrounding table)
    const flameLight = new THREE.PointLight(0x38bdf8, 1.8, 5.0);
    flameLight.position.set(1.5, 2.1, 0.0);
    scene.add(flameLight);

    // 3. Laboratory Tabletop (Refined Charcoal Slate: high contrast)
    const tableGeo = new THREE.BoxGeometry(16, 0.6, 12);
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0x383940,
      roughness: 0.6,
      metalness: 0.2,
    });
    const tableMesh = new THREE.Mesh(tableGeo, tableMat);
    tableMesh.position.set(0, -0.3, 0);
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    // Beveled front edge accent strip
    const tableEdgeGeo = new THREE.BoxGeometry(16, 0.04, 0.08);
    const tableEdgeMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.4 });
    const tableEdge = new THREE.Mesh(tableEdgeGeo, tableEdgeMat);
    tableEdge.position.set(0, 0.01, 5.95);
    scene.add(tableEdge);

    // 4. Aluminum Test Tube Rack (4-Tube Benchtop Model)
    const rackGroup = new THREE.Group();
    rackGroup.position.set(-1.30, 0.0, 0.0);
    scene.add(rackGroup);

    const rackMat = new THREE.MeshStandardMaterial({
      color: 0xc4c8d0,
      metalness: 0.82,
      roughness: 0.28,
    });

    const rackTopGeo = new THREE.BoxGeometry(2.5, 0.06, 0.72);
    const rackTop = new THREE.Mesh(rackTopGeo, rackMat);
    rackTop.position.set(0, 1.15, 0);
    rackTop.castShadow = true;
    rackTop.receiveShadow = true;
    rackGroup.add(rackTop);

    const rackBottomGeo = new THREE.BoxGeometry(2.5, 0.08, 0.76);
    const rackBottom = new THREE.Mesh(rackBottomGeo, rackMat);
    rackBottom.position.set(0, 0.04, 0);
    rackBottom.castShadow = true;
    rackBottom.receiveShadow = true;
    rackGroup.add(rackBottom);

    const sideGeo = new THREE.BoxGeometry(0.08, 1.15, 0.70);
    const leftSide = new THREE.Mesh(sideGeo, rackMat);
    leftSide.position.set(-1.21, 0.60, 0);
    leftSide.castShadow = true;
    rackGroup.add(leftSide);

    const rightSide = new THREE.Mesh(sideGeo, rackMat);
    rightSide.position.set(1.21, 0.60, 0);
    rightSide.castShadow = true;
    rackGroup.add(rightSide);

    // 5. Borosilicate Test Tubes & Dynamic Fluid Meshes
    const tubeSpacing = 0.54;
    const startX = -((4 - 1) * tubeSpacing) / 2;
    const tubeGroups: THREE.Group[] = [];
    const fluidMeshes: THREE.Mesh[] = [];
    const meniscusMeshes: THREE.Mesh[] = [];
    const precipitateParticlesGroups: THREE.Group[] = [];

    const glassOuterMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 0.92,
      opacity: 0.26,
      transparent: true,
      roughness: 0.02,
      ior: 1.48,
      thickness: 0.06,
      clearcoat: 0.8,
      clearcoatRoughness: 0.02,
      side: THREE.DoubleSide,
    });

    const tubeRadius = 0.16;
    const tubeHeight = 1.90;
    const tubeMouthRimY = 1.98;
    const baseFluidHeight = 1.0;

    for (let i = 0; i < 4; i++) {
      const tubeGroup = new THREE.Group();
      tubeGroup.position.set(startX + i * tubeSpacing, 0.08, 0);
      tubeGroup.userData = { tubeIndex: i };
      rackGroup.add(tubeGroup);
      tubeGroups.push(tubeGroup);

      // Glass Tube Cylinder
      const cylGeo = new THREE.CylinderGeometry(
        tubeRadius,
        tubeRadius,
        tubeHeight - tubeRadius,
        24,
        1,
        true
      );
      const glassCyl = new THREE.Mesh(cylGeo, glassOuterMat);
      glassCyl.position.set(0, (tubeHeight + tubeRadius) / 2, 0);
      glassCyl.castShadow = true;
      tubeGroup.add(glassCyl);

      // Hemispherical bottom
      const sphereGeo = new THREE.SphereGeometry(
        tubeRadius,
        24,
        12,
        0,
        Math.PI * 2,
        Math.PI / 2,
        Math.PI / 2
      );
      const glassBottom = new THREE.Mesh(sphereGeo, glassOuterMat);
      glassBottom.position.set(0, tubeRadius, 0);
      tubeGroup.add(glassBottom);

      // Flared rim at top mouth
      const rimGeo = new THREE.TorusGeometry(tubeRadius + 0.012, 0.016, 12, 24);
      const glassRim = new THREE.Mesh(rimGeo, glassOuterMat);
      glassRim.rotation.x = Math.PI / 2;
      glassRim.position.set(0, tubeHeight, 0);
      tubeGroup.add(glassRim);

      // Dynamic Fluid Column
      const fluidGeo = new THREE.CylinderGeometry(
        tubeRadius - 0.012,
        tubeRadius - 0.012,
        baseFluidHeight,
        24
      );
      const fluidMat = new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        roughness: 0.18,
        metalness: 0.08,
        transparent: true,
        opacity: 0.94,
      });
      const fluidMesh = new THREE.Mesh(fluidGeo, fluidMat);
      fluidMesh.position.set(0, tubeRadius + baseFluidHeight / 2, 0);
      tubeGroup.add(fluidMesh);
      fluidMeshes.push(fluidMesh);

      // Fluid Meniscus Rim Disc
      const meniscusGeo = new THREE.CircleGeometry(tubeRadius - 0.014, 24);
      const meniscusMat = new THREE.MeshBasicMaterial({ color: 0x1d4ed8 });
      const meniscus = new THREE.Mesh(meniscusGeo, meniscusMat);
      meniscus.rotation.x = -Math.PI / 2;
      meniscus.position.set(0, tubeRadius + baseFluidHeight, 0);
      tubeGroup.add(meniscus);
      meniscusMeshes.push(meniscus);

      // Suspended Precipitate Particles Group
      const particlesGroup = new THREE.Group();
      const pGeo = new THREE.DodecahedronGeometry(0.018, 0);
      const pMat = new THREE.MeshStandardMaterial({
        color: 0x1e3a8a,
        roughness: 0.85,
      });

      for (let p = 0; p < 32; p++) {
        const pMesh = new THREE.Mesh(pGeo, pMat);
        const r = Math.random() * 0.75 * (tubeRadius - 0.035);
        const theta = Math.random() * Math.PI * 2;
        pMesh.position.set(
          Math.cos(theta) * r,
          tubeRadius + 0.08 + Math.random() * 0.8,
          Math.sin(theta) * r
        );
        pMesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        pMesh.scale.setScalar(0.6 + Math.random() * 0.8);
        particlesGroup.add(pMesh);
      }
      tubeGroup.add(particlesGroup);
      precipitateParticlesGroups.push(particlesGroup);
    }

    // 6. 3D Bunsen Burner Assembly
    const burnerGroup = new THREE.Group();
    burnerGroup.position.set(1.50, 0.0, 0.0);
    scene.add(burnerGroup);

    const metalDarkMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.55,
      metalness: 0.75,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.92,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.32,
      metalness: 0.88,
    });

    const baseGeo = new THREE.CylinderGeometry(0.55, 0.68, 0.16, 32);
    const burnerBase = new THREE.Mesh(baseGeo, metalDarkMat);
    burnerBase.position.set(0, 0.08, 0);
    burnerBase.castShadow = true;
    burnerBase.receiveShadow = true;
    burnerGroup.add(burnerBase);

    const barrelHeight = 1.35;
    const barrelGeo = new THREE.CylinderGeometry(0.11, 0.11, barrelHeight, 24);
    const barrel = new THREE.Mesh(barrelGeo, chromeMat);
    barrel.position.set(0, 0.16 + barrelHeight / 2, 0);
    barrel.castShadow = true;
    burnerGroup.add(barrel);

    const collarGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.24, 20);
    const collar = new THREE.Mesh(collarGeo, brassMat);
    collar.position.set(0, 0.42, 0);
    burnerGroup.add(collar);

    const hoseCurve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0.35, 0.12, 0.0),
      new THREE.Vector3(0.9, 0.1, 0.1),
      new THREE.Vector3(1.8, 0.06, 0.2),
      new THREE.Vector3(3.2, 0.04, 0.3)
    );
    const hoseGeo = new THREE.TubeGeometry(hoseCurve, 20, 0.055, 12, false);
    const hoseMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.88 });
    const hoseMesh = new THREE.Mesh(hoseGeo, hoseMat);
    burnerGroup.add(hoseMesh);

    // 7. ORIGINAL MULTI-LAYER ROARING FLAME SYSTEM (Restored to first roaring animation)
    const flameGroup = new THREE.Group();
    flameGroup.position.set(0, 0.16 + barrelHeight, 0);
    burnerGroup.add(flameGroup);

    // Outer flame mantle
    const flameHeight = 1.25;
    const outerFlameGeo = new THREE.ConeGeometry(0.25, flameHeight, 24, 3, true);
    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const outerFlame = new THREE.Mesh(outerFlameGeo, outerFlameMat);
    outerFlame.position.set(0, flameHeight / 2, 0);
    flameGroup.add(outerFlame);

    // Inner reducing cone (Sharp vibrant cyan core)
    const innerFlameGeo = new THREE.ConeGeometry(0.11, flameHeight * 0.45, 18, 1, true);
    const innerFlameMat = new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const innerFlame = new THREE.Mesh(innerFlameGeo, innerFlameMat);
    innerFlame.position.set(0, (flameHeight * 0.45) / 2, 0);
    flameGroup.add(innerFlame);

    // 8. Ceramic Watch Glass Stand & Nichrome Loop Wand
    const watchGlassGroup = new THREE.Group();
    watchGlassGroup.position.set(0.42, 0.02, 0.55);
    scene.add(watchGlassGroup);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 0.88,
      transparent: true,
      opacity: 0.35,
      roughness: 0.1,
    });
    const watchGlassGeo = new THREE.CylinderGeometry(0.38, 0.32, 0.04, 24);
    const watchGlass = new THREE.Mesh(watchGlassGeo, glassMat);
    watchGlass.position.set(0, 0.02, 0);
    watchGlassGroup.add(watchGlass);

    // The Nichrome Wire Wand
    const wandGroup = new THREE.Group();
    wandGroup.userData = { isWand: true };
    scene.add(wandGroup);

    // Handle rod (pointing up when upright)
    const wandHandleGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.65, 12);
    const wandHandleMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.25,
    });
    const wandHandle = new THREE.Mesh(wandHandleGeo, wandHandleMat);
    wandHandle.position.set(0, 0.825, 0);
    wandGroup.add(wandHandle);

    // Platinum/Nichrome Loop at tip
    const loopGeo = new THREE.TorusGeometry(0.065, 0.010, 12, 24);
    const loopMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.95,
      roughness: 0.1,
    });
    const loopMesh = new THREE.Mesh(loopGeo, loopMat);
    loopMesh.rotation.x = Math.PI / 2;
    loopMesh.position.set(0, 0, 0);
    wandGroup.add(loopMesh);

    // Salt droplet bead on loop
    const beadGeo = new THREE.SphereGeometry(0.035, 14, 14);
    const beadMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.95,
    });
    const beadMesh = new THREE.Mesh(beadGeo, beadMat);
    beadMesh.visible = false;
    wandGroup.add(beadMesh);

    // Raycast hit proxy for smooth grab detection
    const hitProxyGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.75, 8);
    const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
    hitProxy.position.set(0, 0.825, 0);
    wandGroup.add(hitProxy);

    // Rest position for wand on watch glass
    const wandRestPos = new THREE.Vector3(0.42, 0.06, 0.55);
    const wandRestRot = new THREE.Euler(Math.PI / 2.3, 0.25, -Math.PI / 4);
    wandGroup.position.copy(wandRestPos);
    wandGroup.rotation.copy(wandRestRot);

    const returnWandToStand = () => {
      animStateRef.current.isFlameTesting = false;
      animStateRef.current.flameTestProgress = -1;
      animStateRef.current.isManualDragging = false;
      animStateRef.current.coatedCation = null;
      animStateRef.current.coatedColor = 0x1d4ed8;
      wandInsideTubeRef.current = null;
      wandGroup.position.copy(wandRestPos);
      wandGroup.rotation.copy(wandRestRot);
      setIsWandDipped(false);
      setCoatedCationLabel(null);
      setIsSolidWallCollision(false);
      beadMesh.visible = false;
      setWandModeNotice('Wand returned to stand. Grab to dip into any tube or click Flame Test.');
    };
    resetWandTriggerRef.current = returnWandToStand;

    // 9. Interactive Dropper Pipette
    const dropperGroup = new THREE.Group();
    dropperGroup.position.set(-1.3, 3.2, 0);
    dropperGroup.visible = false;
    scene.add(dropperGroup);

    const dropperGlassGeo = new THREE.CylinderGeometry(0.045, 0.015, 0.95, 16);
    const dropperGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 0.9,
      transparent: true,
      opacity: 0.3,
    });
    const dropperGlass = new THREE.Mesh(dropperGlassGeo, dropperGlassMat);
    dropperGroup.add(dropperGlass);

    const bulbGeo = new THREE.SphereGeometry(0.09, 16, 16);
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
    const dropperBulb = new THREE.Mesh(bulbGeo, bulbMat);
    dropperBulb.position.set(0, 0.52, 0);
    dropperGroup.add(dropperBulb);

    const dropGeo = new THREE.SphereGeometry(0.026, 12, 12);
    const dropMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
    });
    const fallingDrop = new THREE.Mesh(dropGeo, dropMat);
    dropperGroup.add(fallingDrop);

    // 10. STRICT PHYSICAL GLASSWARE COLLISION & MOUTH-DIPPING MECHANICS
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let isDraggingWand = false;
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.15);
    const planeIntersect = new THREE.Vector3();

    const getPointerCoords = (event: MouseEvent | TouchEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      let clientX = 0;
      let clientY = 0;
      if ('touches' in event && event.touches.length > 0) {
        clientX = event.touches[0].clientX;
        clientY = event.touches[0].clientY;
      } else if ('clientX' in event) {
        clientX = event.clientX;
        clientY = event.clientY;
      }
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      getPointerCoords(event);
      raycaster.setFromCamera(mouse, camera);

      const wandIntersects = raycaster.intersectObjects([wandGroup, watchGlass], true);
      if (wandIntersects.length > 0) {
        isDraggingWand = true;
        animStateRef.current.isManualDragging = true;
        animStateRef.current.isFlameTesting = false;
        controls.enabled = false;
        container.style.cursor = 'grabbing';
        setIsSolidWallCollision(false);
        setWandModeNotice('Moving wand: Lift above any tube opening (mouth) to insert and dip.');
        return;
      }

      const intersects = raycaster.intersectObjects(rackGroup.children, true);
      if (intersects.length > 0) {
        let obj: THREE.Object3D | null = intersects[0].object;
        while (obj && obj !== rackGroup) {
          if (obj.userData && typeof obj.userData.tubeIndex === 'number') {
            onSelectTube(obj.userData.tubeIndex);
            break;
          }
          obj = obj.parent;
        }
      }
    };

    const onPointerMove = (event: MouseEvent | TouchEvent) => {
      getPointerCoords(event);
      raycaster.setFromCamera(mouse, camera);

      if (isDraggingWand) {
        if (raycaster.ray.intersectPlane(dragPlane, planeIntersect)) {
          let rawX = planeIntersect.x;
          let rawY = Math.max(0.35, Math.min(3.6, planeIntersect.y));

          const mouthRimY = tubeMouthRimY; // 1.98
          const tubeBottomY = 0.35;

          if (wandInsideTubeRef.current === null) {
            // WAND IS OUTSIDE ANY TUBE
            let enteredTubeIdx = -1;

            for (let i = 0; i < 4; i++) {
              const tubeX = rackGroup.position.x + (startX + i * tubeSpacing);
              const dx = Math.abs(rawX - tubeX);

              // Check if user positioned loop directly over the top mouth opening
              if (dx < 0.16 && rawY >= mouthRimY - 0.05) {
                if (rawY <= mouthRimY + 0.12) {
                  enteredTubeIdx = i;
                  break;
                }
              }

              // PHYSICAL SOLID GLASS WALL COLLISION:
              // Cannot penetrate glass wall from side or bottom
              if (dx < 0.22 && rawY < mouthRimY - 0.04) {
                rawX = rawX > tubeX ? tubeX + 0.24 : tubeX - 0.24;
                setIsSolidWallCollision(true);
                setWandModeNotice('Solid glass wall! Lift wand above top opening (mouth) to insert.');
              }
            }

            if (enteredTubeIdx >= 0) {
              wandInsideTubeRef.current = enteredTubeIdx;
              const tubeX = rackGroup.position.x + (startX + enteredTubeIdx * tubeSpacing);
              wandGroup.position.set(tubeX, Math.min(mouthRimY, rawY), 0.0);
              wandGroup.rotation.set(-Math.PI / 2, 0, 0); // Strictly vertical
              setIsSolidWallCollision(false);
              audioEngine.playGlassClink();
              setWandModeNotice(`Inserted in Tube 0${enteredTubeIdx + 1}! Drag down to immerse into liquid.`);
            } else {
              // Free movement across bench or near burner
              const burnerX = 1.50;
              const flameCenterY = 0.16 + barrelHeight + 0.55;
              const distToFlame = Math.hypot(rawX - burnerX, rawY - flameCenterY);

              if (distToFlame < 0.65) {
                wandGroup.position.set(burnerX - 0.12, flameCenterY, 0.0);
                wandGroup.rotation.set(-Math.PI / 3.4, 0, 0.3);
                setIsSolidWallCollision(false);
                setWandModeNotice(
                  animStateRef.current.coatedCation
                    ? `🔥 Burning ${animStateRef.current.coatedCation}! Observe characteristic atomic flare.`
                    : 'Holding clean loop in Bunsen flame.'
                );
              } else {
                wandGroup.position.set(rawX, rawY, Math.max(0.0, planeIntersect.z));
                wandGroup.rotation.set(-Math.PI / 2.7, 0, 0.2);
              }
            }
          } else {
            // WAND IS CONSTRAINED INSIDE TUBE
            const tubeIdx = wandInsideTubeRef.current;
            const tubeX = rackGroup.position.x + (startX + tubeIdx * tubeSpacing);
            const targetTube = stateRef.current.tubes[tubeIdx];

            const clampedY = Math.max(tubeBottomY, rawY);
            wandGroup.position.set(tubeX, clampedY, 0.0);
            wandGroup.rotation.set(-Math.PI / 2, 0, 0);

            const fluidMeniscusY =
              0.08 + Math.max(0.35, Math.min(1.55, (targetTube.fluidVolumeMl / 10.0) * 1.50));

            if (clampedY <= fluidMeniscusY + 0.08) {
              if (animStateRef.current.coatedCation !== targetTube.cation) {
                animStateRef.current.coatedCation = targetTube.cation;
                animStateRef.current.coatedColor = targetTube.fluidThreeColor;
                beadMesh.visible = true;
                beadMat.color.setHex(targetTube.fluidThreeColor);
                audioEngine.playLiquidDip();
                setIsWandDipped(true);
                setCoatedCationLabel(`${targetTube.cation} (${targetTube.label})`);
                setWandModeNotice(
                  `★ Dipped! Coated with ${targetTube.cation}. Pull all the way UP to clear mouth and take to flame.`
                );
                if (onWandCoated) {
                  onWandCoated(targetTube.cation, targetTube.fluidColorHex);
                }
              }
            }

            // Exiting tube requires pulling loop tip above mouth rim
            if (rawY >= mouthRimY + 0.10) {
              wandInsideTubeRef.current = null;
              setWandModeNotice('Cleared tube mouth! Now bring wand to the Bunsen burner flame.');
            }
          }
        }
      } else {
        const wandHits = raycaster.intersectObjects([wandGroup, watchGlass], true);
        if (wandHits.length > 0) {
          container.style.cursor = 'grab';
        } else {
          container.style.cursor = 'default';
        }
      }
    };

    const onPointerUp = () => {
      if (isDraggingWand) {
        isDraggingWand = false;
        animStateRef.current.isManualDragging = false;
        controls.enabled = true;
        container.style.cursor = 'grab';
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // 11. Render & Physics Loop
    let animId: number;
    const clock = new THREE.Clock();
    let lastAnchor = { x: -9999, y: -9999, visible: false };

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const elapsed = clock.getElapsedTime();
      controls.update();

      const currentState = stateRef.current;
      const activeTube = currentState.tubes[currentState.activeTubeIndex] || currentState.tubes[0];

      // 11a. Dynamic Fluid Height & Volume Expansion
      currentState.tubes.forEach((t, idx) => {
        const fluidMesh = fluidMeshes[idx];
        const meniscusMesh = meniscusMeshes[idx];
        if (fluidMesh && meniscusMesh) {
          const targetHeight = Math.max(0.35, Math.min(1.55, (t.fluidVolumeMl / 10.0) * 1.50));
          fluidMesh.scale.y = targetHeight / baseFluidHeight;
          fluidMesh.position.y = tubeRadius + targetHeight / 2;
          meniscusMesh.position.y = tubeRadius + targetHeight;

          (fluidMesh.material as THREE.MeshStandardMaterial).color.setHex(t.fluidThreeColor);
          (meniscusMesh.material as THREE.MeshBasicMaterial).color.setHex(t.fluidThreeColor);
        }

        if (precipitateParticlesGroups[idx]) {
          precipitateParticlesGroups[idx].visible = t.hasPrecipitate;
          if (t.hasPrecipitate && t.precipitate) {
            precipitateParticlesGroups[idx].children.forEach((pMesh, pIdx) => {
              ((pMesh as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setHex(
                t.precipitate!.threeColor
              );
              pMesh.position.y -= 0.0003;
              if (pMesh.position.y < tubeRadius + 0.05) {
                pMesh.position.y = tubeRadius + 0.35 + (pIdx % 6) * 0.08;
              }
              pMesh.rotation.y += 0.008;
            });
          }
        }
      });

      // 11b. Air Collar Orientation Tracking
      collar.rotation.y = THREE.MathUtils.degToRad(currentState.airVaneAngleDeg);

      // 11c. Automated Flame Test Animation Sequence (8.0 Seconds Full Laboratory Protocol)
      const currentCation = animStateRef.current.coatedCation || activeTube.cation;
      const flameProfile = FLAME_EMISSIONS[currentCation] || FLAME_EMISSIONS['Cu2+'];
      let isLoopInFlame = false;

      const flamePos = new THREE.Vector3(1.50, 0.16 + barrelHeight + 0.55, 0.0);
      const loopWorldPos = new THREE.Vector3();
      loopMesh.getWorldPosition(loopWorldPos);

      if (loopWorldPos.distanceTo(flamePos) < 0.45) {
        isLoopInFlame = true;
      }

      if (animStateRef.current.isFlameTesting) {
        animStateRef.current.flameTestProgress += delta * 0.125;
        const p = animStateRef.current.flameTestProgress;

        const tubeX =
          rackGroup.position.x + (startX + currentState.activeTubeIndex * tubeSpacing);
        const tubeTopY = 2.45;
        const activeFluidHeight = Math.max(
          0.35,
          Math.min(1.55, (activeTube.fluidVolumeMl / 10.0) * 1.50)
        );
        const fluidSubmergedY = 0.08 + tubeRadius + activeFluidHeight * 0.45;

        if (p < 0.14) {
          // Phase 1: Lift from ceramic watch glass and rotate upright
          const subP = p / 0.14;
          wandGroup.position.lerpVectors(
            wandRestPos,
            new THREE.Vector3(wandRestPos.x, tubeTopY, wandRestPos.z),
            subP
          );
          wandGroup.rotation.set(
            THREE.MathUtils.lerp(wandRestRot.x, -Math.PI / 2, subP),
            THREE.MathUtils.lerp(wandRestRot.y, 0, subP),
            THREE.MathUtils.lerp(wandRestRot.z, 0, subP)
          );
        } else if (p < 0.28) {
          // Phase 2: Traverse horizontally to align directly ABOVE top mouth opening
          const subP = (p - 0.14) / 0.14;
          wandGroup.position.lerpVectors(
            new THREE.Vector3(wandRestPos.x, tubeTopY, wandRestPos.z),
            new THREE.Vector3(tubeX, tubeTopY, 0.0),
            subP
          );
          wandGroup.rotation.set(-Math.PI / 2, 0, 0);
        } else if (p < 0.40) {
          // Phase 3: Descend straight through mouth DEEP into the liquid!
          const subP = (p - 0.28) / 0.12;
          wandGroup.position.set(
            tubeX,
            THREE.MathUtils.lerp(tubeTopY, fluidSubmergedY, subP),
            0.0
          );
          if (subP > 0.8 && !animStateRef.current.coatedCation) {
            animStateRef.current.coatedCation = activeTube.cation;
            animStateRef.current.coatedColor = activeTube.fluidThreeColor;
            beadMesh.visible = true;
            beadMat.color.setHex(activeTube.fluidThreeColor);
            audioEngine.playLiquidDip();
            setIsWandDipped(true);
            setCoatedCationLabel(`${activeTube.cation} (${activeTube.label})`);
          }
        } else if (p < 0.52) {
          // Phase 4: Submerged dwell in solution (1.2s coating hold)
          wandGroup.position.set(tubeX, fluidSubmergedY, 0.0);
          beadMesh.visible = true;
          beadMat.color.setHex(activeTube.fluidThreeColor);
        } else if (p < 0.62) {
          // Phase 5: Rise straight up through mouth to clear the rim
          const subP = (p - 0.52) / 0.10;
          wandGroup.position.set(
            tubeX,
            THREE.MathUtils.lerp(fluidSubmergedY, tubeTopY, subP),
            0.0
          );
        } else if (p < 0.72) {
          // Phase 6: Traverse across to Bunsen burner flame and tilt to 35°
          const subP = (p - 0.62) / 0.10;
          wandGroup.position.lerpVectors(
            new THREE.Vector3(tubeX, tubeTopY, 0.0),
            new THREE.Vector3(flamePos.x - 0.12, flamePos.y, 0.0),
            subP
          );
          wandGroup.rotation.set(
            THREE.MathUtils.lerp(-Math.PI / 2, -Math.PI / 3.4, subP),
            0,
            THREE.MathUtils.lerp(0, 0.3, subP)
          );
        } else if (p < 0.90) {
          // Phase 7: EXTENDED FLAME RESIDENCE (3.5s in hot zone!)
          wandGroup.position.set(flamePos.x - 0.12, flamePos.y, 0.0);
          wandGroup.rotation.set(-Math.PI / 3.4, 0, 0.3);
          isLoopInFlame = true;
          if (p > 0.74 && onWandFlameIgnited && animStateRef.current.coatedCation) {
            onWandFlameIgnited(animStateRef.current.coatedCation);
          }
        } else if (p < 1.0) {
          // Phase 8: Retract and return to watch glass stand
          const subP = (p - 0.90) / 0.10;
          wandGroup.position.lerpVectors(
            new THREE.Vector3(flamePos.x - 0.12, flamePos.y, 0.0),
            wandRestPos,
            subP
          );
          wandGroup.rotation.set(
            THREE.MathUtils.lerp(-Math.PI / 3.4, wandRestRot.x, subP),
            THREE.MathUtils.lerp(0, wandRestRot.y, subP),
            THREE.MathUtils.lerp(0.3, wandRestRot.z, subP)
          );
        } else {
          animStateRef.current.isFlameTesting = false;
          animStateRef.current.flameTestProgress = -1;
          wandGroup.position.copy(wandRestPos);
          wandGroup.rotation.copy(wandRestRot);
          setWandModeNotice('Test complete! Grab wand to try other tubes or click Flame Test.');
        }
      }

      // 11d. RESTORED FIRST PROCEDURAL ROARING FLAME DYNAMICS & SCALING
      if (currentState.bunsenMode === 'off') {
        flameGroup.visible = false;
        flameLight.intensity = 0.0;
      } else {
        flameGroup.visible = true;

        let targetFlameColor = 0x38bdf8; // Default oxidizing blue
        let targetCoreColor = 0x0284c7;

        if (isLoopInFlame && animStateRef.current.coatedCation) {
          // Only a coated wand produces the atomic emission color.
          targetFlameColor = flameProfile.flameThreeColor;
          targetCoreColor = 0xfef08a;
          flameLight.intensity = 2.4 + Math.sin(elapsed * 25.0) * 0.4;
          (loopMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0xf97316);
          (loopMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.85;
        } else if (currentState.bunsenMode === 'safety') {
          // Luminous safety flame (yellow/orange, larger lazy flame)
          targetFlameColor = 0xf59e0b;
          targetCoreColor = 0xd97706;
          flameLight.intensity = 1.3 + Math.sin(elapsed * 12.0) * 0.2;
          (loopMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
          (loopMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.0;
        } else {
          // Roaring oxidizing flame (hot cyan/blue)
          targetFlameColor = 0x38bdf8;
          targetCoreColor = 0x0284c7;
          flameLight.intensity = 1.7 + Math.sin(elapsed * 20.0) * 0.25;
          (loopMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
          (loopMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.0;
        }

        outerFlameMat.color.setHex(targetFlameColor);
        innerFlameMat.color.setHex(targetCoreColor);
        flameLight.color.setHex(targetFlameColor);

        // Procedural multi-harmonic flame turbulence & flicker (Original Roaring Animation)
        const flicker = 1.0 + Math.sin(elapsed * 16.0) * 0.06 + Math.cos(elapsed * 24.0) * 0.04;
        const swayZ = Math.sin(elapsed * 9.0) * 0.025;
        outerFlame.scale.set(flicker, 1.0 + Math.sin(elapsed * 14.0) * 0.10, flicker);
        outerFlame.position.z = swayZ;
        innerFlame.scale.set(1.0, 1.0 + Math.cos(elapsed * 18.0) * 0.06, 1.0);
      }

      // 11e. Animated Dropper Pipette Delivery
      if (animStateRef.current.isDropping) {
        animStateRef.current.dropperProgress += delta * 1.2;
        const dp = animStateRef.current.dropperProgress;
        dropperGroup.visible = true;

        const targetTubeX =
          rackGroup.position.x +
          (startX + animStateRef.current.dropperTargetTube * tubeSpacing);

        if (dp < 0.3) {
          dropperGroup.position.set(targetTubeX, 3.2 - (dp / 0.3) * 0.8, 0);
          fallingDrop.visible = false;
        } else if (dp < 0.7) {
          dropperGroup.position.set(targetTubeX, 2.4, 0);
          const dropP = (dp - 0.3) / 0.4;
          fallingDrop.visible = true;
          fallingDrop.position.set(0, -0.45 - dropP * 0.9, 0);
        } else if (dp < 1.0) {
          const retP = (dp - 0.7) / 0.3;
          fallingDrop.visible = false;
          dropperGroup.position.set(targetTubeX, 2.4 + retP * 0.8, 0);
        } else {
          animStateRef.current.isDropping = false;
          dropperGroup.visible = false;
        }
      }

      // 11f. Report active test tube 2D screen coordinate for the Macro Inset Leader Line
      if (onActiveTubeAnchorUpdate && tubeGroups[currentState.activeTubeIndex]) {
        const targetTube = tubeGroups[currentState.activeTubeIndex];
        const worldPos = new THREE.Vector3();
        targetTube.getWorldPosition(worldPos);
        worldPos.y += 1.40;

        const screenPos = worldPos.clone().project(camera);
        const isVisible = screenPos.z < 1.0;
        const screenX = ((screenPos.x + 1) / 2) * container.clientWidth;
        const screenY = ((-screenPos.y + 1) / 2) * container.clientHeight;

        if (
          Math.abs(screenX - lastAnchor.x) > 1.0 ||
          Math.abs(screenY - lastAnchor.y) > 1.0 ||
          isVisible !== lastAnchor.visible
        ) {
          lastAnchor = { x: screenX, y: screenY, visible: isVisible };
          onActiveTubeAnchorUpdate({ x: screenX, y: screenY, visible: isVisible });
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (container && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="w-full h-full relative select-none"
      title="3D Salt Analysis Rig: Drag wand to dip in tubes and hold in flame · Click tubes to select · Drag canvas to orbit"
    >
      {/* Floating Interactive Wand Status Banner */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex items-center gap-2 bg-[#141416]/90 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-neutral-700 shadow-xl text-xs font-mono text-white">
        {isSolidWallCollision ? (
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-bounce" />
        ) : (
          <Hand className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        )}

        <span
          className={`text-[11px] ${
            isSolidWallCollision ? 'text-amber-300 font-bold' : 'text-neutral-200'
          }`}
        >
          {wandModeNotice}
        </span>

        {isWandDipped && coatedCationLabel && (
          <span className="ml-1 px-2 py-0.5 rounded bg-amber-950/80 border border-amber-500/50 text-[10px] font-bold text-amber-300 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-amber-400" />
            <span>Coated: {coatedCationLabel}</span>
          </span>
        )}

        <button
          onClick={() => {
            if (resetWandTriggerRef.current) resetWandTriggerRef.current();
          }}
          className="ml-2 px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-600 text-[10px] text-neutral-300 hover:text-white cursor-pointer flex items-center gap-1 transition-colors"
          title="Return Nichrome wand to watch glass stand"
        >
          <RotateCcw className="w-2.5 h-2.5" />
          <span>Reset Wand</span>
        </button>
      </div>
    </div>
  );
};
