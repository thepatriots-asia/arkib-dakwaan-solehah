import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {useEffect, useMemo, useState, type CSSProperties, type ReactNode} from 'react';
import {cancelRender, continueRender, delayRender, Img} from 'remotion';
import * as THREE from 'three';
import {asset} from '../components/base';
import {fontsReady} from '../fonts';

const [W, H] = [1080, 1920];
export type V3 = [number, number, number];
/** `shift` menaikkan (+) gambar pada skrin dalam px, supaya sari kata tidak menutup objek. */
export type Cam = {pos: V3; look: V3; up?: V3; fov?: number; shift?: number};

const aim = (c: THREE.PerspectiveCamera, {pos, look, up = [0, 1, 0], fov = 30, shift = 160}: Cam) => {
  const dist = Math.hypot(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]);
  c.fov = fov;
  c.aspect = W / H;
  c.near = dist * 0.05;
  c.far = dist * 12;
  c.up.set(...up);
  c.position.set(...pos);
  c.lookAt(...look);
  c.setViewOffset(W, H, 0, shift, W, H);
  c.updateMatrixWorld();
};

/** Titik 3D → piksel skrin, untuk label HTML yang melekat pada objek. */
export const projector = (cam: Cam) => {
  const c = new THREE.PerspectiveCamera();
  aim(c, cam);
  return (p: V3): [number, number] => {
    const v = new THREE.Vector3(...p).project(c);
    return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
  };
};

const Rig: React.FC<{cam: Cam}> = ({cam}) => {
  aim(useThree((s) => s.camera) as THREE.PerspectiveCamera, cam);
  return null;
};

/** Kanvas 3D lut sinar di atas kertas. `light` relatif kepada `cam.look`; `area` = jejari kawasan bayang. */
export const Stage: React.FC<{cam: Cam; light?: V3; area?: number; ambient?: number; ground?: boolean; children: ReactNode; style?: CSSProperties}> = ({cam, light = [-5, 9, 6], area = 8, ambient = 1.65, ground = true, children, style}) => {
  const target = useMemo(() => new THREE.Object3D(), []);
  const at = cam.look;
  return (
    <div style={{position: 'absolute', inset: 0, ...style}}>
      <ThreeCanvas width={W} height={H} flat shadows="percentage" gl={{alpha: true, antialias: true}}>
        <Rig cam={cam} />
        <hemisphereLight args={['#ffffff', '#d9c7a8', ambient]} />
        <primitive object={target} position={at} />
        <directionalLight castShadow target={target} position={[at[0] + light[0], at[1] + light[1], at[2] + light[2]]} intensity={1.75} shadow-mapSize={[2048, 2048]} shadow-radius={5} shadow-normalBias={area * 0.004}>
          <orthographicCamera attach="shadow-camera" args={[-area, area, area, -area, 0.1, area * 6]} />
        </directionalLight>
        {ground ? (
          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[200, 200]} />
            <shadowMaterial opacity={0.26} color="#1C1512" />
          </mesh>
        ) : null}
        {children}
      </ThreeCanvas>
      <Img src={asset('tekstur/kertas.jpg')} style={{position: 'absolute', width: '100%', height: '100%', mixBlendMode: 'multiply', opacity: 0.45}} />
    </div>
  );
};

/** Bahan matte seperti kad kertas. */
export const Matte: React.FC<{color: string; map?: THREE.Texture; opacity?: number}> = ({color, map, opacity = 1}) => <meshLambertMaterial color={color} map={map ?? null} transparent={opacity < 1} opacity={opacity} />;

export const Box: React.FC<{size: V3; at?: V3; rot?: V3; color: string}> = ({size, at, rot, color}) => (
  <mesh castShadow receiveShadow position={at} rotation={rot}>
    <boxGeometry args={size} />
    <Matte color={color} />
  </mesh>
);

const slabCache = new Map<string, THREE.ExtrudeGeometry>();
/** Kepingan bersudut bulat, menghadap +z, berpusat di asalan. */
export const slab = (w: number, h: number, d: number, r: number) => {
  const key = [w, h, d, r].join();
  if (!slabCache.has(key)) {
    const s = new THREE.Shape();
    const [x, y] = [w / 2, h / 2];
    s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
    s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
    s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
    slabCache.set(key, new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: false, curveSegments: 8}).translate(0, 0, -d / 2));
  }
  return slabCache.get(key)!;
};
export const Slab: React.FC<{size: V3; r: number; at?: V3; rot?: V3; color: string}> = ({size, r, at, rot, color}) => (
  <mesh castShadow receiveShadow position={at} rotation={rot} geometry={slab(...size, r)}>
    <Matte color={color} />
  </mesh>
);

/** Tekstur kanvas yang dilukis selepas fon tersedia. `key` menentukan bila perlu dilukis semula. */
export const useCanvasTexture = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, prep?: () => Promise<unknown>) => {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null);
  const [handle] = useState(() => delayRender(`Tekstur ${key}`));
  useEffect(() => {
    let live = true;
    let made: THREE.CanvasTexture | undefined;
    fontsReady
      .then(prep)
      .then(() => {
        if (!live) return;
        const el = document.createElement('canvas');
        el.width = w;
        el.height = h;
        draw(el.getContext('2d')!);
        made = new THREE.CanvasTexture(el);
        made.colorSpace = THREE.SRGBColorSpace;
        made.anisotropy = 8;
        setTex(made);
        requestAnimationFrame(() => continueRender(handle));
      })
      .catch(cancelRender);
    return () => {
      live = false;
      made?.dispose();
      continueRender(handle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return tex;
};
