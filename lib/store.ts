import { create } from 'zustand';
import type { Tour, Scene, Hotspot, ToolMode } from './types';

interface EditorState {
  tour: Tour | null;
  activeScene: Scene | null;
  selectedHotspot: Hotspot | null;
  toolMode: ToolMode;
  saveStatus: 'idle' | 'saving' | 'saved';

  setTour: (tour: Tour) => void;
  setActiveScene: (scene: Scene | null) => void;
  setSelectedHotspot: (hotspot: Hotspot | null) => void;
  setToolMode: (mode: ToolMode) => void;
  setSaveStatus: (status: 'idle' | 'saving' | 'saved') => void;

  // Optimistic updates
  updateSceneInTour: (scene: Scene) => void;
  addSceneToTour: (scene: Scene) => void;
  removeSceneFromTour: (sceneId: string) => void;
  addHotspotToScene: (sceneId: string, hotspot: Hotspot) => void;
  updateHotspotInScene: (sceneId: string, hotspot: Hotspot) => void;
  removeHotspotFromScene: (sceneId: string, hotspotId: string) => void;
  reorderScenes: (scenes: Scene[]) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  tour: null,
  activeScene: null,
  selectedHotspot: null,
  toolMode: 'select',
  saveStatus: 'idle',

  setTour: tour => set({ tour }),
  setActiveScene: scene => set({ activeScene: scene, selectedHotspot: null }),
  setSelectedHotspot: hotspot => set({ selectedHotspot: hotspot }),
  setToolMode: mode => set({ toolMode: mode }),
  setSaveStatus: status => set({ saveStatus: status }),

  updateSceneInTour: scene => {
    const { tour, activeScene } = get();
    if (!tour) return;
    const scenes = tour.scenes.map(s => (s.id === scene.id ? scene : s));
    set({
      tour: { ...tour, scenes },
      activeScene: activeScene?.id === scene.id ? scene : activeScene,
    });
  },

  addSceneToTour: scene => {
    const { tour } = get();
    if (!tour) return;
    set({
      tour: { ...tour, scenes: [...tour.scenes, scene] },
      activeScene: scene,
    });
  },

  removeSceneFromTour: sceneId => {
    const { tour, activeScene } = get();
    if (!tour) return;
    const scenes = tour.scenes.filter(s => s.id !== sceneId);
    set({
      tour: { ...tour, scenes },
      activeScene: activeScene?.id === sceneId ? (scenes[0] ?? null) : activeScene,
      selectedHotspot: null,
    });
  },

  addHotspotToScene: (sceneId, hotspot) => {
    const { tour, activeScene } = get();
    if (!tour) return;
    const scenes = tour.scenes.map(s =>
      s.id === sceneId ? { ...s, hotspots: [...s.hotspots, hotspot] } : s,
    );
    set({
      tour: { ...tour, scenes },
      activeScene:
        activeScene?.id === sceneId
          ? { ...activeScene, hotspots: [...activeScene.hotspots, hotspot] }
          : activeScene,
      selectedHotspot: hotspot,
    });
  },

  updateHotspotInScene: (sceneId, hotspot) => {
    const { tour, activeScene, selectedHotspot } = get();
    if (!tour) return;
    const scenes = tour.scenes.map(s =>
      s.id === sceneId
        ? { ...s, hotspots: s.hotspots.map(h => (h.id === hotspot.id ? hotspot : h)) }
        : s,
    );
    set({
      tour: { ...tour, scenes },
      activeScene:
        activeScene?.id === sceneId
          ? {
              ...activeScene,
              hotspots: activeScene.hotspots.map(h =>
                h.id === hotspot.id ? hotspot : h,
              ),
            }
          : activeScene,
      selectedHotspot: selectedHotspot?.id === hotspot.id ? hotspot : selectedHotspot,
    });
  },

  removeHotspotFromScene: (sceneId, hotspotId) => {
    const { tour, activeScene } = get();
    if (!tour) return;
    const scenes = tour.scenes.map(s =>
      s.id === sceneId
        ? { ...s, hotspots: s.hotspots.filter(h => h.id !== hotspotId) }
        : s,
    );
    set({
      tour: { ...tour, scenes },
      activeScene:
        activeScene?.id === sceneId
          ? { ...activeScene, hotspots: activeScene.hotspots.filter(h => h.id !== hotspotId) }
          : activeScene,
      selectedHotspot: null,
    });
  },

  reorderScenes: scenes => {
    const { tour, activeScene } = get();
    if (!tour) return;
    set({ tour: { ...tour, scenes } });
  },
}));
