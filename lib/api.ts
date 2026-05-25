import axios from 'axios';
import type { Tour, Scene, Hotspot, HotspotType } from './types';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000';

const api = axios.create({ baseURL: API_URL });

// Tours
export const getTours = () => api.get<Tour[]>('/tours').then(r => r.data);
export const getTour = (id: string) => api.get<Tour>(`/tours/${id}`).then(r => r.data);
export const createTour = (name: string) =>
  api.post<Tour>('/tours', { name }).then(r => r.data);
export const updateTour = (id: string, data: Partial<Tour>) =>
  api.patch<Tour>(`/tours/${id}`, data).then(r => r.data);
export const deleteTour = (id: string) => api.delete(`/tours/${id}`);

// Scenes
export const createScene = (
  tourId: string,
  data: { name: string; panoramaUrl: string; order?: number },
) => api.post<Scene>(`/tours/${tourId}/scenes`, data).then(r => r.data);
export const updateScene = (id: string, data: Partial<Scene>) =>
  api.patch<Scene>(`/scenes/${id}`, data).then(r => r.data);
export const deleteScene = (id: string) => api.delete(`/scenes/${id}`);
export const reorderScenes = (items: { id: string; order: number }[]) =>
  api.post('/scenes/reorder', { items });

// Hotspots
export const createHotspot = (
  sceneId: string,
  data: {
    type: HotspotType;
    yaw: number;
    pitch: number;
    label?: string;
    targetSceneId?: string;
  },
) => api.post<Hotspot>(`/scenes/${sceneId}/hotspots`, data).then(r => r.data);
export const updateHotspot = (id: string, data: Partial<Hotspot>) =>
  api.patch<Hotspot>(`/hotspots/${id}`, data).then(r => r.data);
export const deleteHotspot = (id: string) => api.delete(`/hotspots/${id}`);

// Upload
export const uploadFile = (
  file: File,
  onProgress?: (pct: number) => void,
): Promise<{ url: string }> => {
  const form = new FormData();
  form.append('file', file);
  return api
    .post<{ url: string }>('/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: e => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded * 100) / e.total));
      },
    })
    .then(r => r.data);
};
