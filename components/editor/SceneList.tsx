'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence, Reorder } from 'framer-motion';
import { useMutation } from '@tanstack/react-query';
import { useEditorStore } from '@/lib/store';
import { updateScene, deleteScene, reorderScenes } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { UploadDialog } from './UploadDialog';
import { Plus, GripVertical, Pencil, Trash2, Check, X } from 'lucide-react';
import { Scene } from '@/lib/types';
import { cn } from '@/lib/utils';

export function SceneList() {
  const tour = useEditorStore(s => s.tour);
  const activeScene = useEditorStore(s => s.activeScene);
  const setActiveScene = useEditorStore(s => s.setActiveScene);
  const addSceneToTour = useEditorStore(s => s.addSceneToTour);
  const updateSceneInTour = useEditorStore(s => s.updateSceneInTour);
  const removeSceneFromTour = useEditorStore(s => s.removeSceneFromTour);
  const reorderScenesInTour = useEditorStore(s => s.reorderScenes);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [scenes, setScenes] = useState<Scene[]>(tour?.scenes ?? []);

  // Keep local scenes list in sync with store
  useEffect(() => {
    if (tour) setScenes(tour.scenes);
  }, [tour?.scenes]);

  const renameMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      updateScene(id, { name }),
    onSuccess: updated => updateSceneInTour(updated),
    onError: () => toast.error('Failed to rename room'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteScene(id),
    onSuccess: (_, id) => {
      removeSceneFromTour(id);
      toast.success('Room deleted');
    },
    onError: () => toast.error('Failed to delete room'),
  });

  const reorderMutation = useMutation({
    mutationFn: (items: { id: string; order: number }[]) => reorderScenes(items),
    onError: () => toast.error('Failed to reorder rooms'),
  });

  const handleReorder = (newOrder: Scene[]) => {
    setScenes(newOrder);
    reorderScenesInTour(newOrder);
    reorderMutation.mutate(newOrder.map((s, i) => ({ id: s.id, order: i })));
  };

  const startEdit = (scene: Scene) => {
    setEditingId(scene.id);
    setEditValue(scene.name);
  };

  const submitEdit = (id: string) => {
    if (editValue.trim() && editValue !== tour?.scenes.find(s => s.id === id)?.name) {
      renameMutation.mutate({ id, name: editValue.trim() });
    }
    setEditingId(null);
  };

  if (!tour) return null;

  return (
    <div className="w-72 bg-zinc-900 border-r border-zinc-800 flex flex-col shrink-0">
      <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
        <span className="text-sm font-semibold text-zinc-300">Rooms</span>
        <span className="text-xs text-zinc-500">{scenes.length}</span>
      </div>

      <ScrollArea className="flex-1">
        <Reorder.Group
          axis="y"
          values={scenes}
          onReorder={handleReorder}
          className="p-2 space-y-1.5"
        >
          <AnimatePresence>
            {scenes.map(scene => (
              <Reorder.Item
                key={scene.id}
                value={scene}
                className="select-none"
              >
                <motion.div
                  layout
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  className={cn(
                    'group relative flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-colors',
                    activeScene?.id === scene.id
                      ? 'bg-zinc-700/60 ring-1 ring-zinc-600'
                      : 'hover:bg-zinc-800/60',
                  )}
                  onClick={() => setActiveScene(scene)}
                >
                  {/* Drag handle */}
                  <div className="text-zinc-600 hover:text-zinc-400 cursor-grab active:cursor-grabbing shrink-0">
                    <GripVertical className="w-4 h-4" />
                  </div>

                  {/* Thumbnail */}
                  <div className="w-14 h-10 bg-zinc-800 rounded overflow-hidden shrink-0">
                    {scene.panoramaUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`http://localhost:5000${scene.panoramaUrl}`}
                        alt={scene.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  {/* Name */}
                  <div className="flex-1 min-w-0">
                    {editingId === scene.id ? (
                      <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                        <Input
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') submitEdit(scene.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="h-6 text-xs bg-zinc-700 border-zinc-600 text-white px-1.5 py-0"
                          autoFocus
                        />
                        <button
                          className="text-emerald-400 hover:text-emerald-300"
                          onClick={() => submitEdit(scene.id)}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          className="text-zinc-500 hover:text-zinc-300"
                          onClick={() => setEditingId(null)}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <p className="text-sm text-white truncate">{scene.name}</p>
                    )}
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {scene.hotspots.length} hotspot{scene.hotspots.length !== 1 ? 's' : ''}
                    </p>
                  </div>

                  {/* Actions */}
                  {editingId !== scene.id && (
                    <div
                      className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        className="p-1 text-zinc-500 hover:text-white transition-colors"
                        onClick={() => startEdit(scene)}
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      {confirmDeleteId === scene.id ? (
                        <div className="flex gap-1">
                          <button
                            className="p-1 text-red-400 hover:text-red-300"
                            onClick={() => {
                              deleteMutation.mutate(scene.id);
                              setConfirmDeleteId(null);
                            }}
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            className="p-1 text-zinc-500 hover:text-zinc-300"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          className="p-1 text-zinc-500 hover:text-red-400 transition-colors"
                          onClick={() => setConfirmDeleteId(scene.id)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Starting scene indicator */}
                  {tour.startingSceneId === scene.id && (
                    <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-emerald-400 rounded-full" title="Starting room" />
                  )}
                </motion.div>
              </Reorder.Item>
            ))}
          </AnimatePresence>
        </Reorder.Group>
      </ScrollArea>

      {/* Add Room */}
      <div className="p-3 border-t border-zinc-800">
        <Button
          className="w-full gap-2 h-9"
          variant="outline"
          onClick={() => setUploadOpen(true)}
        >
          <Plus className="w-4 h-4" />
          Add Room
        </Button>
      </div>

      <UploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSceneCreated={scene => {
          addSceneToTour(scene);
          setUploadOpen(false);
        }}
        tourId={tour.id}
        nextOrder={scenes.length}
      />
    </div>
  );
}
