'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useEditorStore } from '@/lib/store';
import { createHotspot, updateHotspot, updateScene } from '@/lib/api';
import { toast } from 'sonner';
import { ToolMode, Hotspot } from '@/lib/types';
import { cn } from '@/lib/utils';
import { API_URL } from '@/lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import { useMutation } from '@tanstack/react-query';

// PSV types
type PSVInstance = {
  destroy: () => void;
  rotate: (pos: { yaw: number; pitch: number }) => void;
  getPosition: () => { yaw: number; pitch: number };
  addEventListener: (ev: string, cb: (e: unknown) => void) => void;
  removeEventListener: (ev: string, cb: (e: unknown) => void) => void;
  setPanorama: (url: string, opts?: object) => Promise<void>;
  getPlugin: (name: string) => unknown;
};

const TOOL_HINTS: Record<ToolMode, string> = {
  'select': '',
  'add-link': 'Click anywhere to place a navigation link',
  'add-info': 'Click anywhere to place an info marker',
  'add-tag': 'Click anywhere to place a tag label',
};

const TAG_COLORS: Record<string, string> = {
  '#f59e0b': 'amber',
  '#10b981': 'emerald',
  '#3b82f6': 'blue',
  '#ec4899': 'pink',
  '#8b5cf6': 'purple',
  '#ef4444': 'red',
  '#ffffff': 'white',
};

