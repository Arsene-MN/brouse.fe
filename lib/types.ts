export type HotspotType = 'LINK' | 'INFO' | 'TAG';

export interface Hotspot {
  id: string;
  type: HotspotType;
  yaw: number;
  pitch: number;
  label?: string | null;
  tooltip?: string | null;
  description?: string | null;
  color?: string | null;
  targetSceneId?: string | null;
  sceneId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Scene {
  id: string;
  name: string;
  panoramaUrl: string;
  order: number;
  defaultYaw: number;
  defaultPitch: number;
  tourId: string;
  hotspots: Hotspot[];
  createdAt: string;
  updatedAt: string;
}

export interface Tour {
  id: string;
  name: string;
  published: boolean;
  startingSceneId?: string | null;
  scenes: Scene[];
  createdAt: string;
  updatedAt: string;
}

export type ToolMode = 'select' | 'add-link' | 'add-info' | 'add-tag';
