import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ClothDesignLook,
  FABRIC_SWATCH_PRESETS,
  FitPassport,
  FitStatusTone,
  FitVerdict,
  GarmentSKU,
} from '../types/fit';
import { Eye, Layers, RotateCcw } from 'lucide-react';

interface Drape3DViewerProps {
  passport: FitPassport;
  garment: Pick<GarmentSKU, 'category' | 'sleeve_style' | 'title'>;
  verdict: FitVerdict;
  recommendedSize: string;
  clothLook: ClothDesignLook;
  onChangeClothLook: (look: ClothDesignLook) => void;
  onWebGLFallback?: () => void;
}

type CameraPreset = 'front' | 'side' | 'shoulder' | 'back';

const TONE_HEX: Record<FitStatusTone, string> = {
  ideal: '#166534',
  warning: '#B45309',
  critical: '#B91C1C',
};

interface LoftSlice {
  y: number;
  rx: number;
  rz: number;
  zOffset?: number;
}

/**
 * Builds an elliptical lofted BufferGeometry from cross-section slices.
 */
function buildEllipticalLoftGeometry(
  slices: LoftSlice[],
  radialSegments = 52,
  capTop = false,
  capBottom = false
): THREE.BufferGeometry {
  const ringCount = slices.length;
  const stride = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < ringCount; i++) {
    const { y, rx, rz, zOffset = 0 } = slices[i];
    const v = i / Math.max(1, ringCount - 1);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const x = Math.sin(theta) * rx;
      // Subtle anatomical pectoral contour on anterior (+Z) face
      const frontBulge =
        Math.cos(theta) > 0 ? Math.pow(Math.cos(theta), 2) * 0.055 * rz : 0;
      const z = Math.cos(theta) * rz + zOffset + frontBulge;

      positions.push(x, y, z);
      uvs.push(u * 2, v * 2);
    }
  }

  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);

      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  if (capBottom && slices.length > 0) {
    const bottomSlice = slices[0];
    const centerIdx = positions.length / 3;
    positions.push(0, bottomSlice.y, bottomSlice.zOffset ?? 0);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIdx, j + 1, j);
    }
  }

  if (capTop && slices.length > 0) {
    const topIndex = slices.length - 1;
    const topSlice = slices[topIndex];
    const centerIdx = positions.length / 3;
    const ringStart = topIndex * stride;
    positions.push(0, topSlice.y, topSlice.zOffset ?? 0);
    uvs.push(0.5, 1);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIdx, ringStart + j, ringStart + j + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Generates a tapered limb/sleeve cylinder along a 3D start -> end segment.
 */
function buildLimbTubeGeometry(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radiusTop: number,
  radiusBottom: number,
  radialSegments = 32,
  openEnded = false
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(end, start);
  const length = dir.length();
  const geom = new THREE.CylinderGeometry(
    radiusTop,
    radiusBottom,
    length,
    radialSegments,
    8,
    openEnded
  );

  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  const mat = new THREE.Matrix4().compose(
    mid,
    quat,
    new THREE.Vector3(1, 1, 1)
  );
  geom.applyMatrix4(mat);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a crisp woven/knit matte fabric texture for the 3 locked swatches.
 */
function createProceduralClothTexture(
  look: ClothDesignLook
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = look.baseColorHex;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle atelier cotton twill / jersey micro-weave
    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle =
        y % 6 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(0, y, 512, 1);
    }
    for (let x = 0; x < 512; x += 3) {
      ctx.fillStyle =
        x % 6 === 0 ? 'rgba(255,255,255,0.024)' : 'rgba(0,0,0,0.028)';
      ctx.fillRect(x, 0, 1, 512);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.5, 2.5);
  texture.needsUpdate = true;
  return texture;
}

export const Drape3DViewer: React.FC<Drape3DViewerProps> = ({
  passport,
  garment,
  verdict,
  clothLook,
  onChangeClothLook,
  onWebGLFallback,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('front');
  const [showMannequin, setShowMannequin] = useState<boolean>(true);
  const [isXRayCloth, setIsXRayCloth] = useState<boolean>(false);
  const [showGuides, setShowGuides] = useState<boolean>(true);

  const sceneHandlesRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    dynamicGroup: THREE.Group;
    requestRender: () => void;
    setCameraView: (preset: CameraPreset) => void;
  } | null>(null);

  // Trigger physical skin-tight cling, red pull lines, and stomach ride-up ONLY when actual physical chest ease <= 1.0 cm
  const chestEaseCm = verdict.effective_chest_ease_cm;
  const targetMinEaseCm = verdict.target_ease_range_cm[0];
  const isTightRestrictive = verdict.is_physically_tight_ride_up;

  // Radial clearance for positive-ease silhouettes (Fitted Close vs. Relaxed Room vs. Boxy Drape)
  const radialDrapeGapCm = Math.max(0.25, chestEaseCm / (2 * Math.PI));

  // 1. Initialize WebGLRenderer, Scene, Lighting, and OrbitControls once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      onWebGLFallback?.();
      return;
    }

    const gl = renderer.getContext();
    if (!gl) {
      renderer.dispose();
      onWebGLFallback?.();
      return;
    }

    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererInfo = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
      : '';
    const isSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererInfo);

    const width = Math.max(240, container.clientWidth || 340);
    const height = Math.max(280, container.clientHeight || 340);

    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setClearColor('#EFECE4', 1);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      onWebGLFallback?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#EFECE4');

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envMap = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    scene.environment = envMap;
    pmremGenerator.dispose();

    // Warm Atelier Three-Point Lighting (tuned so #DDD5C9 clay arms and abdomen read with rich warm shading, never washed-out white)
    const hemiLight = new THREE.HemisphereLight('#FFF8EE', '#C8BCA8', 0.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFFBF4', 1.15);
    keyLight.position.set(42, 58, 72);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#E6DACB', 0.55);
    fillLight.position.set(-52, 18, 42);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#D2C2B0', 0.65);
    rimLight.position.set(0, 45, -70);
    scene.add(rimLight);

    // Subtle Atelier Pedestal Base Ring
    const floorGroup = new THREE.Group();
    floorGroup.position.set(0, -45, 0);
    const discGeom = new THREE.RingGeometry(13.5, 14.0, 48);
    discGeom.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      color: '#CFC7BA',
      side: THREE.DoubleSide,
    });
    floorGroup.add(new THREE.Mesh(discGeom, discMat));
    scene.add(floorGroup);

    // Camera framed to show full upper-to-lower mannequin (neck down to pelvis/upper thigh)
    const camera = new THREE.PerspectiveCamera(35, width / height, 2, 600);
    camera.position.set(0, 0, 178);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.enablePan = false;
    controls.minDistance = 85;
    controls.maxDistance = 250;
    controls.minPolarAngle = Math.PI * 0.16;
    controls.maxPolarAngle = Math.PI * 0.84;
    controls.target.set(0, -4, 0);
    controls.update();

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    let rafId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      if (
        !isSoftwareGl ||
        typeof WebGL2RenderingContext === 'undefined' ||
        !(gl instanceof WebGL2RenderingContext)
      ) {
        cb();
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        cb();
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.clientWaitSync(sync, 0, 0);
        if (
          status === gl.ALREADY_SIGNALED ||
          status === gl.CONDITION_SATISFIED
        ) {
          gl.deleteSync(sync);
          cb();
        } else {
          setTimeout(poll, 4);
        }
      };
      setTimeout(poll, 4);
    };

    const requestRender = () => {
      if (disposed || rafId !== 0) return;
      rafId = requestAnimationFrame(() => {
        if (disposed) return;
        renderer.render(scene, camera);
        afterDraw(() => {
          rafId = 0;
        });
      });
    };

    controls.addEventListener('change', requestRender);

    const setCameraView = (preset: CameraPreset) => {
      if (preset === 'front') {
        camera.position.set(0, 0, 178);
        controls.target.set(0, -4, 0);
      } else if (preset === 'side') {
        camera.position.set(162, 0, 36);
        controls.target.set(0, -4, 0);
      } else if (preset === 'shoulder') {
        camera.position.set(44, 24, 92);
        controls.target.set(14, 15, 0);
      } else if (preset === 'back') {
        camera.position.set(0, 0, -178);
        controls.target.set(0, -4, 0);
      }
      controls.update();
      requestRender();
    };

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(220, entry.contentRect.width);
        const h = Math.max(260, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    sceneHandlesRef.current = {
      renderer,
      scene,
      camera,
      controls,
      dynamicGroup,
      requestRender,
      setCameraView,
    };

    requestRender();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else if (mesh.material) {
            const mat = mesh.material as THREE.MeshStandardMaterial;
            mat.map?.dispose();
            mat.dispose();
          }
        }
      });
      envMap.dispose();
      renderer.dispose();
      sceneHandlesRef.current = null;
    };
  }, [onWebGLFallback]);

  // 2. Rebuild Parametric Mannequin (Neck to Upper Thigh) & Garment Shell on size/swatch/layer updates
  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles) return;

    const { dynamicGroup, requestRender } = handles;

    // Cleanly dispose previous parametric meshes
    while (dynamicGroup.children.length > 0) {
      const child = dynamicGroup.children[0];
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => {
              (m as THREE.MeshStandardMaterial).map?.dispose();
              m.dispose();
            });
          } else {
            (mesh.material as THREE.MeshStandardMaterial).map?.dispose();
            mesh.material.dispose();
          }
        }
      });
      dynamicGroup.remove(child);
    }

    // --- ANATOMICAL SCALE (1 unit = 0.68 cm so neck-to-upper-thigh fits studio frame cleanly) ---
    const S = 0.68;

    // Locked strictly to user's real FitPassport body dimensions
    const uChestCirc = passport.chest_cm * S;
    const uShoulderW = passport.shoulder_cm * S;
    const uTorsoLen = passport.torso_length_cm * S;
    const uArmLen = passport.arm_length_cm * S;

    // Garment SizeSpec dimensions
    const spec = verdict.spec;
    const gChestCirc = spec.chest_cm * S;
    const gShoulderW = spec.shoulder_cm * S;

    // Vertical anatomical datums on the mannequin
    const neckBaseY = 26.5;
    const uShoulderY = 22.0;
    const armpitLevelY = 15.0;
    const chestLevelY = 11.5;
    const ribcageLevelY = 4.0;
    const waistLevelY = -3.0;
    const lowerAbdomenY = neckBaseY - uTorsoLen * 0.85;
    const beltLevelY = neckBaseY - uTorsoLen; // Natural trouser belt line
    // Extend ~18 cm below the belt line through pelvis/hips down to upper thighs!
    const hipFullestY = beltLevelY - 7.5 * S;
    const pelvisThighBaseY = beltLevelY - 18.0 * S;

    // Mannequin elliptical semi-axes (rx = lateral half-width, rz = anterior-posterior half-depth)
    const uChestR = uChestCirc / (2 * Math.PI);
    const uChestRx = uChestR * 1.15;
    const uChestRz = uChestR * 0.85;
    const uHalfShoulder = uShoulderW / 2;

    const uRibRx = uChestRx * 0.92;
    const uRibRz = uChestRz * 0.89;
    const uWaistRx = uChestRx * 0.84;
    const uWaistRz = uChestRz * 0.82;
    const uAbdomenRx = uChestRx * 0.87;
    const uAbdomenRz = uChestRz * 0.85;
    const uBeltRx = uChestRx * 0.89;
    const uBeltRz = uChestRz * 0.86;
    const uHipRx = uChestRx * 0.96;
    const uHipRz = uChestRz * 0.92;
    const uThighBaseRx = uChestRx * 0.91;
    const uThighBaseRz = uChestRz * 0.87;

    const neckRx = Math.max(4.0, uChestRx * 0.34);
    const neckRz = Math.max(3.6, uChestRz * 0.37);

    // Relaxed anatomical arm angle
    const armAngle = 0.23; // ~13.2 degrees outward
    const sinA = Math.sin(armAngle);
    const cosA = Math.cos(armAngle);

    const leftShoulderBone = new THREE.Vector3(-uHalfShoulder, uShoulderY, 0);
    const rightShoulderBone = new THREE.Vector3(uHalfShoulder, uShoulderY, 0);

    const armTopR = Math.max(2.95, uChestRz * 0.4);
    const armElbowR = armTopR * 0.82;
    const armWristR = Math.max(1.9, armTopR * 0.62);

    const leftElbowPos = new THREE.Vector3(
      -uHalfShoulder - sinA * (uArmLen * 0.52),
      uShoulderY - cosA * (uArmLen * 0.52),
      0.3
    );
    const rightElbowPos = new THREE.Vector3(
      uHalfShoulder + sinA * (uArmLen * 0.52),
      uShoulderY - cosA * (uArmLen * 0.52),
      0.3
    );

    const leftWristPos = new THREE.Vector3(
      -uHalfShoulder - sinA * uArmLen,
      uShoulderY - cosA * uArmLen,
      0.9
    );
    const rightWristPos = new THREE.Vector3(
      uHalfShoulder + sinA * uArmLen,
      uShoulderY - cosA * uArmLen,
      0.9
    );

    //Helper to get mannequin torso rx/rz at any vertical height y
    const getMannequinRadiusAtY = (y: number): { rx: number; rz: number } => {
      if (y >= uShoulderY) {
        const t = Math.min(
          1,
          Math.max(0, (y - uShoulderY) / Math.max(0.1, neckBaseY - uShoulderY))
        );
        return {
          rx: THREE.MathUtils.lerp(uHalfShoulder, neckRx, t),
          rz: THREE.MathUtils.lerp(uChestRz * 0.82, neckRz, t),
        };
      }
      if (y >= chestLevelY) {
        const t = (y - chestLevelY) / Math.max(0.1, uShoulderY - chestLevelY);
        return {
          rx: THREE.MathUtils.lerp(uChestRx, uHalfShoulder * 0.96, t),
          rz: THREE.MathUtils.lerp(uChestRz, uChestRz * 0.84, t),
        };
      }
      if (y >= waistLevelY) {
        const t = (y - waistLevelY) / Math.max(0.1, chestLevelY - waistLevelY);
        return {
          rx: THREE.MathUtils.lerp(uWaistRx, uChestRx, t),
          rz: THREE.MathUtils.lerp(uWaistRz, uChestRz, t),
        };
      }
      if (y >= beltLevelY) {
        const t = (y - beltLevelY) / Math.max(0.1, waistLevelY - beltLevelY);
        return {
          rx: THREE.MathUtils.lerp(uBeltRx, uWaistRx, t),
          rz: THREE.MathUtils.lerp(uBeltRz, uWaistRz, t),
        };
      }
      const t = Math.min(
        1,
        Math.max(
          0,
          (y - pelvisThighBaseY) / Math.max(0.1, beltLevelY - pelvisThighBaseY)
        )
      );
      return {
        rx: THREE.MathUtils.lerp(uThighBaseRx, uHipRx, t),
        rz: THREE.MathUtils.lerp(uThighBaseRz, uHipRz, t),
      };
    };

    // =========================================================================
    // 1. FULL SCULPTED UPPER-TO-LOWER MANNEQUIN (Neck to Upper Thigh in #DDD5C9)
    // =========================================================================
    if (showMannequin) {
      const mannequinGroup = new THREE.Group();

      // Rich matte warm clay finish (#DDD5C9 perceived under studio lighting) with low envMapIntensity so arms and stomach never wash out to white
      const clayMaterial = new THREE.MeshStandardMaterial({
        color: '#C7B6A1',
        roughness: 0.92,
        metalness: 0.01,
        envMapIntensity: 0.16,
      });

      const accentWoodMaterial = new THREE.MeshStandardMaterial({
        color: '#7C4D34',
        roughness: 0.52,
        metalness: 0.12,
      });

      const darkBeltMaterial = new THREE.MeshStandardMaterial({
        color: '#3A3530',
        roughness: 0.6,
        metalness: 0.1,
      });

      // Continuous anatomical torso from upper thighs/pelvis -> belt -> lower abdomen -> waist -> chest -> shoulders -> neck
      const torsoSlices: LoftSlice[] = [
        {
          y: pelvisThighBaseY,
          rx: uThighBaseRx,
          rz: uThighBaseRz,
          zOffset: -0.1,
        },
        {
          y: hipFullestY,
          rx: uHipRx,
          rz: uHipRz,
          zOffset: 0.0,
        },
        {
          y: beltLevelY,
          rx: uBeltRx,
          rz: uBeltRz,
          zOffset: 0.25,
        },
        {
          y: lowerAbdomenY,
          rx: uAbdomenRx,
          rz: uAbdomenRz,
          zOffset: 0.45,
        },
        {
          y: waistLevelY,
          rx: uWaistRx,
          rz: uWaistRz,
          zOffset: 0.35,
        },
        {
          y: ribcageLevelY,
          rx: uRibRx,
          rz: uRibRz,
          zOffset: 0.55,
        },
        {
          y: chestLevelY,
          rx: uChestRx,
          rz: uChestRz,
          zOffset: 0.75,
        },
        {
          y: armpitLevelY,
          rx: Math.max(uChestRx * 1.01, uHalfShoulder - 1.6),
          rz: uChestRz * 0.94,
          zOffset: 0.45,
        },
        {
          y: uShoulderY - 1.0,
          rx: Math.max(uChestRx * 0.96, uHalfShoulder - 0.8),
          rz: uChestRz * 0.84,
          zOffset: 0.1,
        },
        {
          y: uShoulderY + 0.2,
          rx: uHalfShoulder * 0.85,
          rz: uChestRz * 0.76,
          zOffset: 0,
        },
        {
          y: neckBaseY - 1.2,
          rx: neckRx * 1.32,
          rz: neckRz * 1.18,
          zOffset: 0,
        },
        { y: neckBaseY, rx: neckRx, rz: neckRz, zOffset: 0 },
        {
          y: neckBaseY + 4.8,
          rx: neckRx * 0.92,
          rz: neckRz * 0.92,
          zOffset: 0,
        },
      ];

      const torsoGeom = buildEllipticalLoftGeometry(
        torsoSlices,
        52,
        true,
        true
      );
      mannequinGroup.add(new THREE.Mesh(torsoGeom, clayMaterial));

      // Distinct Dark Belt-Line Ring (#3A3530) permanently sculpted around the mannequin's belt line
      const beltRingSlices: LoftSlice[] = [
        {
          y: beltLevelY - 0.65,
          rx: uBeltRx + 0.22,
          rz: uBeltRz + 0.22,
          zOffset: 0.25,
        },
        {
          y: beltLevelY + 0.65,
          rx: uBeltRx + 0.22,
          rz: uBeltRz + 0.22,
          zOffset: 0.25,
        },
      ];
      const beltBandGeom = buildEllipticalLoftGeometry(
        beltRingSlices,
        52,
        false,
        false
      );
      mannequinGroup.add(new THREE.Mesh(beltBandGeom, darkBeltMaterial));

      // Wooden Neck Finial Cap & Lower Pedestal Post
      const neckCapGeom = new THREE.CylinderGeometry(
        neckRx * 0.86,
        neckRx * 0.9,
        1.3,
        32
      );
      neckCapGeom.translate(0, neckBaseY + 5.4, 0);
      mannequinGroup.add(new THREE.Mesh(neckCapGeom, accentWoodMaterial));

      const standHeight = Math.max(4, pelvisThighBaseY + 45);
      const standPostGeom = new THREE.CylinderGeometry(
        1.8,
        2.2,
        standHeight,
        24
      );
      standPostGeom.translate(0, (pelvisThighBaseY - 45) / 2, -0.1);
      mannequinGroup.add(new THREE.Mesh(standPostGeom, accentWoodMaterial));

      // Sculpted Deltoid Shoulders + Two-Segment Anatomical Clay Arms (Shoulder -> Elbow -> Wrist)
      const leftShoulderCenter = new THREE.Vector3(
        leftShoulderBone.x + 0.7,
        leftShoulderBone.y - 0.9,
        0
      );
      const rightShoulderCenter = new THREE.Vector3(
        rightShoulderBone.x - 0.7,
        rightShoulderBone.y - 0.9,
        0
      );

      const deltoidCapGeomL = new THREE.SphereGeometry(armTopR * 0.92, 24, 18);
      deltoidCapGeomL.translate(
        leftShoulderCenter.x,
        leftShoulderCenter.y,
        leftShoulderCenter.z
      );
      mannequinGroup.add(new THREE.Mesh(deltoidCapGeomL, clayMaterial));

      const deltoidCapGeomR = new THREE.SphereGeometry(armTopR * 0.92, 24, 18);
      deltoidCapGeomR.translate(
        rightShoulderCenter.x,
        rightShoulderCenter.y,
        rightShoulderCenter.z
      );
      mannequinGroup.add(new THREE.Mesh(deltoidCapGeomR, clayMaterial));

      // Upper arm (shoulder to elbow) + Forearm (elbow to wrist) in matching warm clay
      mannequinGroup.add(
        new THREE.Mesh(
          buildLimbTubeGeometry(
            leftShoulderCenter,
            leftElbowPos,
            armTopR * 0.95,
            armElbowR,
            28,
            false
          ),
          clayMaterial
        )
      );
      mannequinGroup.add(
        new THREE.Mesh(
          buildLimbTubeGeometry(
            leftElbowPos,
            leftWristPos,
            armElbowR,
            armWristR,
            28,
            false
          ),
          clayMaterial
        )
      );

      mannequinGroup.add(
        new THREE.Mesh(
          buildLimbTubeGeometry(
            rightShoulderCenter,
            rightElbowPos,
            armTopR * 0.95,
            armElbowR,
            28,
            false
          ),
          clayMaterial
        )
      );
      mannequinGroup.add(
        new THREE.Mesh(
          buildLimbTubeGeometry(
            rightElbowPos,
            rightWristPos,
            armElbowR,
            armWristR,
            28,
            false
          ),
          clayMaterial
        )
      );

      dynamicGroup.add(mannequinGroup);
    }

    // =========================================================================
    // 2. PARAMETRIC 3D GARMENT SHELL: CONTINUOUS SHOULDER YOKE + SEAMLESS CAPS
    //    + TRUTHFUL TIGHTNESS / RIDE-UP / AIR-GAP PHYSICS
    // =========================================================================
    const garmentGroup = new THREE.Group();

    const clothTexture = createProceduralClothTexture(clothLook);

    const clothMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clothTexture,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
      transparent: isXRayCloth,
      opacity: isXRayCloth ? 0.55 : 1.0,
      depthWrite: !isXRayCloth,
      emissive:
        showGuides && isTightRestrictive
          ? new THREE.Color('#B91C1C')
          : new THREE.Color('#000000'),
      emissiveIntensity: showGuides && isTightRestrictive ? 0.14 : 0,
    });

    // --- Compute Radial Clearance, Hem Height (with Ride-Up on Tight XS), and Sleeve Width ---
    let gChestRx: number;
    let gChestRz: number;
    let gRibRx: number;
    let gRibRz: number;
    let gWaistRx: number;
    let gWaistRz: number;
    let gHemRx: number;
    let gHemRz: number;
    let gHemY: number;
    let sleeveTopR: number;
    let sleeveCuffR: number;
    let gSleeveLen: number;

    const skinTightClingScaled = 0.18 * S; // +0.15cm to +0.18cm skin-tight cling

    if (isTightRestrictive) {
      // PHYSICALLY TIGHT / RIDE-UP MODE (chestEaseCm <= 1.0 cm, e.g., Size XS when smaller than or choking chest):
      // 1. Clamp torso tightly around mannequin chest & waist contour (+0.15cm cling, zero boxy overhang)
      gChestRx = uChestRx + skinTightClingScaled;
      gChestRz = uChestRz + skinTightClingScaled;
      gRibRx = uRibRx + skinTightClingScaled;
      gRibRz = uRibRz + skinTightClingScaled;
      gWaistRx = uWaistRx + skinTightClingScaled;
      gWaistRz = uWaistRz + skinTightClingScaled;

      // 2. Apply realistic horizontal-stretch vertical ride-up:
      // Shorten rendered hem height upward so a physically tight XS clearly exposes the mannequin's bare lower stomach above the dark belt ring!
      const effectiveTightnessCm = Math.max(
        2.5,
        Math.abs(chestEaseCm) + (1.5 - chestEaseCm) * 1.4
      );
      const rideUpCm = Math.min(6.0, Math.max(3.6, effectiveTightnessCm * 0.55));
      const rawRiddenUpY =
        neckBaseY - (verdict.effective_length_cm - rideUpCm) * S;
      gHemY = Math.max(rawRiddenUpY, beltLevelY + 4.2 * S);

      const bodyAtHem = getMannequinRadiusAtY(gHemY);
      gHemRx = bodyAtHem.rx + skinTightClingScaled;
      gHemRz = bodyAtHem.rz + skinTightClingScaled;

      // 3. Tighten sleeve cylinder right down onto mannequin's bicep (+0.15cm tight grip)
      sleeveTopR = armTopR + skinTightClingScaled * 1.1;
      sleeveCuffR =
        garment.category === 'tshirt'
          ? armTopR * 0.88 + skinTightClingScaled
          : armWristR + skinTightClingScaled;
      gSleeveLen = Math.max(10, (spec.sleeve_cm - 1.2) * S);
    } else if (chestEaseCm <= 8.0) {
      // FITTED CLOSE / SNUG MODE (positive chest room +1.1 to +8.0 cm, e.g. Size M on a larger chest):
      // Sits cleanly close to the body with tailored sides WITHOUT falsely riding up above the stomach!
      const fittedGapScaled = Math.max(0.24, (chestEaseCm / (2 * Math.PI)) * S);
      gChestRx = uChestRx + fittedGapScaled * 1.05;
      gChestRz = uChestRz + fittedGapScaled * 1.0;
      gRibRx = Math.max(uRibRx + fittedGapScaled * 0.95, gChestRx * 0.91);
      gRibRz = Math.max(uRibRz + fittedGapScaled * 0.95, gChestRz * 0.9);
      gWaistRx = Math.max(uWaistRx + fittedGapScaled * 0.95, gChestRx * 0.88);
      gWaistRz = Math.max(uWaistRz + fittedGapScaled * 0.95, gChestRz * 0.87);

      // True length landing (no false stomach ride-up)
      gHemY = neckBaseY - verdict.effective_length_cm * S;
      const bodyAtHem = getMannequinRadiusAtY(gHemY);
      gHemRx = Math.max(
        bodyAtHem.rx + fittedGapScaled * 0.95,
        gChestRx * 0.91
      );
      gHemRz = Math.max(
        bodyAtHem.rz + fittedGapScaled * 0.95,
        gChestRz * 0.9
      );

      const sleeveFittedGap = Math.max(0.28 * S, fittedGapScaled * 0.85);
      sleeveTopR = armTopR + sleeveFittedGap;
      sleeveCuffR =
        garment.category === 'tshirt'
          ? sleeveTopR * 0.91
          : Math.max(armWristR + 0.35 * S, sleeveTopR * 0.68);
      gSleeveLen = spec.sleeve_cm * S;
    } else {
      // RELAXED ROOM / BOXY DRAPE MODE (chestEaseCm > 8.0 cm):
      // Expand garment cross-section outward by true radial ease
      const radialGapScaled = radialDrapeGapCm * S;
      const gBaseR = (verdict.effective_chest_cm * S) / (2 * Math.PI);
      const gBaseRx = gBaseR * 1.15;
      const gBaseRz = gBaseR * 0.85;

      gChestRx = Math.max(
        uChestRx + radialGapScaled * 1.15,
        gBaseRx + radialGapScaled * 0.45
      );
      gChestRz = Math.max(
        uChestRz + radialGapScaled * 1.05,
        gBaseRz + radialGapScaled * 0.45
      );

      // Hang sides straighter for a boxy drape in Regular / Oversized
      const boxiness =
        verdict.drape_tag === 'BOXY DRAPE'
          ? 0.99
          : verdict.target_preference === 'regular'
          ? 0.95
          : 0.92;

      gRibRx = Math.max(uRibRx + radialGapScaled, gChestRx * (boxiness - 0.01));
      gRibRz = Math.max(uRibRz + radialGapScaled, gChestRz * (boxiness - 0.01));
      gWaistRx = Math.max(uWaistRx + radialGapScaled, gChestRx * boxiness);
      gWaistRz = Math.max(uWaistRz + radialGapScaled, gChestRz * boxiness);

      // Drop hem below the belt line toward the mid-fly / low hip per effective_length_cm
      gHemY = neckBaseY - verdict.effective_length_cm * S;
      const bodyAtHem = getMannequinRadiusAtY(gHemY);
      gHemRx = Math.max(
        bodyAtHem.rx + radialGapScaled * 1.1,
        gChestRx * (boxiness + 0.02)
      );
      gHemRz = Math.max(
        bodyAtHem.rz + radialGapScaled * 1.05,
        gChestRz * (boxiness + 0.02)
      );

      // Widen sleeve cylinders noticeably around the arms so open arm clearance is visible
      const sleeveGapScaled = Math.max(0.65 * S, radialGapScaled * 0.95);
      sleeveTopR = armTopR + sleeveGapScaled;
      sleeveCuffR =
        garment.category === 'tshirt'
          ? sleeveTopR * 0.96
          : Math.max(armWristR + 0.65 * S, sleeveTopR * 0.72);
      gSleeveLen = spec.sleeve_cm * S;
    }

    // --- CONTINUOUS LOFTED SHOULDER YOKE UP TO COLLAR (ZERO BARE SHOULDERS) ---
    const yokeClearance = isTightRestrictive
      ? skinTightClingScaled * 1.4
      : Math.max(0.65 * S, radialDrapeGapCm * S * 0.6);

    const gCollarRx = neckRx + Math.max(0.35 * S, yokeClearance * 0.8);
    const gCollarRz = neckRz + Math.max(0.35 * S, yokeClearance * 0.8);

    // Shoulder yoke completely encloses the mannequin's upper chest and deltoid shoulder slope
    const fullShoulderYokeRx = uHalfShoulder + armTopR * 0.56 + yokeClearance;
    const fullShoulderYokeRz = uChestRz * 0.88 + yokeClearance;

    const garmentTorsoSlices: LoftSlice[] = [
      { y: gHemY, rx: gHemRx, rz: gHemRz, zOffset: 0.15 },
      {
        y: (gHemY + waistLevelY) * 0.5,
        rx: (gHemRx + gWaistRx) * 0.5,
        rz: (gHemRz + gWaistRz) * 0.5,
        zOffset: 0.3,
      },
      { y: waistLevelY, rx: gWaistRx, rz: gWaistRz, zOffset: 0.35 },
      { y: ribcageLevelY, rx: gRibRx, rz: gRibRz, zOffset: 0.55 },
      { y: chestLevelY, rx: gChestRx, rz: gChestRz, zOffset: 0.75 },
      {
        y: armpitLevelY,
        rx: Math.max(gChestRx, fullShoulderYokeRx * 0.98),
        rz: Math.max(gChestRz * 0.96, fullShoulderYokeRz),
        zOffset: 0.45,
      },
      {
        y: uShoulderY - 0.8,
        rx: fullShoulderYokeRx,
        rz: fullShoulderYokeRz,
        zOffset: 0.1,
      },
      {
        y: uShoulderY + 0.5,
        rx: fullShoulderYokeRx * 0.9,
        rz: fullShoulderYokeRz * 0.9,
        zOffset: 0,
      },
      {
        y: uShoulderY + 2.0,
        rx: (fullShoulderYokeRx * 0.68 + gCollarRx) * 0.52,
        rz: (fullShoulderYokeRz * 0.76 + gCollarRz) * 0.52,
        zOffset: 0,
      },
      {
        y: neckBaseY + 0.4,
        rx: gCollarRx,
        rz: gCollarRz,
        zOffset: 0,
      },
    ];

    const garmentTorsoGeom = buildEllipticalLoftGeometry(
      garmentTorsoSlices,
      56,
      false,
      false
    );
    const garmentTorsoMesh = new THREE.Mesh(garmentTorsoGeom, clothMaterial);
    garmentTorsoMesh.renderOrder = isXRayCloth ? 2 : 1;
    garmentGroup.add(garmentTorsoMesh);

    // --- SEAMLESS ROUNDED SHOULDER CAP DOMES (Flush with Shoulder Slope, ZERO bare clay or puffy bulge) ---
    const leftShoulderCapCenter = new THREE.Vector3(
      -uHalfShoulder + 0.25,
      uShoulderY - 1.15,
      0.04
    );
    const rightShoulderCapCenter = new THREE.Vector3(
      uHalfShoulder - 0.25,
      uShoulderY - 1.15,
      0.04
    );

    const capRx = sleeveTopR * 1.12;
    const capRy = sleeveTopR * 0.76;
    const capRz = Math.max(sleeveTopR * 1.02, fullShoulderYokeRz * 0.82);

    const leftCapDomeGeom = new THREE.SphereGeometry(1, 28, 22);
    leftCapDomeGeom.scale(capRx, capRy, capRz);
    leftCapDomeGeom.translate(
      leftShoulderCapCenter.x,
      leftShoulderCapCenter.y,
      leftShoulderCapCenter.z
    );
    garmentGroup.add(new THREE.Mesh(leftCapDomeGeom, clothMaterial));

    const rightCapDomeGeom = new THREE.SphereGeometry(1, 28, 22);
    rightCapDomeGeom.scale(capRx, capRy, capRz);
    rightCapDomeGeom.translate(
      rightShoulderCapCenter.x,
      rightShoulderCapCenter.y,
      rightShoulderCapCenter.z
    );
    garmentGroup.add(new THREE.Mesh(rightCapDomeGeom, clothMaterial));

    // --- SLEEVE CYLINDERS & STITCHED SHOULDER SEAM PLACEMENT AT ±(garmentShoulder / 2) ---
    const gHalfShoulder = gShoulderW / 2;
    const shoulderDeltaHalf = gHalfShoulder - uHalfShoulder;

    // Physical sleeve cylinder starts at the shoulder cap dome and extends down along the arm vector
    const totalArmReachFromBone = Math.max(
      gSleeveLen,
      shoulderDeltaHalf + gSleeveLen
    );

    const leftCuffPos = new THREE.Vector3(
      leftShoulderCapCenter.x - sinA * totalArmReachFromBone,
      leftShoulderCapCenter.y - cosA * totalArmReachFromBone,
      leftShoulderCapCenter.z +
        (totalArmReachFromBone / Math.max(1, uArmLen)) * 0.85
    );
    const rightCuffPos = new THREE.Vector3(
      rightShoulderCapCenter.x + sinA * totalArmReachFromBone,
      rightShoulderCapCenter.y - cosA * totalArmReachFromBone,
      rightShoulderCapCenter.z +
        (totalArmReachFromBone / Math.max(1, uArmLen)) * 0.85
    );

    const leftSleeveGeom = buildLimbTubeGeometry(
      leftShoulderCapCenter,
      leftCuffPos,
      sleeveTopR * 1.03,
      sleeveCuffR,
      32,
      true
    );
    const rightSleeveGeom = buildLimbTubeGeometry(
      rightShoulderCapCenter,
      rightCuffPos,
      sleeveTopR * 1.03,
      sleeveCuffR,
      32,
      true
    );
    garmentGroup.add(new THREE.Mesh(leftSleeveGeom, clothMaterial));
    garmentGroup.add(new THREE.Mesh(rightSleeveGeom, clothMaterial));

    // Collar & Category Details (T-Shirt Crew Rib vs. Shirt Collar, Placket & Cuffs)
    if (garment.category === 'tshirt') {
      const collarRingGeom = new THREE.TorusGeometry(gCollarRx, 0.72, 16, 44);
      collarRingGeom.rotateX(Math.PI / 2);
      collarRingGeom.scale(1, 1, gCollarRz / gCollarRx);
      collarRingGeom.translate(0, neckBaseY + 0.45, 0);
      garmentGroup.add(new THREE.Mesh(collarRingGeom, clothMaterial));
    } else {
      const shirtCollarSlices: LoftSlice[] = [
        { y: neckBaseY + 0.2, rx: gCollarRx * 1.02, rz: gCollarRz * 1.02 },
        { y: neckBaseY + 2.2, rx: gCollarRx * 1.06, rz: gCollarRz * 1.06 },
        { y: neckBaseY + 0.7, rx: gCollarRx * 1.24, rz: gCollarRz * 1.22 },
      ];
      garmentGroup.add(
        new THREE.Mesh(
          buildEllipticalLoftGeometry(shirtCollarSlices, 40, false, false),
          clothMaterial
        )
      );

      const placketHeight = Math.max(10, neckBaseY - gHemY - 0.4);
      const placketGeom = new THREE.BoxGeometry(1.6, placketHeight, 0.42);
      placketGeom.translate(0, (neckBaseY + gHemY) * 0.5, gChestRz + 0.65);
      garmentGroup.add(new THREE.Mesh(placketGeom, clothMaterial));
    }

    dynamicGroup.add(garmentGroup);

    // =========================================================================
    // 3. STITCHED SHOULDER SEAMS (SNAPPED FLUSH +0.02 ON MESH SURFACE),
    //    ANATOMICAL LANDMARKS & TIGHTNESS TENSION LINES
    // =========================================================================
    const guidesGroup = new THREE.Group();

    const seamColor = showGuides
      ? isTightRestrictive
        ? '#B91C1C'
        : '#8C583A'
      : clothLook.seamColorHex;
    const seamRadius = showGuides ? 0.19 : 0.14;
    const seamMat = new THREE.MeshBasicMaterial({ color: seamColor });

    // Compute exact parametric fraction along the sleeve cylinder (or inward on shoulder cap)
    // so the stitched armhole seam ring sits flush (+0.02 offset) directly on the outer mesh surface!
    const sleeveStartR = sleeveTopR * 1.03;
    const leftSleeveLen = leftCuffPos.distanceTo(leftShoulderCapCenter);
    const isNarrowShoulder = shoulderDeltaHalf < -0.15;
    const sleeveFractionT = isNarrowShoulder
      ? 0.0
      : shoulderDeltaHalf > 0.25
      ? Math.min(
          0.42,
          Math.max(0.08, (shoulderDeltaHalf * 0.85) / Math.max(1, leftSleeveLen))
        )
      : 0.04;

    const buildFlushShoulderSeamAndTopStitch = (
      capCenter: THREE.Vector3,
      cuffPos: THREE.Vector3,
      side: -1 | 1
    ) => {
      const axisDir = new THREE.Vector3()
        .subVectors(cuffPos, capCenter)
        .normalize();

      // Ortho basis perpendicular to the exact sleeve cylinder axis:
      // upOrtho points toward the top ridge of the sleeve/shoulder (+Y)
      const rawUp = new THREE.Vector3(0, 1, 0);
      const upOrtho = rawUp
        .clone()
        .addScaledVector(axisDir, -rawUp.dot(axisDir))
        .normalize();
      const frontOrtho = new THREE.Vector3()
        .crossVectors(upOrtho, axisDir)
        .normalize();

      let ringCenter: THREE.Vector3;
      let rxSurface: number;
      let rzSurface: number;

      if (isNarrowShoulder) {
        // Pulled slightly inward onto the shoulder cap dome surface (+0.02 offset, flush with shoulder slope)
        const inwardShift = Math.min(
          0.7,
          Math.max(0.25, Math.abs(shoulderDeltaHalf) * 0.35)
        );
        ringCenter = capCenter
          .clone()
          .add(new THREE.Vector3(-side * inwardShift, 0, 0));
        rxSurface = capRy * 0.88 + 0.02;
        rzSurface = capRz * 0.88 + 0.02;
      } else {
        // Directly on the tapered sleeve cylinder cross-section at sleeveFractionT (+0.02 offset)
        ringCenter = capCenter.clone().lerp(cuffPos, sleeveFractionT);
        const exactCylR = THREE.MathUtils.lerp(
          sleeveStartR,
          sleeveCuffR,
          sleeveFractionT
        );
        rxSurface = exactCylR + 0.02;
        rzSurface = exactCylR + 0.02;
      }

      const loopPts: THREE.Vector3[] = [];
      const loopSegments = 36;
      for (let k = 0; k <= loopSegments; k++) {
        const a = (k / loopSegments) * Math.PI * 2;
        const p = ringCenter
          .clone()
          .addScaledVector(upOrtho, Math.sin(a) * rxSurface)
          .addScaledVector(frontOrtho, Math.cos(a) * rzSurface);
        loopPts.push(p);
      }

      const loopCurve = new THREE.CatmullRomCurve3(loopPts, true);
      const loopGeom = new THREE.TubeGeometry(
        loopCurve,
        40,
        seamRadius,
        8,
        true
      );
      guidesGroup.add(new THREE.Mesh(loopGeom, seamMat));

      // Top shoulder seam stitch running flush along the shoulder yoke from collar to the exact top vertex of the loop
      const topOfSeam = ringCenter
        .clone()
        .addScaledVector(upOrtho, rxSurface);
      const collarAnchor = new THREE.Vector3(
        side * (gCollarRx + 0.02),
        neckBaseY + 0.42,
        0
      );
      const midSlope = new THREE.Vector3(
        (collarAnchor.x + topOfSeam.x) * 0.5,
        (collarAnchor.y + topOfSeam.y) * 0.5 + 0.16,
        0.04
      );
      const topStitchCurve = new THREE.CatmullRomCurve3([
        collarAnchor,
        midSlope,
        topOfSeam,
      ]);
      const topStitchGeom = new THREE.TubeGeometry(
        topStitchCurve,
        24,
        seamRadius * 0.9,
        8,
        false
      );
      guidesGroup.add(new THREE.Mesh(topStitchGeom, seamMat));
    };

    buildFlushShoulderSeamAndTopStitch(
      leftShoulderCapCenter,
      leftCuffPos,
      -1
    );
    buildFlushShoulderSeamAndTopStitch(
      rightShoulderCapCenter,
      rightCuffPos,
      1
    );

    if (showGuides) {
      const landmarkMat = new THREE.MeshBasicMaterial({ color: '#7C4D34' });
      const statusHemMat = new THREE.MeshBasicMaterial({
        color: TONE_HEX[verdict.overall_tone],
      });

      // 1. Anatomical Shoulder-Bone Anchor Dots at ±(userShoulder / 2)
      const boneDotGeom = new THREE.SphereGeometry(0.9, 16, 16);
      const leftBoneDot = new THREE.Mesh(boneDotGeom, landmarkMat);
      leftBoneDot.position.set(
        -uHalfShoulder,
        uShoulderY + 1.05,
        0.15
      );
      guidesGroup.add(leftBoneDot);

      const rightBoneDot = new THREE.Mesh(boneDotGeom.clone(), landmarkMat);
      rightBoneDot.position.set(
        uHalfShoulder,
        uShoulderY + 1.05,
        0.15
      );
      guidesGroup.add(rightBoneDot);

      // 2. Wrist Landmark Rings at both wrists
      const wristDirLeft = new THREE.Vector3(-sinA, -cosA, 0.04).normalize();
      const wristDirRight = new THREE.Vector3(sinA, -cosA, 0.04).normalize();

      const leftWristRing = new THREE.TorusGeometry(
        armWristR + 0.15,
        0.22,
        10,
        28
      );
      leftWristRing.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          wristDirLeft
        )
      );
      leftWristRing.translate(leftWristPos.x, leftWristPos.y, leftWristPos.z);
      guidesGroup.add(new THREE.Mesh(leftWristRing, landmarkMat));

      const rightWristRing = new THREE.TorusGeometry(
        armWristR + 0.15,
        0.22,
        10,
        28
      );
      rightWristRing.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          wristDirRight
        )
      );
      rightWristRing.translate(
        rightWristPos.x,
        rightWristPos.y,
        rightWristPos.z
      );
      guidesGroup.add(new THREE.Mesh(rightWristRing, landmarkMat));

      // 3. Garment Bottom Hem Status Ring
      const hemPts: THREE.Vector3[] = [];
      for (let j = 0; j <= 48; j++) {
        const th = (j / 48) * Math.PI * 2;
        hemPts.push(
          new THREE.Vector3(
            Math.sin(th) * (gHemRx + 0.14),
            gHemY,
            Math.cos(th) * (gHemRz + 0.14) + 0.15
          )
        );
      }
      const hemCurve = new THREE.CatmullRomCurve3(hemPts, true);
      guidesGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(hemCurve, 48, 0.28, 8, true),
          statusHemMat
        )
      );

      // 4. Horizontal Terracotta Pull / Tension Lines (#B91C1C) across stretched chest & armpits when tight
      if (isTightRestrictive) {
        const tensionMat = new THREE.MeshBasicMaterial({ color: '#B91C1C' });
        const tensionLevels = [
          { y: armpitLevelY - 0.5, rx: gChestRx + 0.22, rz: gChestRz + 0.25 },
          { y: chestLevelY + 0.5, rx: gChestRx + 0.24, rz: gChestRz + 0.3 },
          { y: ribcageLevelY + 1.2, rx: gRibRx + 0.22, rz: gRibRz + 0.25 },
        ];

        for (const lvl of tensionLevels) {
          const arcPts: THREE.Vector3[] = [];
          // Front horizontal tension arc from -65 deg to +65 deg across chest & armpits
          for (let s = -12; s <= 12; s++) {
            const angle = (s / 12) * (Math.PI * 0.38);
            arcPts.push(
              new THREE.Vector3(
                Math.sin(angle) * lvl.rx,
                lvl.y + Math.cos(angle * 2) * 0.35,
                Math.cos(angle) * lvl.rz + 0.78
              )
            );
          }
          const tensionCurve = new THREE.CatmullRomCurve3(arcPts, false);
          guidesGroup.add(
            new THREE.Mesh(
              new THREE.TubeGeometry(tensionCurve, 28, 0.24, 8, false),
              tensionMat
            )
          );
        }
      }
    }

    dynamicGroup.add(guidesGroup);
    requestRender();
  }, [
    passport,
    garment.category,
    garment.sleeve_style,
    verdict,
    clothLook,
    showMannequin,
    isXRayCloth,
    showGuides,
    isTightRestrictive,
    radialDrapeGapCm,
    chestEaseCm,
    targetMinEaseCm,
  ]);

  const handleSelectCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    sceneHandlesRef.current?.setCameraView(preset);
  };

  return (
    <div
      className="w-full h-full bg-[#F3F0EA] border border-[#E7E3DC] p-3.5 select-none flex flex-col justify-between space-y-2.5"
      data-testid="drape-3d-viewer"
    >
      {/* Top 3D Header Bar with Locked 3 Garment Swatches + Dynamic Tightness / Drape Gap Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E7E3DC]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-widest text-[#141413] font-bold whitespace-nowrap shrink-0">
            3D FIT MODEL · SIZE {verdict.size}
          </span>

          {/* Honest Plain-English Drape Tag (ZERO un-evidenced radial cm numbers) */}
          <span
            className={`px-2 py-0.5 text-[10px] font-mono-tabular uppercase tracking-wider font-bold border whitespace-nowrap shrink-0 ${
              isTightRestrictive
                ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
                : verdict.drape_tag === 'FITTED CLOSE' &&
                  verdict.overall_tone !== 'ideal'
                ? 'border-[#B45309] bg-[#FEF3C7] text-[#B45309]'
                : 'border-[#E7E3DC] bg-white text-[#141413]'
            }`}
            data-testid="drape-status-badge"
          >
            {verdict.drape_tag}
          </span>
        </div>

        {/* 3 Locked Compact Garment Color Swatches: Black | Forest | Espresso */}
        <div
          className="inline-flex items-center gap-1"
          role="group"
          aria-label="Garment Color Swatches"
        >
          {FABRIC_SWATCH_PRESETS.map((swatch) => {
            const isSelected = clothLook.id === swatch.id;
            return (
              <button
                key={swatch.id}
                type="button"
                onClick={() => onChangeClothLook(swatch)}
                className={`px-2 py-0.5 text-[10px] border inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                    : 'bg-white border-[#E7E3DC] text-[#6B665E] font-medium hover:text-[#141413] hover:border-[#6E4730]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: swatch.baseColorHex }}
                />
                <span>{swatch.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3D WebGL Canvas Stage */}
      <div className="relative w-full h-[320px] sm:h-[340px] bg-[#EFECE4] border border-[#E7E3DC] overflow-hidden">
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label={`Interactive 3D mannequin and ${garment.category} fit shell for Size ${verdict.size}`}
        />

        {/* Subtle Top-Left Legend */}
        <div className="pointer-events-none absolute top-2 left-2 bg-white/90 border border-[#E7E3DC] px-2 py-0.5 text-[10px] text-[#6B665E] flex items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#7C4D34]" />
            Shoulder Bone
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-1 bg-[#3A3530]" />
            Belt Line
          </span>
        </div>

        {/* Subtle Bottom-Right Drag Hint */}
        <div className="pointer-events-none absolute bottom-2 right-2 bg-white/85 border border-[#E7E3DC] px-2 py-0.5 text-[10px] text-[#6B665E]">
          Drag 360° · Scroll zoom
        </div>
      </div>

      {/* Compact Bottom Toolbar: Camera Presets + Layer Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
        {/* Camera Presets: [ Front | Side | Shoulder Zoom | Back ] */}
        <div
          className="inline-flex flex-wrap items-center gap-1"
          role="group"
          aria-label="3D Camera View Presets"
        >
          {(
            [
              { id: 'front', label: 'Front' },
              { id: 'side', label: 'Side' },
              { id: 'shoulder', label: 'Shoulder Zoom' },
              { id: 'back', label: 'Back' },
            ] as { id: CameraPreset; label: string }[]
          ).map((cam) => {
            const isActive = cameraPreset === cam.id;
            return (
              <button
                key={cam.id}
                type="button"
                onClick={() => handleSelectCameraPreset(cam.id)}
                className={`px-2 py-1 text-[10px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                    : 'bg-white border-[#E7E3DC] text-[#6B665E] hover:text-[#141413] hover:border-[#6E4730]'
                }`}
              >
                {cam.label}
              </button>
            );
          })}
        </div>

        {/* Layer Toggles: [ Mannequin | X-Ray Cloth | Seam & Fit Guides ] */}
        <div
          className="inline-flex flex-wrap items-center gap-1"
          role="group"
          aria-label="3D Layer Toggles"
        >
          <button
            type="button"
            onClick={() => setShowMannequin((v) => !v)}
            aria-pressed={showMannequin}
            className={`px-2 py-1 text-[10px] font-semibold border inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              showMannequin
                ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                : 'bg-white border-[#E7E3DC] text-[#6B665E] hover:text-[#141413]'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Mannequin</span>
          </button>

          <button
            type="button"
            onClick={() => setIsXRayCloth((v) => !v)}
            aria-pressed={isXRayCloth}
            className={`px-2 py-1 text-[10px] font-semibold border inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              isXRayCloth
                ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                : 'bg-white border-[#E7E3DC] text-[#6B665E] hover:text-[#141413]'
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>X-Ray Cloth</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            aria-pressed={showGuides}
            className={`px-2 py-1 text-[10px] font-semibold border inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              showGuides
                ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                : 'bg-white border-[#E7E3DC] text-[#6B665E] hover:text-[#141413]'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>Seam &amp; Fit Guides</span>
          </button>
        </div>
      </div>
    </div>
  );
};