export function PanoramaViewer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const psvRef = useRef<PSVInstance | null>(null);
  const markersPluginRef = useRef<unknown>(null);
  const currentSceneIdRef = useRef<string | null>(null);

  const activeScene = useEditorStore(s => s.activeScene);
  const selectedHotspot = useEditorStore(s => s.selectedHotspot);
  const toolMode = useEditorStore(s => s.toolMode);
  const tour = useEditorStore(s => s.tour);
  const setToolMode = useEditorStore(s => s.setToolMode);
  const setSelectedHotspot = useEditorStore(s => s.setSelectedHotspot);
  const addHotspotToScene = useEditorStore(s => s.addHotspotToScene);
  const updateHotspotInScene = useEditorStore(s => s.updateHotspotInScene);
  const updateSceneInTour = useEditorStore(s => s.updateSceneInTour);
  const setSaveStatus = useEditorStore(s => s.setSaveStatus);

  const addHotspotMutation = useMutation({
    mutationFn: ({
      sceneId,
      data,
    }: {
      sceneId: string;
      data: Parameters<typeof createHotspot>[1];
    }) => createHotspot(sceneId, data),
    onSuccess: (hotspot, { sceneId }) => {
      addHotspotToScene(sceneId, hotspot);
      toast.success('Hotspot added');
    },
    onError: () => toast.error('Failed to add hotspot'),
  });

  const moveHotspotMutation = useMutation({
    mutationFn: ({ id, yaw, pitch }: { id: string; yaw: number; pitch: number }) =>
      updateHotspot(id, { yaw, pitch }),
    onSuccess: updated => {
      if (activeScene) updateHotspotInScene(activeScene.id, updated);
    },
  });

  const saveDefaultViewMutation = useMutation({
    mutationFn: ({ id, yaw, pitch }: { id: string; yaw: number; pitch: number }) =>
      updateScene(id, { defaultYaw: yaw, defaultPitch: pitch }),
    onMutate: () => setSaveStatus('saving'),
    onSuccess: updated => {
      updateSceneInTour(updated);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
      toast.success('Starting view saved');
    },
  });

  const buildMarkers = useCallback(
    (hotspots: Hotspot[], selected: Hotspot | null) => {
      return hotspots.map(h => {
        const isSelected = selected?.id === h.id;
        const ring = isSelected
          ? 'box-shadow: 0 0 0 3px rgba(255,255,255,0.8), 0 0 0 5px rgba(255,255,255,0.3);'
          : '';

        let html = '';
        if (h.type === 'LINK') {
          html = `
            <div class="psv-marker-link" style="${ring} border-radius:50%;">
              <svg width="40" height="40" viewBox="0 0 40 40">
                <circle cx="20" cy="20" r="18" fill="rgba(255,255,255,0.15)" stroke="rgba(255,255,255,0.6)" stroke-width="1.5"/>
                <path d="M20 28 L20 12 M13 19 L20 12 L27 19" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
              </svg>
            </div>
          `;
        } else if (h.type === 'INFO') {
          html = `
            <div style="display:flex;flex-direction:column;align-items:center;gap:4px;${ring ? `border-radius:50%;${ring}` : ''}">
              <div style="width:32px;height:32px;border-radius:50%;background:#3b82f6;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(59,130,246,0.5);">
                <span style="color:white;font-weight:bold;font-size:16px;font-family:serif;">i</span>
              </div>
              ${h.label ? `<span style="background:rgba(0,0,0,0.7);color:white;font-size:11px;padding:2px 6px;border-radius:4px;white-space:nowrap;max-width:100px;overflow:hidden;text-overflow:ellipsis;">${h.label}</span>` : ''}
            </div>
          `;
        } else {
          const color = h.color ?? '#f59e0b';
          html = `
            <div style="display:flex;align-items:center;gap:6px;">
              <div style="width:10px;height:10px;border-radius:50%;background:${color};box-shadow:0 0 0 2px rgba(0,0,0,0.3);flex-shrink:0;"></div>
              ${h.label ? `<span style="background:${color};color:#000;font-size:11px;font-weight:600;padding:2px 8px;border-radius:9999px;white-space:nowrap;">${h.label}</span>` : ''}
            </div>
          `;
        }

        return {
          id: h.id,
          position: { yaw: (h.yaw * Math.PI) / 180, pitch: (h.pitch * Math.PI) / 180 },
          html,
          anchor: 'center center',
          tooltip: h.tooltip ?? undefined,
          data: { hotspot: h },
          className: isSelected ? 'psv-marker--selected' : '',
          style: { cursor: 'pointer' },
        };
      });
    },
    [],
  );

  // Initialize PSV
  useEffect(() => {
    let destroyed = false;

    const init = async () => {
      if (!containerRef.current || !activeScene) return;

      // Lazy-import PSV (client-only)
      const { Viewer } = await import('@photo-sphere-viewer/core');
      const { MarkersPlugin } = await import('@photo-sphere-viewer/markers-plugin');

      if (destroyed) return;

      // Destroy existing
      if (psvRef.current) {
        psvRef.current.destroy();
        psvRef.current = null;
      }

      const viewer = new Viewer({
        container: containerRef.current!,
        panorama: `${API_URL}${activeScene.panoramaUrl}`,
        defaultYaw: (activeScene.defaultYaw * Math.PI) / 180,
        defaultPitch: (activeScene.defaultPitch * Math.PI) / 180,
        navbar: false,
        plugins: [[MarkersPlugin, {}]],
        touchmoveTwoFingers: false,
        mousewheel: true,
        mousemove: true,
      }) as unknown as PSVInstance;

      psvRef.current = viewer;
      currentSceneIdRef.current = activeScene.id;

      const markersPlugin = viewer.getPlugin('markers') as {
        setMarkers: (markers: unknown[]) => void;
        updateMarker: (marker: unknown) => void;
        removeMarker: (id: string) => void;
        addEventListener: (ev: string, cb: (e: unknown) => void) => void;
      };
      markersPluginRef.current = markersPlugin;

      // Render initial markers
      const store = useEditorStore.getState();
      const markers = buildMarkers(activeScene.hotspots, store.selectedHotspot);
      markersPlugin.setMarkers(markers);

      // Marker click -> select hotspot
      markersPlugin.addEventListener('select-marker', (e: unknown) => {
        const ev = e as { marker: { data: { hotspot: Hotspot } } };
        const h = ev.marker.data?.hotspot;
        if (h) {
          useEditorStore.getState().setSelectedHotspot(h);
          useEditorStore.getState().setToolMode('select');
        }
      });

      // Click on sphere -> place hotspot
      viewer.addEventListener('click', (e: unknown) => {
        const ev = e as { data: { rightclick: boolean; yaw: number; pitch: number } };
        if (ev.data.rightclick) return;
        const state = useEditorStore.getState();
        if (state.toolMode === 'select') return;
        const scene = state.activeScene;
        if (!scene) return;

        const yawDeg = (ev.data.yaw * 180) / Math.PI;
        const pitchDeg = (ev.data.pitch * 180) / Math.PI;
        const typeMap: Record<string, 'LINK' | 'INFO' | 'TAG'> = {
          'add-link': 'LINK',
          'add-info': 'INFO',
          'add-tag': 'TAG',
        };
        const type = typeMap[state.toolMode];
        if (!type) return;

        addHotspotMutation.mutate({
          sceneId: scene.id,
          data: { type, yaw: yawDeg, pitch: pitchDeg },
        });
        state.setToolMode('select');
      });
    };

    init();
    return () => {
      destroyed = true;
      if (psvRef.current) {
        psvRef.current.destroy();
        psvRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeScene?.id]);

  // Update markers when hotspots or selection changes
  useEffect(() => {
    if (!markersPluginRef.current || !activeScene) return;
    const mp = markersPluginRef.current as {
      setMarkers: (markers: unknown[]) => void;
    };
    mp.setMarkers(buildMarkers(activeScene.hotspots, selectedHotspot));
  }, [activeScene?.hotspots, selectedHotspot, buildMarkers]);

  const handleSetStartingView = () => {
    if (!psvRef.current || !activeScene) return;
    const pos = psvRef.current.getPosition();
    const yaw = (pos.yaw * 180) / Math.PI;
    const pitch = (pos.pitch * 180) / Math.PI;
    saveDefaultViewMutation.mutate({ id: activeScene.id, yaw, pitch });
  };

  if (!activeScene) {
    return (
      <div className="flex-1 bg-zinc-950 flex items-center justify-center">
        <div className="text-center">
          <p className="text-zinc-500 text-sm">No room selected</p>
          <p className="text-zinc-600 text-xs mt-1">Add a room to get started</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 relative overflow-hidden bg-zinc-950">
      {/* PSV container */}
      <div ref={containerRef} className="absolute inset-0" />

      {/* Tool hint */}
      <AnimatePresence>
        {toolMode !== 'select' && (
          <motion.div
            key={toolMode}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-zinc-900/90 backdrop-blur-sm border border-zinc-700 text-zinc-200 text-sm px-4 py-2 rounded-full shadow-lg pointer-events-none"
          >
            {TOOL_HINTS[toolMode]}
          </motion.div>
        )}
      </AnimatePresence>

      {/* "Set as starting view" button */}
      <div className="absolute bottom-4 right-4">
        <button
          className="bg-zinc-900/80 backdrop-blur-sm border border-zinc-700 text-zinc-300 hover:text-white text-xs px-3 py-1.5 rounded-lg transition-colors"
          onClick={handleSetStartingView}
        >
          Set as starting view
        </button>
      </div>
    </div>
  );
}
