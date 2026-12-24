'use client';
import * as THREE from 'three';
import { FURN } from '@/lib/plan';
import { LOW } from './scene';
let cache: Promise<Record<string, string>> | null = null;
/** Náhledy low-poly modelů pro knihovnu editoru. Vykreslí se jednou a dál se používají jako obrázky. */
export const renderThumbs = () => cache ||= (async () => { const out: Record<string, string> = {}; let r: THREE.WebGLRenderer; try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return out; } r.setSize(132, 108); const s = new THREE.Scene(); s.add(new THREE.HemisphereLight('#ffffff', '#a9adb8', 2.2)); const d = new THREE.DirectionalLight('#ffffff', 2); d.position.set(3, 6, 5); s.add(d); const c = new THREE.PerspectiveCamera(28, 132 / 108, 0.1, 60); const m = LOW.mat(); const shot = (k: string, g: THREE.BufferGeometry, dir: [number, number, number]) => { const x = new THREE.Mesh(g, m); s.add(x); g.computeBoundingSphere(); const b = g.boundingSphere!; c.position.copy(b.center).addScaledVector(new THREE.Vector3(...dir).normalize(), b.radius / Math.sin(14 * Math.PI / 180) * 0.92); c.lookAt(b.center); r.render(s, c); out[k] = r.domElement.toDataURL('image/png'); s.remove(x); g.dispose(); };
  for (const f of FURN) shot(f.k, LOW.furniture(f.k, f.w, f.d, f.h, 3), [0.8, 0.65, 1]); for (const [k, q] of Object.entries(LOW.EQ)) shot('eq_' + k, q.build(), q.mount === 'ceil' ? [0.7, -0.55, 1] : [0.55, 0.25, 1]); m.dispose(); r.dispose(); r.forceContextLoss(); return out; })();
