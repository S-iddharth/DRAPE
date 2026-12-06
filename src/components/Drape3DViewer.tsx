import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ClothDesignLook,
  FABRIC_SWATCH_PRESETS,
  FitPassport,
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

interface LoftSlice {
  y: number;
  rx: number;
  rz: number;
  zOffset?: number;
}

/**
 * Builds an elliptical lofted BufferGeometry from vertical cross-section slices.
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

interface OrientedCrossSection {
  center: THREE.Vector3;
  upVec: THREE.Vector3;
  frontVec: THREE.Vector3;
  rUp: number;
  rDown: number;
  rFrontBack: number;
}

/**
 * Evaluates a point on an oriented elliptical cross-section with asymmetric
 * upper (shoulder roll) vs. lower (gravity underarm hang) radii.
 */
function sampleOrientedCrossSectionPoint(
  section: OrientedCrossSection,
  theta: number,
  radialPad = 0
): THREE.Vector3 {
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const rVert = (sinT >= 0 ? section.rUp : section.rDown) + radialPad;
  const rDepth = section.rFrontBack + radialPad;

  return section.center
    .clone()
    .addScaledVector(section.upVec, sinT * rVert)
    .addScaledVector(section.frontVec, cosT * rDepth);
}

/**
 * Builds a smooth, continuous contoured shoulder-slope-to-sleeve lofted geometry
 * from an array of oriented 3D cross-sections (eliminating chunky sphere shoulder-pad domes).
 */
