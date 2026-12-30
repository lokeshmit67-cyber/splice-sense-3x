import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ConveyorSize, SensorConfig } from '../types';

export interface Conveyor3DCanvasProps {
  size: ConveyorSize;
  mode?: 'conventional' | 'splicesense';
  deterioration: number; // 0..100
  sensors?: SensorConfig[];
  selectedSensorId?: string | null;
  onSelectSensor?: (sensor: SensorConfig) => void;
  showSensors?: boolean;
  speedMultiplier?: number;
  paused?: boolean;
  heightClass?: string;
}

const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

function createBeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#181c22';
    ctx.fillRect(0, 0, 512, 256);

    // Subtle rubber weave lines
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Chevron industrial grip ribs
    ctx.strokeStyle = '#2c3440';
    ctx.lineWidth = 10;
    for (let x = 0; x < 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 12, 24);
      ctx.lineTo(x + 38, 128);
      ctx.lineTo(x + 12, 232);
      ctx.stroke();
    }

    // Side wear stripes
    ctx.fillStyle = '#0e1116';
    ctx.fillRect(0, 0, 512, 16);
    ctx.fillRect(0, 240, 512, 16);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#081220';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Conveyor3DCanvas: React.FC<Conveyor3DCanvasProps> = ({
  size,
  mode = 'splicesense',
  deterioration,
  sensors = [],
  selectedSensorId = null,
  onSelectSensor,
  showSensors = true,
  speedMultiplier = 1,
  paused = false,
  heightClass = 'h-[430px] sm:h-[490px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Store reactive props in refs so WebGL scene never tears down on telemetry ticks
  const stateRef = useRef({
    mode,
    deterioration,
    selectedSensorId,
    showSensors,
    speedMultiplier,
    paused,
    onSelectSensor,
  });
  stateRef.current = {
    mode,
    deterioration,
    selectedSensorId,
    showSensors,
    speedMultiplier,
    paused,
    onSelectSensor,
  };

  const sensorKey = sensors
    .map((s) => `${s.id}:${s.type}:${s.positionRatio}:${s.side}:${s.status}`)
    .join('|');

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 460;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07101d);
    scene.fog = new THREE.FogExp2(0x07101d, 0.022);

    // Mandatory Studio Environment Reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Dimensions per conveyor configuration
    const beltLength = size === 'small' ? 10 : size === 'medium' ? 14.5 : 19;
    const beltWidth = size === 'small' ? 1.55 : size === 'medium' ? 1.9 : 2.25;
    const beltY = 2.05;
    const pulleyRadius = 0.42;
    const halfLen = beltLength / 2;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 120);
    const camDist = size === 'small' ? 10.5 : size === 'medium' ? 14 : 17.5;
    camera.position.set(camDist * 0.52, 5.4, camDist * 0.85);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.target.set(0, beltY - 0.15, 0);
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 4.5;
    controls.maxDistance = 36;
    controls.update();

    // 3-Point Warm/Cool Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0x7cc4ff, 0x101827, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe7c8, 2.3);
    keyLight.position.set(9, 14, 10);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 10;
      keyLight.shadow.camera.bottom = -10;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.3);
    rimLight.position.set(-10, 7, -9);
    scene.add(rimLight);

    // Ground plane with subtle industrial grid
    const floorTex = createFloorGridTexture();
    floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.92,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Root conveyor assembly (allows micro vibration jitter during deterioration)
    const conveyorGroup = new THREE.Group();
    scene.add(conveyorGroup);

    // Materials library (varied roughness/metalness per skill directives)
    const steelFrameMat = new THREE.MeshStandardMaterial({
      color: 0x1e2c40,
      metalness: 0.72,
      roughness: 0.42,
    });
    const orangeGuardMat = new THREE.MeshStandardMaterial({
      color: 0xea6a18,
      metalness: 0.35,
      roughness: 0.52,
    });
    const brushedRollerMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.88,
      roughness: 0.24,
    });
    const pulleyRubberMat = new THREE.MeshStandardMaterial({
      color: 0x242933,
      metalness: 0.12,
      roughness: 0.82,
    });
    const motorMat = new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      metalness: 0.65,
      roughness: 0.34,
    });
    const beltTex = createBeltTexture();
    beltTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    beltTex.repeat.set(beltLength * 0.45, 1);

    const beltTopMat = new THREE.MeshStandardMaterial({
      map: beltTex,
      roughness: 0.88,
      metalness: 0.05,
    });

    // Side rails (composite truss structure)
    const railZ = beltWidth / 2 + 0.24;
    const railGeo = new THREE.BoxGeometry(beltLength + 0.4, 0.26, 0.14);
    const lowerRailGeo = new THREE.BoxGeometry(beltLength + 0.4, 0.12, 0.12);
    [-1, 1].forEach((side) => {
      const topRail = new THREE.Mesh(railGeo, steelFrameMat);
      topRail.position.set(0, beltY - 0.16, side * railZ);
      topRail.castShadow = true;
      topRail.receiveShadow = true;
      conveyorGroup.add(topRail);

      const botRail = new THREE.Mesh(lowerRailGeo, steelFrameMat);
      botRail.position.set(0, beltY - 0.86, side * railZ);
      conveyorGroup.add(botRail);

      // Orange safety edge strip
      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(beltLength + 0.2, 0.06, 0.05),
        orangeGuardMat
      );
      guard.position.set(0, beltY + 0.14, side * (railZ + 0.06));
      conveyorGroup.add(guard);
    });

    // Support legs & footplates grounded flush on Y=0
    const legCount = size === 'small' ? 3 : size === 'medium' ? 4 : 5;
    for (let i = 0; i < legCount; i++) {
      const x = -halfLen + 0.6 + (i / (legCount - 1)) * (beltLength - 1.2);
      [-1, 1].forEach((side) => {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, beltY - 0.12, 0.16),
          steelFrameMat
        );
        leg.position.set(x, (beltY - 0.12) / 2, side * railZ);
        leg.castShadow = true;
        conveyorGroup.add(leg);

        const foot = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.06, 0.36),
          brushedRollerMat
        );
        foot.position.set(x, 0.03, side * railZ);
        conveyorGroup.add(foot);
      });

      const crossBrace = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.12, railZ * 2),
        steelFrameMat
      );
      crossBrace.position.set(x, 0.65, 0);
      conveyorGroup.add(crossBrace);
    }

    // Drive Pulley (Right, +X) & Tail Pulley (Left, -X)
    const pulleyMeshes: THREE.Group[] = [];
    const createPulley = (x: number, isDrive: boolean) => {
      const pGroup = new THREE.Group();
      pGroup.position.set(x, beltY - pulleyRadius, 0);
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(pulleyRadius, pulleyRadius, beltWidth + 0.08, 28),
        pulleyRubberMat
      );
      drum.rotation.x = Math.PI / 2;
      drum.castShadow = true;
      pGroup.add(drum);

      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, beltWidth + 0.9, 16),
        brushedRollerMat
      );
      shaft.rotation.x = Math.PI / 2;
      pGroup.add(shaft);

      // Spoke bar to visibly read pulley rotation
      const hubBar = new THREE.Mesh(
        new THREE.BoxGeometry(pulleyRadius * 1.4, 0.07, beltWidth + 0.14),
        isDrive ? orangeGuardMat : brushedRollerMat
      );
      pGroup.add(hubBar);

      conveyorGroup.add(pGroup);
      pulleyMeshes.push(pGroup);

      // Bearing pillow blocks
      [-1, 1].forEach((side) => {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.28, 0.22),
          brushedRollerMat
        );
        block.position.set(x, beltY - pulleyRadius, side * (railZ + 0.06));
        conveyorGroup.add(block);
      });

      if (isDrive) {
        // Composite electric drive motor + gearbox
        const gearbox = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.52, 0.45),
          steelFrameMat
        );
        gearbox.position.set(x + 0.22, beltY - pulleyRadius, railZ + 0.48);
        conveyorGroup.add(gearbox);

        const motorBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.72, 20),
          motorMat
        );
        motorBody.rotation.z = Math.PI / 2;
        motorBody.position.set(x - 0.35, beltY - pulleyRadius, railZ + 0.56);
        motorBody.castShadow = true;
        conveyorGroup.add(motorBody);
      }
    };
    createPulley(halfLen, true);
    createPulley(-halfLen, false);

    // Carrying & Return Idlers
    const idlerMeshes: THREE.Mesh[] = [];
    const idlerCount = size === 'small' ? 7 : size === 'medium' ? 10 : 13;
    const idlerGeo = new THREE.CylinderGeometry(0.085, 0.085, beltWidth + 0.04, 14);
    for (let i = 0; i < idlerCount; i++) {
      const x = -halfLen + 0.9 + (i / (idlerCount - 1)) * (beltLength - 1.8);
      const topIdler = new THREE.Mesh(idlerGeo, brushedRollerMat);
      topIdler.rotation.x = Math.PI / 2;
      topIdler.position.set(x, beltY - 0.09, 0);
      conveyorGroup.add(topIdler);
      idlerMeshes.push(topIdler);

      if (i % 2 === 0) {
        const retIdler = new THREE.Mesh(idlerGeo, brushedRollerMat);
        retIdler.rotation.x = Math.PI / 2;
        retIdler.position.set(x, beltY - pulleyRadius * 2 + 0.09, 0);
        conveyorGroup.add(retIdler);
        idlerMeshes.push(retIdler);
      }
    }

    // Carrying Top Belt & Return Bottom Belt
    const topBelt = new THREE.Mesh(
      new THREE.BoxGeometry(beltLength, 0.075, beltWidth),
      beltTopMat
    );
    topBelt.position.set(0, beltY, 0);
    topBelt.castShadow = true;
    topBelt.receiveShadow = true;
    conveyorGroup.add(topBelt);

    const botBelt = new THREE.Mesh(
      new THREE.BoxGeometry(beltLength, 0.06, beltWidth - 0.04),
      beltTopMat
    );
    botBelt.position.set(0, beltY - pulleyRadius * 2, 0);
    conveyorGroup.add(botBelt);

    // Traveling Vulcanized Splice / Joint Marker
    const spliceGroup = new THREE.Group();
    const spliceMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.4,
      roughness: 0.35,
      metalness: 0.4,
    });
    const spliceStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.095, beltWidth + 0.06),
      spliceMat
    );
    spliceGroup.add(spliceStrip);

    // Finger-joint diagonal visual bars
    const seamMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.4,
      metalness: 0.2,
    });
    [-0.22, 0, 0.22].forEach((offsetX) => {
      const seam = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.11, beltWidth * 0.88),
        seamMat
      );
      seam.position.set(offsetX, 0, 0);
      seam.rotation.y = 0.28;
      spliceGroup.add(seam);
    });
    spliceGroup.position.set(0, beltY + 0.006, 0);
    conveyorGroup.add(spliceGroup);

    // InstancedBulk Ore Material chunks moving along the top belt
    const oreCount = size === 'small' ? 36 : size === 'medium' ? 56 : 78;
    const oreGeo = new THREE.DodecahedronGeometry(0.16, 0);
    const oreMat = new THREE.MeshStandardMaterial({
      color: 0x57534e,
      roughness: 0.9,
      metalness: 0.15,
    });
    const oreInstanced = new THREE.InstancedMesh(oreGeo, oreMat, oreCount);
    oreInstanced.castShadow = !isSoftwareGl;
    oreInstanced.frustumCulled = false;

    const oreData = Array.from({ length: oreCount }, (_, i) => ({
      t: i / oreCount,
      z: (Math.sin(i * 3.17) * 0.52) * (beltWidth * 0.72),
      yOff: 0.1 + (i % 3) * 0.045,
      sX: 0.7 + (i % 5) * 0.14,
      sY: 0.55 + (i % 4) * 0.12,
      sZ: 0.75 + ((i * 2) % 5) * 0.13,
      rot: i * 0.7,
    }));
    const colorVar = new THREE.Color();
    oreData.forEach((_, i) => {
      const shade = 0.26 + (i % 4) * 0.04;
      colorVar.setRGB(shade * 1.15, shade, shade * 0.92);
      oreInstanced.setColorAt(i, colorVar);
    });
    if (oreInstanced.instanceColor) oreInstanced.instanceColor.needsUpdate = true;
    conveyorGroup.add(oreInstanced);

    // Sensor Assemblies (mounted on brackets with clickable raycast layer)
    const sensorMeshes: { mesh: THREE.Object3D; sensor: SensorConfig; glowMat: THREE.MeshStandardMaterial }[] = [];
    const sensorGroupRoot = new THREE.Group();
    conveyorGroup.add(sensorGroupRoot);

    const activeSensorList: SensorConfig[] =
      sensors.length > 0
        ? sensors
        : [
            { id: 'def-v', sensorId: 'VIB-1', conveyorId: 'demo', conveyorSize: size, type: 'vibration', label: 'Vibration', location: 'Side Frame', unit: 'g', positionRatio: 0.45, side: 'left', status: 'Active' },
            { id: 'def-t', sensorId: 'TMP-1', conveyorId: 'demo', conveyorSize: size, type: 'temperature', label: 'Temperature', location: 'Side Frame', unit: '°C', positionRatio: 0.52, side: 'right', status: 'Active' },
            { id: 'def-s', sensorId: 'STR-1', conveyorId: 'demo', conveyorSize: size, type: 'strain', label: 'Strain', location: 'Overhead Arch', unit: 'kN', positionRatio: 0.58, side: 'top', status: 'Active' },
          ];

    activeSensorList.forEach((sensor) => {
      const sColor =
        sensor.type === 'vibration'
          ? 0x0ea5e9
          : sensor.type === 'temperature'
            ? 0xf97316
            : 0x10b981;

      const sg = new THREE.Group();
      const xPos = -halfLen + 1.2 + sensor.positionRatio * (beltLength - 2.4);

      const bracketMat = brushedRollerMat;
      const bodyMat = new THREE.MeshStandardMaterial({
        color: sColor,
        emissive: sColor,
        emissiveIntensity: 0.45,
        metalness: 0.55,
        roughness: 0.28,
      });

      if (sensor.side === 'top') {
        // Overhead scanning gantry arch
        const postL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), steelFrameMat);
        postL.position.set(xPos, beltY + 0.55, -railZ);
        sg.add(postL);
        const postR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), steelFrameMat);
        postR.position.set(xPos, beltY + 0.55, railZ);
        sg.add(postR);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, railZ * 2 + 0.08), steelFrameMat);
        bar.position.set(xPos, beltY + 1.18, 0);
        sg.add(bar);

        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.36), bodyMat);
        pod.position.set(xPos, beltY + 1.05, 0);
        pod.userData = { sensorId: sensor.id };
        pod.layers.enable(1);
        sg.add(pod);
        sensorMeshes.push({ mesh: pod, sensor, glowMat: bodyMat });
      } else {
        const zSide = sensor.side === 'left' ? -1 : 1;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.32), bracketMat);
        arm.position.set(xPos, beltY + 0.18, zSide * (railZ + 0.14));
        sg.add(arm);

        const pod = new THREE.Mesh(
          sensor.type === 'vibration'
            ? new THREE.CylinderGeometry(0.16, 0.18, 0.36, 16)
            : new THREE.BoxGeometry(0.3, 0.3, 0.3),
          bodyMat
        );
        pod.position.set(xPos, beltY + 0.42, zSide * (railZ + 0.18));
        pod.userData = { sensorId: sensor.id };
        pod.layers.enable(1);
        sg.add(pod);

        // Beacon antenna
        const mast = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8),
          brushedRollerMat
        );
        mast.position.set(xPos, beltY + 0.72, zSide * (railZ + 0.18));
        sg.add(mast);

        sensorMeshes.push({ mesh: pod, sensor, glowMat: bodyMat });
      }
      sensorGroupRoot.add(sg);
    });

    // Click Raycaster on sensors (layer 1)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    const handlePointerDown = (e: PointerEvent) => {
      if (!stateRef.current.onSelectSensor || !stateRef.current.showSensors) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        sensorMeshes.map((s) => s.mesh),
        false
      );
      if (hits.length > 0) {
        const hitId = hits[0].object.userData?.sensorId;
        const found = sensorMeshes.find((s) => s.sensor.id === hitId);
        if (found) stateRef.current.onSelectSensor(found.sensor);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Smooth delta-clamped animation loop for both Conventional and SpliceSense-3X modes
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let splicePhase = 0.25;
    let oreOffset = 0;

    function tick(now: number) {
      if (disposed) return;
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;

      const {
        mode: curMode,
        deterioration: det,
        selectedSensorId: selId,
        showSensors: showS,
        speedMultiplier: spd,
        paused: isPaused,
      } = stateRef.current;

      const ratio = det / 100;
      const activeSpeed = isPaused ? 0 : (size === 'large' ? 1.4 : size === 'medium' ? 1.2 : 1.0) * spd;

      // Belt texture scrolling
      beltTex.offset.x -= dt * 0.65 * activeSpeed;

      // Rotating pulleys & idlers
      for (let i = 0; i < pulleyMeshes.length; i++) {
        pulleyMeshes[i].rotation.z -= dt * 3.1 * activeSpeed;
      }
      for (let i = 0; i < idlerMeshes.length; i++) {
        idlerMeshes[i].rotation.y -= dt * 4.5 * activeSpeed;
      }

      // Splice travel around top belt (continuous smooth loop)
      splicePhase = (splicePhase + dt * 0.18 * activeSpeed) % 1;
      const spliceX = -halfLen + 0.4 + splicePhase * (beltLength - 0.8);
      spliceGroup.position.x = spliceX;

      // Splice color & thermal glow based on deterioration
      if (det >= 72) {
        spliceMat.color.setHex(0xef4444);
        spliceMat.emissive.setHex(0xef4444);
        spliceMat.emissiveIntensity = 0.85 + Math.sin(now * 0.012) * 0.3;
      } else if (det >= 48) {
        spliceMat.color.setHex(0xf97316);
        spliceMat.emissive.setHex(0xf97316);
        spliceMat.emissiveIntensity = 0.65;
      } else if (det >= 25) {
        spliceMat.color.setHex(0x38bdf8);
        spliceMat.emissive.setHex(0x38bdf8);
        spliceMat.emissiveIntensity = 0.5;
      } else {
        spliceMat.color.setHex(0x10b981);
        spliceMat.emissive.setHex(0x10b981);
        spliceMat.emissiveIntensity = 0.38;
      }

      // Micro mechanical vibration proportional to deterioration
      if (!isPaused && det > 20) {
        const amp = (det - 20) * 0.0005 * (curMode === 'conventional' ? 1.4 : 0.7);
        conveyorGroup.position.y = Math.sin(now * 0.05) * amp;
        conveyorGroup.position.z = Math.cos(now * 0.038) * amp * 0.55;
      } else {
        conveyorGroup.position.y = THREE.MathUtils.damp(conveyorGroup.position.y, 0, 8, dt);
        conveyorGroup.position.z = THREE.MathUtils.damp(conveyorGroup.position.z, 0, 8, dt);
      }

      // Instanced bulk ore traveling smoothly on belt
      oreOffset = (oreOffset + dt * 0.14 * activeSpeed) % 1;
      for (let i = 0; i < oreCount; i++) {
        const d = oreData[i];
        const t = (d.t + oreOffset) % 1;
        const x = -halfLen + 0.35 + t * (beltLength - 0.7);
        _vec3.set(x, beltY + d.yOff, d.z);
        _euler.set(d.rot, d.rot * 0.6, 0);
        _quat.setFromEuler(_euler);
        _scale.set(d.sX, d.sY, d.sZ);
        _mat4.compose(_vec3, _quat, _scale);
        oreInstanced.setMatrixAt(i, _mat4);
      }
      oreInstanced.instanceMatrix.needsUpdate = true;

      // Toggle sensors visibility (hidden in Conventional mode!)
      sensorGroupRoot.visible = showS && curMode === 'splicesense';
      if (sensorGroupRoot.visible) {
        for (let i = 0; i < sensorMeshes.length; i++) {
          const { sensor, glowMat, mesh } = sensorMeshes[i];
          const isSel = selId === sensor.id || selId === sensor.sensorId;
          mesh.scale.setScalar(isSel ? 1.28 : 1.0);
          glowMat.emissiveIntensity = isSel
            ? 1.15
            : det >= 65
              ? 0.65 + Math.sin(now * 0.012) * 0.25
              : 0.42 + ratio * 0.2;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      frameId = requestAnimationFrame(tick);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      beltTex.dispose();
      floorTex.dispose();
      oreGeo.dispose();
      renderer.dispose();
    };
  }, [size, sensorKey]);

  if (webglUnavailable) {
    return (
      <div
        className={`w-full ${heightClass} rounded-xl border border-slate-700 bg-[#0a1526] flex flex-col items-center justify-center p-8 text-center space-y-2`}
      >
        <p className="font-display text-2xl font-bold text-white">3D Viewport Unavailable</p>
        <p className="text-sm text-slate-400 max-w-md">
          WebGL rendering could not be initialized on this browser. Please switch to the 2D Engineering Layout view or enable hardware acceleration.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-slate-800 bg-[#07101d]`}
    >
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-[#060d18]/85 border border-slate-700/70 text-xs text-slate-300 flex items-center gap-2">
        <span className="font-mono text-sky-400 font-semibold uppercase">{size}</span>
        <span aria-hidden="true">·</span>
        <span>
          {mode === 'conventional'
            ? 'Conventional (0 Sensors)'
            : `SpliceSense-3X (${sensors.length || 3} Sensors)`}
        </span>
        <span aria-hidden="true" className="hidden sm:inline">·</span>
        <span className="hidden sm:inline text-slate-400">Drag to orbit · Scroll to zoom</span>
      </div>
    </div>
  );
};
