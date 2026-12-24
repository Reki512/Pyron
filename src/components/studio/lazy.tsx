'use client';
import dynamic from 'next/dynamic';
export const LazyViewer = dynamic(() => import('./viewer3d').then((m) => m.Viewer3D), { ssr: false, loading: () => <div className="skeleton" style={{ height: 520, borderRadius: 20 }} aria-label="Načítám 3D" /> });