function buildOrientedSectionLoftGeometry(
  sections: OrientedCrossSection[],
  radialSegments = 36,
  capStart = true
): THREE.BufferGeometry {
  const ringCount = sections.length;
  const stride = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < ringCount; i++) {
    const sec = sections[i];
    const v = i / Math.max(1, ringCount - 1);
    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const pt = sampleOrientedCrossSectionPoint(sec, theta, 0);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(u * 1.5, v * 1.5);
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

  if (capStart && sections.length > 0) {
    const startSec = sections[0];
    const centerIdx = positions.length / 3;
    positions.push(startSec.center.x, startSec.center.y, startSec.center.z);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIdx, j + 1, j);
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
 * Generates a tapered limb cylinder along a 3D start -> end segment.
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
        alpha: true,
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
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.background = 'transparent';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      onWebGLFallback?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = null;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envMap = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    scene.environment = envMap;
    pmremGenerator.dispose();
    // Restore transparent clear color after PMREMGenerator completes
    renderer.setClearColor(0x000000, 0);

    // Warm Atelier Three-Point Lighting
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

    // Subtle Atelier Pedestal Base Ring on the blue cutting mat
    const floorGroup = new THREE.Group();
    floorGroup.position.set(0, -39, 0);
    const discGeom = new THREE.RingGeometry(11.8, 12.4, 48);
    discGeom.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    floorGroup.add(new THREE.Mesh(discGeom, discMat));
    scene.add(floorGroup);

    const camera = new THREE.PerspectiveCamera(35, width / height, 2, 600);
    camera.position.set(0, -3.5, 168);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.enablePan = false;
    controls.minDistance = 75;
    controls.maxDistance = 250;
    controls.minPolarAngle = Math.PI * 0.16;
    controls.maxPolarAngle = Math.PI * 0.84;
    controls.target.set(0, -3.5, 0);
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
        renderer.setClearColor(0x000000, 0);
        renderer.render(scene, camera);
        afterDraw(() => {
          rafId = 0;
        });
      });
    };

    controls.addEventListener('change', requestRender);

    const setCameraView = (preset: CameraPreset) => {
      if (preset === 'front') {
        camera.position.set(0, -3.5, 168);
        controls.target.set(0, -3.5, 0);
      } else if (preset === 'side') {
        camera.position.set(158, -3.5, 34);
        controls.target.set(0, -3.5, 0);
      } else if (preset === 'shoulder') {
        // Framed squarely on the shoulder slope, shoulder-bone dot, and sleeve drape
        camera.position.set(34, 18, 78);
        controls.target.set(15, 13, 0);
      } else if (preset === 'back') {
        camera.position.set(0, -3.5, -168);
        controls.target.set(0, -3.5, 0);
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

  // 2. Rebuild Parametric Mannequin & Continuous Shoulder-Roll Garment Shell on size/swatch/layer updates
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

    // --- ANATOMICAL SCALE (1 unit = 0.68 cm) ---
    const S = 0.68;

    const uChestCirc = passport.chest_cm * S;
    const uShoulderW = passport.shoulder_cm * S;
    const uTorsoLen = passport.torso_length_cm * S;
    const uArmLen = passport.arm_length_cm * S;

    const spec = verdict.spec;
    const shoulderDropPerSideCm = verdict.shoulder_drop_per_side_cm;

    // Vertical anatomical datums on the mannequin
    const neckBaseY = 26.5;
    const uShoulderY = 22.0;
    const armpitLevelY = 15.0;
    const chestLevelY = 11.5;
    const ribcageLevelY = 4.0;
    const waistLevelY = -3.0;
    const lowerAbdomenY = neckBaseY - uTorsoLen * 0.85;
    const beltLevelY = neckBaseY - uTorsoLen;
    const hipFullestY = beltLevelY - 7.5 * S;
    const pelvisThighBaseY = beltLevelY - 18.0 * S;

    // Mannequin elliptical semi-axes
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

    // Natural anatomical arm angle (~24 degrees outward matching 2D Blueprint for crisp armpit scye separation)
    const armAngle = 0.42;
    const sinA = Math.sin(armAngle);
    const cosA = Math.cos(armAngle);

    const leftShoulderBone = new THREE.Vector3(-uHalfShoulder, uShoulderY, 0);
    const rightShoulderBone = new THREE.Vector3(uHalfShoulder, uShoulderY, 0);

    const armTopR = Math.max(2.95, uChestRz * 0.4);
    const armElbowR = armTopR * 0.82;
    const armWristR = Math.max(1.9, armTopR * 0.62);

    const leftShoulderJoint = new THREE.Vector3(
      leftShoulderBone.x + 0.15,
      leftShoulderBone.y - 1.15,
      0
    );
    const rightShoulderJoint = new THREE.Vector3(
      rightShoulderBone.x - 0.15,
      rightShoulderBone.y - 1.15,
      0
    );

    const leftElbowPos = new THREE.Vector3(
      leftShoulderJoint.x - sinA * (uArmLen * 0.52),
      leftShoulderJoint.y - cosA * (uArmLen * 0.52),
      0.3
    );
    const rightElbowPos = new THREE.Vector3(
      rightShoulderJoint.x + sinA * (uArmLen * 0.52),
      rightShoulderJoint.y - cosA * (uArmLen * 0.52),
      0.3
    );

    const leftWristPos = new THREE.Vector3(
      leftShoulderJoint.x - sinA * uArmLen,
      leftShoulderJoint.y - cosA * uArmLen,
      0.9
    );
    const rightWristPos = new THREE.Vector3(
      rightShoulderJoint.x + sinA * uArmLen,
      rightShoulderJoint.y - cosA * uArmLen,
      0.9
    );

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
          rx: Math.max(uChestRx * 0.99, uHalfShoulder - 1.5),
          rz: uChestRz * 0.92,
          zOffset: 0.45,
        },
        {
          y: uShoulderY - 1.2,
          rx: Math.max(uChestRx * 0.92, uHalfShoulder - 1.35),
          rz: uChestRz * 0.8,
          zOffset: 0.1,
        },
        {
          y: uShoulderY,
          rx: uHalfShoulder * 0.76,
          rz: uChestRz * 0.7,
          zOffset: 0,
        },
        {
          y: neckBaseY - 1.2,
          rx: neckRx * 1.3,
          rz: neckRz * 1.16,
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

      // Dark Belt-Line Ring (#3A3530)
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
      mannequinGroup.add(
        new THREE.Mesh(
          buildEllipticalLoftGeometry(beltRingSlices, 52, false, false),
          darkBeltMaterial
        )
      );

      // Wooden Neck Finial Cap & Lower Pedestal Post
      const neckCapGeom = new THREE.CylinderGeometry(
        neckRx * 0.86,
        neckRx * 0.9,
        1.3,
        32
      );
      neckCapGeom.translate(0, neckBaseY + 5.4, 0);
      mannequinGroup.add(new THREE.Mesh(neckCapGeom, accentWoodMaterial));

      const standBaseY = -39;
      const standHeight = Math.max(4, pelvisThighBaseY - standBaseY);
      const standPostGeom = new THREE.CylinderGeometry(
        1.8,
        2.2,
        standHeight,
        24
      );
      standPostGeom.translate(0, (pelvisThighBaseY + standBaseY) / 2, -0.1);
      mannequinGroup.add(new THREE.Mesh(standPostGeom, accentWoodMaterial));

      const standPlinthGeom = new THREE.CylinderGeometry(7.2, 8.0, 1.1, 36);
      standPlinthGeom.translate(0, standBaseY + 0.55, -0.1);
      mannequinGroup.add(new THREE.Mesh(standPlinthGeom, accentWoodMaterial));

      // Subtle anatomical deltoid joint inside the clay arm (tucked cleanly inside garment crown)
      const deltoidCapGeomL = new THREE.SphereGeometry(armTopR * 0.78, 20, 16);
      deltoidCapGeomL.scale(0.88, 0.62, 0.88);
      deltoidCapGeomL.translate(
        leftShoulderJoint.x,
        leftShoulderJoint.y - 0.35,
        leftShoulderJoint.z
      );
      mannequinGroup.add(new THREE.Mesh(deltoidCapGeomL, clayMaterial));

      const deltoidCapGeomR = new THREE.SphereGeometry(armTopR * 0.78, 20, 16);
      deltoidCapGeomR.scale(0.88, 0.62, 0.88);
      deltoidCapGeomR.translate(
        rightShoulderJoint.x,
        rightShoulderJoint.y - 0.35,
        rightShoulderJoint.z
      );
      mannequinGroup.add(new THREE.Mesh(deltoidCapGeomR, clayMaterial));

      // Upper arm + Forearm in matching warm clay
      mannequinGroup.add(
        new THREE.Mesh(
          buildLimbTubeGeometry(
            leftShoulderJoint,
            leftElbowPos,
            armTopR * 0.9,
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
            rightShoulderJoint,
            rightElbowPos,
            armTopR * 0.9,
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
    // 2. PARAMETRIC 3D GARMENT SHELL: SMOOTH CONTOURED SHOULDER SLOPE (NO DOME PADS),
    //    MIGRATING ARMHOLE SEAM & GRAVITY SLEEVE DRAPE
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
      opacity: isXRayCloth ? 0.56 : 1.0,
      depthWrite: !isXRayCloth,
      emissive:
        showGuides && isTightRestrictive
          ? new THREE.Color('#B91C1C')
          : new THREE.Color('#000000'),
      emissiveIntensity: showGuides && isTightRestrictive ? 0.14 : 0,
    });

    // --- Compute Radial Clearance, Hem Height (with Ride-Up on Tight XS), and Sleeve Drape ---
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

    const skinTightClingScaled = 0.2 * S;

    if (isTightRestrictive) {
      // PHYSICALLY TIGHT / RIDE-UP MODE (chestEaseCm <= 1.0 cm)
      gChestRx = uChestRx + skinTightClingScaled;
      gChestRz = uChestRz + skinTightClingScaled;
      gRibRx = uRibRx + skinTightClingScaled;
      gRibRz = uRibRz + skinTightClingScaled;
      gWaistRx = uWaistRx + skinTightClingScaled;
      gWaistRz = uWaistRz + skinTightClingScaled;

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

      sleeveTopR = armTopR + skinTightClingScaled * 1.15;
      sleeveCuffR =
        garment.category === 'tshirt'
          ? armTopR * 0.87 + skinTightClingScaled
          : armWristR + skinTightClingScaled;
      gSleeveLen = Math.max(10, (spec.sleeve_cm - 1.2) * S);
    } else if (chestEaseCm <= 8.0) {
      // FITTED CLOSE / SNUG MODE (+1.1 to +8.0 cm chest ease)
      const fittedGapScaled = Math.max(0.26, (chestEaseCm / (2 * Math.PI)) * S);
      gChestRx = uChestRx + fittedGapScaled * 1.05;
      gChestRz = uChestRz + fittedGapScaled * 1.0;
      gRibRx = Math.max(uRibRx + fittedGapScaled * 0.95, gChestRx * 0.91);
      gRibRz = Math.max(uRibRz + fittedGapScaled * 0.95, gChestRz * 0.9);
      gWaistRx = Math.max(uWaistRx + fittedGapScaled * 0.95, gChestRx * 0.88);
      gWaistRz = Math.max(uWaistRz + fittedGapScaled * 0.95, gChestRz * 0.87);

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

      const sleeveFittedGap = Math.max(0.32 * S, fittedGapScaled * 0.85);
      sleeveTopR = armTopR + sleeveFittedGap;
      sleeveCuffR =
        garment.category === 'tshirt'
          ? sleeveTopR * 0.92
          : Math.max(armWristR + 0.35 * S, sleeveTopR * 0.68);
      gSleeveLen = spec.sleeve_cm * S;
    } else {
      // RELAXED ROOM / BOXY DRAPE MODE (chestEaseCm > 8.0 cm)
      const radialGapScaled = radialDrapeGapCm * S;
      const gBaseR = (verdict.effective_chest_cm * S) / (2 * Math.PI);
      const gBaseRx = gBaseR * 1.15;
      const gBaseRz = gBaseR * 0.85;

      // Keep relaxed torso width inside the anatomical shoulder joint so the armpit cleft separates cleanly
      gChestRx = Math.min(
        uHalfShoulder - 1.15,
        Math.max(
          uChestRx + Math.min(2.35, radialGapScaled * 0.88),
          Math.min(uChestRx + 2.45, gBaseRx)
        )
      );
      gChestRz = Math.max(
        uChestRz + radialGapScaled * 0.95,
        gBaseRz + radialGapScaled * 0.35
      );

      const boxiness =
        verdict.drape_tag === 'BOXY DRAPE'
          ? 0.99
          : verdict.target_preference === 'regular'
          ? 0.95
          : 0.92;

      gRibRx = Math.max(uRibRx + Math.min(2.2, radialGapScaled * 0.85), gChestRx * (boxiness - 0.01));
      gRibRz = Math.max(uRibRz + radialGapScaled * 0.9, gChestRz * (boxiness - 0.01));
      gWaistRx = Math.max(uWaistRx + Math.min(2.2, radialGapScaled * 0.85), gChestRx * boxiness);
      gWaistRz = Math.max(uWaistRz + radialGapScaled * 0.9, gChestRz * boxiness);

      gHemY = neckBaseY - verdict.effective_length_cm * S;
      const bodyAtHem = getMannequinRadiusAtY(gHemY);
      gHemRx = Math.max(
        bodyAtHem.rx + Math.min(2.3, radialGapScaled * 0.9),
        gChestRx * (boxiness + 0.01)
      );
      gHemRz = Math.max(
        bodyAtHem.rz + radialGapScaled * 0.95,
        gChestRz * (boxiness + 0.02)
      );

      const sleeveGapScaled = Math.max(0.55 * S, Math.min(1.35, radialGapScaled * 0.58));
      sleeveTopR = armTopR + sleeveGapScaled;
      sleeveCuffR =
        garment.category === 'tshirt'
          ? sleeveTopR * 0.96
          : Math.max(armWristR + 0.65 * S, sleeveTopR * 0.74);
      gSleeveLen = spec.sleeve_cm * S;
    }

    // --- NATURAL TRAPEZIUS-SLOPED TORSO YOKE (SLEEK CONTINUOUS DOWNWARD SLOPE, ZERO SHOULDER-PAD BUMPS) ---
    const yokeClearance = isTightRestrictive
      ? skinTightClingScaled * 1.15
      : Math.max(0.35 * S, Math.min(0.85 * S, radialDrapeGapCm * S * 0.35));

    const gCollarRx = neckRx + Math.max(0.3 * S, yokeClearance * 0.7);
    const gCollarRz = neckRz + Math.max(0.3 * S, yokeClearance * 0.7);

    // Taper torso yoke smoothly along the natural trapezius slope (cleanly enclosing mannequin shoulder)
    const upperYokeRx = uHalfShoulder * 0.96 + yokeClearance * 0.6;
    const upperYokeRz = uChestRz * 0.84 + yokeClearance;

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
        rx: gChestRx * 0.95,
        rz: Math.max(gChestRz * 0.91, upperYokeRz),
        zOffset: 0.42,
      },
      {
        y: uShoulderY - 0.95,
        rx: uHalfShoulder * 0.99 + yokeClearance * 0.55,
        rz: upperYokeRz,
        zOffset: 0.08,
      },
      {
        y: uShoulderY + 0.2,
        rx: uHalfShoulder * 0.89 + yokeClearance * 0.5,
        rz: uChestRz * 0.76 + yokeClearance * 0.75,
        zOffset: 0,
      },
      {
        y: neckBaseY - 1.15,
        rx: (uHalfShoulder * 0.58 + gCollarRx) * 0.5,
        rz: (uChestRz * 0.66 + gCollarRz) * 0.5,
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

    // --- CONTOURED SHOULDER-TO-SLEEVE LOFT & GRAVITY SLEEVE DRAPE ---
    // Gravity-true tailoring rule: excess fabric in oversized/drop-shoulder sleeves
    // hangs BELOW the arm (rDown) and around the front/back (rFrontBack) — NEVER puffing
    // upward above the shoulder bone (rUp stays flush with the mannequin's top arm contour)!
    const dropFactor = Math.max(
      0,
      Math.min(1, (shoulderDropPerSideCm - 0.5) / 5.0)
    );

    const rawDropDeltaScaled = Math.max(0, shoulderDropPerSideCm * S * 0.65);
    const totalArmReachFromJoint = Math.max(
      gSleeveLen,
      rawDropDeltaScaled + gSleeveLen * 0.94
    );

    // Top radius at the shoulder crown is strictly locked to the mannequin's natural upper arm + thin cloth thickness
    // so there is ZERO shoulder-pad bump on L/XL/XXL!
    const flushTopArmR =
      armTopR * 0.98 +
      (isTightRestrictive
        ? skinTightClingScaled
        : Math.min(0.48 * S, yokeClearance * 0.88));

    const buildSideShoulderAndSleeve = (side: -1 | 1) => {
      const jointPos =
        side === -1 ? leftShoulderJoint.clone() : rightShoulderJoint.clone();

      const armDir = new THREE.Vector3(
        side * sinA,
        -cosA,
        0.045
      ).normalize();

      const rawUp = new THREE.Vector3(side * 0.25, 1, 0).normalize();
      const armUpVec = rawUp
        .clone()
        .addScaledVector(armDir, -rawUp.dot(armDir))
        .normalize();
      const armFrontVec = new THREE.Vector3(0, 0, 1);

      // Station 0: Embedded deep inside the contoured shoulder yoke so there is ZERO notch or gap
      const yokeRootCenter = new THREE.Vector3(
        side * (uHalfShoulder - 4.4),
        uShoulderY - 1.15,
        0.04
      );

      // Station 1: Intermediate shoulder-yoke bridge station
      const yokeBridgeCenter = new THREE.Vector3(
        side * (uHalfShoulder - 2.0),
        uShoulderY - 0.72,
        0.05
      );

      // Station 2: Natural shoulder-bone crown (emerges flush at the deltoid curve with zero upward bump)
      const crownCenter = new THREE.Vector3(
        side * (uHalfShoulder - 0.35),
        uShoulderY - 0.85,
        0.05
      );

      const makeArmSectionAtDist = (
        distFromJoint: number
      ): OrientedCrossSection => {
        const progress = Math.max(
          0,
          Math.min(1, distFromJoint / Math.max(1, totalArmReachFromJoint))
        );

        // Gravity hang: on relaxed/drop-shoulder sizes, the sleeve drapes slightly steeper downward
        const gravityDropY =
          dropFactor *
          Math.pow(progress, 1.05) *
          (garment.category === 'tshirt' ? 1.55 : 1.0);
        const gravityInwardX =
          -side *
          dropFactor *
          Math.pow(progress, 1.15) *
          (garment.category === 'tshirt' ? 0.65 : 0.45);

        const baseCenter = jointPos
          .clone()
          .addScaledVector(armDir, distFromJoint);
        baseCenter.x += gravityInwardX;
        baseCenter.y -= gravityDropY;

        const targetOuterRAtCuff =
          sleeveCuffR *
          (1.0 +
            dropFactor *
              (garment.category === 'tshirt' ? 0.24 : 0.12));

        // At progress = 0 (shoulder crown), rUp is locked to flushTopArmR (no shoulder pad);
        // toward progress = 1 (cuff), rUp flares to targetOuterRAtCuff so oversized sleeves show a clear air gap around the arm!
        const rUp = THREE.MathUtils.lerp(
          flushTopArmR,
          targetOuterRAtCuff,
          Math.pow(progress, 0.82)
        );

        const extraVolumeR = THREE.MathUtils.lerp(
          sleeveTopR,
          sleeveCuffR,
          progress
        );
        const rDown =
          extraVolumeR *
          THREE.MathUtils.lerp(
            0.94,
            1.06 +
              dropFactor *
                (garment.category === 'tshirt' ? 0.24 : 0.14),
            progress
          );
        const rFrontBack = extraVolumeR * (0.98 + dropFactor * 0.14);

        return {
          center: baseCenter,
          upVec: armUpVec.clone(),
          frontVec: armFrontVec.clone(),
          rUp,
          rDown,
          rFrontBack,
        };
      };

      const sections: OrientedCrossSection[] = [
        // 0. Deep inner torso-yoke anchor (100% enclosed inside garmentTorsoMesh)
        {
          center: yokeRootCenter,
          upVec: armUpVec.clone(),
          frontVec: armFrontVec.clone(),
          rUp: flushTopArmR * 0.96,
          rDown: sleeveTopR * 0.9,
          rFrontBack: sleeveTopR * 0.92,
        },
        // 1. Mid-yoke shoulder bridge (overlapping seamlessly with upper torso yoke)
        {
          center: yokeBridgeCenter,
          upVec: armUpVec.clone(),
          frontVec: armFrontVec.clone(),
          rUp: flushTopArmR * 1.02,
          rDown: sleeveTopR * 0.96,
          rFrontBack: sleeveTopR * 0.96,
        },
        // 2. Natural shoulder-bone crown (flush transition at deltoid)
        {
          center: crownCenter,
          upVec: armUpVec.clone(),
          frontVec: armFrontVec.clone(),
          rUp: flushTopArmR * 1.01,
          rDown: sleeveTopR * 0.98,
          rFrontBack: sleeveTopR * 0.96,
        },
      ];

      const armStationCount = 9;
      for (let k = 0; k <= armStationCount; k++) {
        const t = k / armStationCount;
        const d = THREE.MathUtils.lerp(0.2, totalArmReachFromJoint, t);
        sections.push(makeArmSectionAtDist(d));
      }

      const loftGeom = buildOrientedSectionLoftGeometry(sections, 36, true);
      const loftMesh = new THREE.Mesh(loftGeom, clothMaterial);
      loftMesh.renderOrder = isXRayCloth ? 2 : 1;
      garmentGroup.add(loftMesh);

      // Smooth rounded top shoulder-to-sleeve cap in the exact same fabric material & shading
      // embedded at the shoulder yoke junction so there are ZERO open notches or gaps at any size!
      const shoulderCapGeom = new THREE.SphereGeometry(1, 28, 22);
      shoulderCapGeom.scale(
        flushTopArmR * 1.24,
        flushTopArmR * 0.88,
        sleeveTopR * 0.98
      );
      shoulderCapGeom.rotateZ(-side * (armAngle * 0.52));
      shoulderCapGeom.translate(
        side * (uHalfShoulder - 1.1),
        uShoulderY - 0.72,
        0.06
      );
      const shoulderCapMesh = new THREE.Mesh(shoulderCapGeom, clothMaterial);
      shoulderCapMesh.renderOrder = isXRayCloth ? 2 : 1;
      garmentGroup.add(shoulderCapMesh);

      return sections;
    };

    buildSideShoulderAndSleeve(-1);
    buildSideShoulderAndSleeve(1);

    // Collar & Category Details (T-Shirt Crew Rib vs. Shirt Collar & Placket)
    if (garment.category === 'tshirt') {
      const collarRingGeom = new THREE.TorusGeometry(gCollarRx, 0.68, 16, 44);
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
    // 3. CLEAN ANATOMICAL LANDMARKS (Shoulder-Bone Dots, Wrist Rings & Physical Tightness Cues ONLY)
    // =========================================================================
    const guidesGroup = new THREE.Group();
    const isPhysicallyTight = isTightRestrictive || chestEaseCm <= 1.5;

    if (showGuides) {
      // 1. Highlighted Anatomical Shoulder-Bone Marker Dots at ±(userShoulder / 2)
      const boneCoreMat = new THREE.MeshBasicMaterial({
        color: '#F5C542',
        depthTest: false,
      });
      const boneHaloMat = new THREE.MeshBasicMaterial({
        color: '#141413',
        depthTest: false,
      });

      const boneSurfaceY = uShoulderY - 0.85 + flushTopArmR * 0.92 + 0.35;

      const addShoulderBoneMarker = (side: -1 | 1) => {
        const pos = new THREE.Vector3(
          side * (uHalfShoulder - 0.25),
          boneSurfaceY,
          0.35
        );

        const haloGeom = new THREE.SphereGeometry(1.08, 18, 18);
        const haloMesh = new THREE.Mesh(haloGeom, boneHaloMat);
        haloMesh.position.copy(pos);
        haloMesh.renderOrder = 11;
        guidesGroup.add(haloMesh);

        const coreGeom = new THREE.SphereGeometry(0.76, 18, 18);
        const coreMesh = new THREE.Mesh(coreGeom, boneCoreMat);
        coreMesh.position.copy(pos);
        coreMesh.renderOrder = 12;
        guidesGroup.add(coreMesh);
      };

      addShoulderBoneMarker(-1);
      addShoulderBoneMarker(1);

      // 2. Subtle Wrist Landmark Rings at both wrists
      const landmarkMat = new THREE.MeshBasicMaterial({ color: '#7C4D34' });
      const wristDirLeft = new THREE.Vector3(-sinA, -cosA, 0.045).normalize();
      const wristDirRight = new THREE.Vector3(sinA, -cosA, 0.045).normalize();

      const leftWristRing = new THREE.TorusGeometry(
        armWristR + 0.15,
        0.2,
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
        0.2,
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

      // 2b. Horizontal Belt Line Guide Ring around the 3D Mannequin & Garment at the exact 2D Blueprint belt-line ratio
      // (neckBaseY - passport.torso_length_cm * S, matching beltY = neckY + passport.torso_length_cm * 2.52 in DrapeBlueprint.tsx)
      const beltGuideT =
        gHemY < waistLevelY
          ? Math.min(
              1,
              Math.max(
                0,
                (waistLevelY - beltLevelY) /
                  Math.max(0.1, waistLevelY - gHemY)
              )
            )
          : 0;
      const gRxAtBelt =
        gHemY <= beltLevelY
          ? THREE.MathUtils.lerp(gWaistRx, gHemRx, beltGuideT)
          : uBeltRx;
      const gRzAtBelt =
        gHemY <= beltLevelY
          ? THREE.MathUtils.lerp(gWaistRz, gHemRz, beltGuideT)
          : uBeltRz;
      const beltGuideRx = Math.max(uBeltRx, gRxAtBelt) + 0.34;
      const beltGuideRz = Math.max(uBeltRz, gRzAtBelt) + 0.34;
      const beltGuideZOffset =
        gHemY <= beltLevelY
          ? THREE.MathUtils.lerp(0.35, 0.15, beltGuideT)
          : 0.25;

      const beltGuideMat = new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.9,
      });

      // Dashed circumferential segments around beltLevelY so it reads as an architectural tailor's datum ring
      const dashCount = 24;
      for (let d = 0; d < dashCount; d++) {
        const th0 = (d / dashCount) * Math.PI * 2;
        const th1 = ((d + 0.62) / dashCount) * Math.PI * 2;
        const segPts: THREE.Vector3[] = [];
        for (let s = 0; s <= 4; s++) {
          const th = THREE.MathUtils.lerp(th0, th1, s / 4);
          const frontBulge =
            Math.cos(th) > 0
              ? Math.pow(Math.cos(th), 2) * 0.055 * beltGuideRz
              : 0;
          segPts.push(
            new THREE.Vector3(
              Math.sin(th) * beltGuideRx,
              beltLevelY,
              Math.cos(th) * beltGuideRz + beltGuideZOffset + frontBulge
            )
          );
        }
        const segCurve = new THREE.CatmullRomCurve3(segPts, false);
        const segMesh = new THREE.Mesh(
          new THREE.TubeGeometry(segCurve, 6, 0.17, 6, false),
          beltGuideMat
        );
        segMesh.renderOrder = 10;
        guidesGroup.add(segMesh);
      }

      // 3. Subtle Muted-Red Tightness Cues ONLY when the garment is physically tight (chestEase <= 1.5 cm, e.g. XS/S)
      // NEVER render a red warning rim on Regular, Relaxed, or Boxy Drape sizes (M/L/XL/XXL)!
      if (isPhysicallyTight) {
        const tensionMat = new THREE.MeshBasicMaterial({ color: '#B91C1C' });
        const tensionLevels = [
          { y: armpitLevelY - 0.5, rx: gChestRx + 0.2, rz: gChestRz + 0.24 },
          { y: chestLevelY + 0.5, rx: gChestRx + 0.22, rz: gChestRz + 0.28 },
          { y: ribcageLevelY + 1.2, rx: gRibRx + 0.2, rz: gRibRz + 0.24 },
        ];

        for (const lvl of tensionLevels) {
          const arcPts: THREE.Vector3[] = [];
          for (let s = -12; s <= 12; s++) {
            const angle = (s / 12) * (Math.PI * 0.36);
            arcPts.push(
              new THREE.Vector3(
                Math.sin(angle) * lvl.rx,
                lvl.y + Math.cos(angle * 2) * 0.3,
                Math.cos(angle) * lvl.rz + 0.78
              )
            );
          }
          const tensionCurve = new THREE.CatmullRomCurve3(arcPts, false);
          guidesGroup.add(
            new THREE.Mesh(
              new THREE.TubeGeometry(tensionCurve, 28, 0.2, 8, false),
              tensionMat
            )
          );
        }

        // Subtle muted-red ride-up hem rim ONLY when physically tight (chestEase <= 1.5 cm)
        const hemPts: THREE.Vector3[] = [];
        for (let j = 0; j <= 48; j++) {
          const th = (j / 48) * Math.PI * 2;
          hemPts.push(
            new THREE.Vector3(
              Math.sin(th) * (gHemRx + 0.12),
              gHemY,
              Math.cos(th) * (gHemRz + 0.12) + 0.15
            )
          );
        }
        const hemCurve = new THREE.CatmullRomCurve3(hemPts, true);
        guidesGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(hemCurve, 48, 0.22, 8, true),
            tensionMat
          )
        );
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
      className="w-full h-full bg-transparent px-2 py-2 select-none flex flex-col justify-between space-y-2.5 text-white"
      data-testid="drape-3d-viewer"
    >
      {/* Top 3D Header Bar with Locked 3 Garment Swatches + Dynamic Tightness / Drape Badge directly on Blue Mat */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/25">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono-tabular uppercase tracking-widest text-white font-bold whitespace-nowrap shrink-0">
            3D FIT MODEL · SIZE {verdict.size}
          </span>

          {/* Honest Plain-English Drape Tag */}
          <span
            className={`px-2 py-0.5 text-[10px] font-mono-tabular uppercase tracking-wider font-bold border rounded-md whitespace-nowrap shrink-0 ${
              isTightRestrictive
                ? 'border-[#FF8A8A] bg-[#FEF2F2] text-[#B91C1C]'
                : verdict.drape_tag === 'FITTED CLOSE' &&
                  verdict.overall_tone !== 'ideal'
                ? 'border-[#F5C542] bg-[#FEF3C7] text-[#B45309]'
                : 'border-white/40 bg-[#0D47A1]/85 text-white'
            }`}
            data-testid="drape-status-badge"
          >
            {verdict.drape_tag}
          </span>
        </div>

        {/* 3 Locked Compact Garment Color Swatches: Forest | Black | Espresso */}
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
                className={`px-2 py-0.5 text-[10px] rounded-md border inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[#F5C542] border-[#141413] text-[#141413] font-bold shadow-[1.5px_1.5px_0px_#141413]'
                    : 'bg-[#0D47A1]/80 border-white/30 text-white/90 font-medium hover:bg-white/20 hover:text-white'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/50 shrink-0"
                  style={{ backgroundColor: swatch.baseColorHex }}
                />
                <span>{swatch.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3D WebGL Canvas Stage Straight on the Blue Cutting-Mat */}
      <div className="relative w-full h-[320px] sm:h-[340px] bg-transparent overflow-hidden">
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label={`Interactive 3D mannequin and ${garment.category} fit shell for Size ${verdict.size}`}
        />

        {/* Single Compact 1-Line Legend Pill Pinned Cleanly at Top-Left */}
        <div className="pointer-events-none absolute top-2 left-2 bg-[#0D47A1]/85 backdrop-blur-[2px] border border-white/35 rounded-full px-2.5 py-0.5 text-[10px] leading-tight text-white whitespace-nowrap inline-flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#F5C542] inline-block shrink-0" />
            <span>Shoulder Bone</span>
          </span>
          <span className="text-white/50">·</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-[2px] bg-white inline-block shrink-0" />
            <span>Belt Line</span>
          </span>
        </div>

        {/* Clean Bottom-Right Drag Hint Pill Inside Canvas (Zero Clipping) */}
        <div className="pointer-events-none absolute bottom-2 right-2 bg-[#0D47A1]/85 backdrop-blur-[2px] border border-white/35 rounded-full px-2.5 py-0.5 text-[10px] leading-tight text-white/90 whitespace-nowrap">
          Drag 360° · Scroll to zoom
        </div>
      </div>

      {/* Compact Bottom Toolbar: Camera Presets + Layer Toggles Directly on the Blue Mat */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-white/25">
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
                className={`px-2 py-1 text-[10px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#F5C542] border-[#141413] text-[#141413] font-bold shadow-[1.5px_1.5px_0px_#141413]'
                    : 'bg-[#0D47A1]/80 border-white/30 text-white/90 hover:bg-white/20 hover:text-white'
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
            className={`px-2 py-1 text-[10px] font-semibold rounded-md border inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showMannequin
                ? 'bg-[#F5C542] border-[#141413] text-[#141413] font-bold shadow-[1.5px_1.5px_0px_#141413]'
                : 'bg-[#0D47A1]/80 border-white/30 text-white/90 hover:bg-white/20 hover:text-white'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Mannequin</span>
          </button>

          <button
            type="button"
            onClick={() => setIsXRayCloth((v) => !v)}
            aria-pressed={isXRayCloth}
            className={`px-2 py-1 text-[10px] font-semibold rounded-md border inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isXRayCloth
                ? 'bg-[#F5C542] border-[#141413] text-[#141413] font-bold shadow-[1.5px_1.5px_0px_#141413]'
                : 'bg-[#0D47A1]/80 border-white/30 text-white/90 hover:bg-white/20 hover:text-white'
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>X-Ray Cloth</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            aria-pressed={showGuides}
            className={`px-2 py-1 text-[10px] font-semibold rounded-md border inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showGuides
                ? 'bg-[#F5C542] border-[#141413] text-[#141413] font-bold shadow-[1.5px_1.5px_0px_#141413]'
                : 'bg-[#0D47A1]/80 border-white/30 text-white/90 hover:bg-white/20 hover:text-white'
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
