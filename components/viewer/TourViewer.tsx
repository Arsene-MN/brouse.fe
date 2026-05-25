'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Tour, Scene } from '@/lib/types';
import { API_URL } from '@/lib/api';

interface Props {
  tour: Tour;
}

export function TourViewer({ tour }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const psvRef = useRef<unknown>(null);
  const [currentSceneName, setCurrentSceneName] = useState<string | null>(null);
  const [showSceneName, setShowSceneName] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const showTimeout = useRef<ReturnType<typeof setTimeout>>();

  const startScene =
    tour.scenes.find(s => s.id === tour.startingSceneId) ?? tour.scenes[0];

  const triggerShowName = (name: string) => {
    setCurrentSceneName(name);
    setShowSceneName(true);
    if (showTimeout.current) clearTimeout(showTimeout.current);
    showTimeout.current = setTimeout(() => setShowSceneName(false), 3000);
  };

  const triggerWoosh = () => {
    const el = overlayRef.current;
    if (!el) return;
    el.classList.remove('vt-woosh-active');
    void el.offsetWidth; // force reflow so removing+re-adding restarts the animation
    el.classList.add('vt-woosh-active');
  };

  useEffect(() => {
    if (!containerRef.current || !startScene || tour.scenes.length === 0) return;

    let destroyed = false;

    const init = async () => {
      const { Viewer } = await import('@photo-sphere-viewer/core');
      const { VirtualTourPlugin } = await import('@photo-sphere-viewer/virtual-tour-plugin');
      const { MarkersPlugin } = await import('@photo-sphere-viewer/markers-plugin');
      const { CompassPlugin } = await import('@photo-sphere-viewer/compass-plugin');

      if (destroyed || !containerRef.current) return;

      const nodes = tour.scenes.map((scene: Scene) => {
        const links = scene.hotspots
          .filter(h => h.type === 'LINK' && h.targetSceneId)
          .map(h => {
            // The CSS2DRenderer positions the arrow by writing element.style.transform.
            // CSS @keyframe animations override inline styles on the same element, so the
            // bobbing animation MUST live on a child element — not on `el` itself.
            const el = document.createElement('div');
            el.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;';

            el.addEventListener('click', triggerWoosh, { capture: true });

            const icon = document.createElement('div');
            icon.className = 'vt-link-icon';
            icon.innerHTML = `
              <svg width="52" height="52" viewBox="0 0 52 52" style="filter:drop-shadow(0 3px 10px rgba(0,0,0,0.6))">
                <circle cx="26" cy="26" r="23" fill="rgba(255,255,255,0.13)" stroke="rgba(255,255,255,0.55)" stroke-width="1.5"/>
                <path d="M26 35 L26 17 M18 25 L26 17 L34 25" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
              </svg>
            `;
            el.appendChild(icon);

            if (h.label) {
              const label = document.createElement('div');
              label.className = 'vt-link-label';
              label.textContent = h.label;
              el.appendChild(label);
            }

            return {
              nodeId: h.targetSceneId!,
              position: { yaw: (h.yaw * Math.PI) / 180, pitch: (h.pitch * Math.PI) / 180 },
              arrowStyle: { element: el },
            };
          });

        const markers = scene.hotspots
          .filter(h => h.type !== 'LINK')
          .map(h => {
            let html = '';
            if (h.type === 'INFO') {
              html = `
                <div class="vt-info-marker">
                  <div class="vt-info-icon">i</div>
                  ${h.label ? `<span class="vt-marker-label">${h.label}</span>` : ''}
                </div>
              `;
            } else {
              const color = h.color ?? '#f59e0b';
              html = `
                <div class="vt-tag-marker">
                  <div class="vt-tag-dot" style="background:${color}"></div>
                  ${h.label ? `<span class="vt-tag-pill" style="background:${color}">${h.label}</span>` : ''}
                </div>
              `;
            }
            return {
              id: h.id,
              position: { yaw: (h.yaw * Math.PI) / 180, pitch: (h.pitch * Math.PI) / 180 },
              html,
              tooltip: h.tooltip ?? undefined,
              anchor: 'center center',
            };
          });

        return {
          id: scene.id,
          panorama: `${API_URL}${scene.panoramaUrl}`,
          name: scene.name,
          links,
          markers,
        };
      });

      const viewer = new Viewer({
        container: containerRef.current!,
        defaultYaw: (startScene.defaultYaw * Math.PI) / 180,
        defaultPitch: (startScene.defaultPitch * Math.PI) / 180,
        navbar: false,
        plugins: [
          [VirtualTourPlugin, {
            positionMode: 'manual',
            renderMode: '2d',
            nodes,
            startNodeId: startScene.id,
            // Preload adjacent nodes so the next transition fires instantly (no loader).
            preload: true,
            transitionOptions: {
              showLoader: false,
              effect: 'fade',
              speed: '8rpm',
              rotation: true,
            },
          }],
          [MarkersPlugin, {}],
          [CompassPlugin, { size: '80px', position: 'top right' }],
        ],
        touchmoveTwoFingers: false,
        mousewheel: true,
        mousemove: true,
      });

      if (destroyed) {
        viewer.destroy();
        return;
      }

      psvRef.current = viewer;
      triggerShowName(startScene.name);

      // Preload every panorama in the tour up front so the very first transition
      // is also instant, not just subsequent ones handled by VirtualTourPlugin.
      viewer.addEventListener('ready', () => {
        if (destroyed) return;
        const loader = (viewer as unknown as { textureLoader?: { preloadPanorama: (p: string) => Promise<unknown> } }).textureLoader;
        if (loader?.preloadPanorama) {
          nodes.forEach(n => loader.preloadPanorama(n.panorama).catch(() => {}));
        }
      }, { once: true } as EventListenerOptions);

      const vtPlugin = viewer.getPlugin(VirtualTourPlugin) as {
        addEventListener: (ev: string, cb: (e: unknown) => void) => void;
      };

      vtPlugin?.addEventListener('node-changed', (e: unknown) => {
        const ev = e as { node: { name?: string } };
        if (ev.node?.name) triggerShowName(ev.node.name);
      });
    };

    init().catch(err => {
      console.error('TourViewer init error:', err);
      if (!destroyed) setInitError(err?.message ?? 'Viewer failed to initialize');
    });

    return () => {
      destroyed = true;
      if (showTimeout.current) clearTimeout(showTimeout.current);
      if (psvRef.current) {
        (psvRef.current as { destroy: () => void }).destroy();
        psvRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (initError) {
    return (
      <div className="h-screen w-screen bg-zinc-950 flex items-center justify-center">
        <p className="text-red-400 text-sm">Failed to load viewer: {initError}</p>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-zinc-950 relative overflow-hidden">
      <div ref={containerRef} className="absolute inset-0" />

      {/* Woosh overlay — backdrop-filter blurs the PSV canvas; animates on arrow click */}
      <div ref={overlayRef} className="vt-woosh-overlay" />

      <AnimatePresence>
        {showSceneName && currentSceneName && (
          <motion.div
            key={currentSceneName}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute bottom-12 left-1/2 -translate-x-1/2 bg-zinc-900/80 backdrop-blur-md border border-zinc-700/50 text-white text-sm font-medium px-5 py-2 rounded-full shadow-xl pointer-events-none"
          >
            {currentSceneName}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="absolute bottom-4 left-4 text-zinc-600 text-xs font-semibold tracking-wider select-none pointer-events-none">
        BROUSE
      </div>

      <style>{`
        /* Woosh overlay: backdrop-filter blurs the PSV canvas beneath.
           expo-out easing = blur slams in fast, melts away slowly into the PSV fade. */
        .vt-woosh-overlay {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 10;
          opacity: 0;
        }
        .vt-woosh-active {
          animation: vt-woosh 1.1s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes vt-woosh {
          0%   { opacity: 0; backdrop-filter: blur(0px);  }
          18%  { opacity: 1; backdrop-filter: blur(24px); }
          100% { opacity: 0; backdrop-filter: blur(0px);  }
        }

        /* Arrow icon — child of the CSS2D-positioned wrapper, so transform animation
           doesn't conflict with CSS2DRenderer's positioning transform on the parent. */
        .vt-link-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          animation: vt-bob 2.2s ease-in-out infinite;
        }
        @keyframes vt-bob {
          0%, 100% { transform: translateY(0px); }
          50%       { transform: translateY(-8px); }
        }
        .vt-link-label {
          background: rgba(0,0,0,0.72);
          color: white;
          font-size: 11px;
          font-family: system-ui, sans-serif;
          padding: 2px 8px;
          border-radius: 6px;
          white-space: nowrap;
          backdrop-filter: blur(4px);
          margin-top: 2px;
        }
        .vt-info-marker {
          display: flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
        }
        .vt-info-icon {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: #3b82f6;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: bold;
          font-size: 16px;
          font-family: serif;
          box-shadow: 0 2px 8px rgba(59,130,246,0.5);
          flex-shrink: 0;
        }
        .vt-marker-label {
          background: rgba(0,0,0,0.72);
          color: white;
          font-size: 12px;
          font-family: system-ui, sans-serif;
          padding: 2px 8px;
          border-radius: 6px;
          white-space: nowrap;
        }
        .vt-tag-marker {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .vt-tag-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          flex-shrink: 0;
          box-shadow: 0 0 0 2px rgba(0,0,0,0.4);
        }
        .vt-tag-pill {
          color: #000;
          font-size: 11px;
          font-weight: 600;
          font-family: system-ui, sans-serif;
          padding: 2px 8px;
          border-radius: 9999px;
          white-space: nowrap;
        }
      `}</style>
    </div>
  );
}
