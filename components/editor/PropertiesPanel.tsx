'use client';

import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMutation } from '@tanstack/react-query';
import { useEditorStore } from '@/lib/store';
import { updateHotspot, deleteHotspot } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { Trash2, ArrowUpCircle, Info, Tag } from 'lucide-react';
import { Hotspot } from '@/lib/types';
import { cn } from '@/lib/utils';

const TAG_PALETTE = [
  '#f59e0b',
  '#10b981',
  '#3b82f6',
  '#ec4899',
  '#8b5cf6',
  '#ef4444',
  '#ffffff',
];

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function PropertiesPanel() {
  const selectedHotspot = useEditorStore(s => s.selectedHotspot);
  const tour = useEditorStore(s => s.tour);
  const activeScene = useEditorStore(s => s.activeScene);
  const updateHotspotInScene = useEditorStore(s => s.updateHotspotInScene);
  const removeHotspotFromScene = useEditorStore(s => s.removeHotspotFromScene);
  const setSelectedHotspot = useEditorStore(s => s.setSelectedHotspot);
  const setSaveStatus = useEditorStore(s => s.setSaveStatus);

  const [fields, setFields] = useState<Partial<Hotspot>>({});
  const isMounted = useRef(false);

  useEffect(() => {
    if (selectedHotspot) {
      setFields({
        label: selectedHotspot.label ?? '',
        tooltip: selectedHotspot.tooltip ?? '',
        description: selectedHotspot.description ?? '',
        color: selectedHotspot.color ?? '#f59e0b',
        targetSceneId: selectedHotspot.targetSceneId ?? '',
      });
    }
    isMounted.current = false;
  }, [selectedHotspot?.id]);

  const debouncedFields = useDebounce(fields, 600);

  const saveMutation = useMutation({
    mutationFn: (data: Partial<Hotspot>) =>
      updateHotspot(selectedHotspot!.id, data),
    onMutate: () => setSaveStatus('saving'),
    onSuccess: updated => {
      if (activeScene) updateHotspotInScene(activeScene.id, updated);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    },
    onError: () => {
      setSaveStatus('idle');
      toast.error('Failed to save');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteHotspot(selectedHotspot!.id),
    onSuccess: () => {
      if (activeScene) removeHotspotFromScene(activeScene.id, selectedHotspot!.id);
      setSelectedHotspot(null);
      toast.success('Hotspot deleted');
    },
    onError: () => toast.error('Failed to delete hotspot'),
  });

  // Auto-save on debounced field change
  useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true;
      return;
    }
    if (!selectedHotspot) return;

    const payload: Partial<Hotspot> = {};
    if (debouncedFields.label !== undefined) payload.label = debouncedFields.label || null;
    if (debouncedFields.tooltip !== undefined) payload.tooltip = debouncedFields.tooltip || null;
    if (debouncedFields.description !== undefined) payload.description = debouncedFields.description || null;
    if (debouncedFields.color !== undefined) payload.color = debouncedFields.color || null;
    if (selectedHotspot.type === 'LINK') {
      payload.targetSceneId = debouncedFields.targetSceneId || null;
    }

    saveMutation.mutate(payload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedFields]);

  const set = (key: keyof Hotspot, value: unknown) => {
    setFields(prev => ({ ...prev, [key]: value }));
  };

  const otherScenes = tour?.scenes.filter(s => s.id !== activeScene?.id) ?? [];

  return (
    <div className="w-80 bg-zinc-900 border-l border-zinc-800 flex flex-col shrink-0 overflow-hidden">
      <AnimatePresence mode="wait">
        {!selectedHotspot ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex items-center justify-center text-center p-6"
          >
            <div>
              <div className="w-12 h-12 bg-zinc-800 rounded-xl flex items-center justify-center mx-auto mb-3">
                <ArrowUpCircle className="w-6 h-6 text-zinc-600" />
              </div>
              <p className="text-sm text-zinc-500 font-medium">No hotspot selected</p>
              <p className="text-xs text-zinc-600 mt-1">
                Click a hotspot to edit its properties
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={selectedHotspot.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="flex-1 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center gap-2">
              <HotspotIcon type={selectedHotspot.type} />
              <span className="text-sm font-semibold text-white capitalize">
                {selectedHotspot.type.toLowerCase()} Hotspot
              </span>
            </div>

            <ScrollArea className="flex-1">
              <div className="p-4 space-y-4">
                {/* Position (read-only) */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-zinc-400 text-xs mb-1 block">Yaw</Label>
                    <div className="text-xs text-zinc-500 bg-zinc-800 rounded px-2 py-1.5">
                      {selectedHotspot.yaw.toFixed(1)}°
                    </div>
                  </div>
                  <div>
                    <Label className="text-zinc-400 text-xs mb-1 block">Pitch</Label>
                    <div className="text-xs text-zinc-500 bg-zinc-800 rounded px-2 py-1.5">
                      {selectedHotspot.pitch.toFixed(1)}°
                    </div>
                  </div>
                </div>

                {/* LINK fields */}
                {selectedHotspot.type === 'LINK' && (
                  <>
                    <FieldGroup label="Label">
                      <Input
                        value={fields.label ?? ''}
                        onChange={e => set('label', e.target.value)}
                        placeholder="e.g. Bedroom →"
                        className="bg-zinc-800 border-zinc-700 text-white text-sm"
                      />
                    </FieldGroup>
                    <FieldGroup label="Tooltip">
                      <Input
                        value={fields.tooltip ?? ''}
                        onChange={e => set('tooltip', e.target.value)}
                        placeholder="Shown on hover"
                        className="bg-zinc-800 border-zinc-700 text-white text-sm"
                      />
                    </FieldGroup>
                    <FieldGroup label="Target Room">
                      <Select
                        value={fields.targetSceneId ?? ''}
                        onValueChange={v => set('targetSceneId', v)}
                      >
                        <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white text-sm">
                          <SelectValue placeholder="Select a room…" />
                        </SelectTrigger>
                        <SelectContent className="bg-zinc-800 border-zinc-700">
                          {otherScenes.map(s => (
                            <SelectItem
                              key={s.id}
                              value={s.id}
                              className="text-white hover:bg-zinc-700"
                            >
                              {s.name}
                            </SelectItem>
                          ))}
                          {otherScenes.length === 0 && (
                            <div className="px-3 py-2 text-xs text-zinc-500">
                              No other rooms yet
                            </div>
                          )}
                        </SelectContent>
                      </Select>
                    </FieldGroup>
                  </>
                )}

                {/* INFO fields */}
                {selectedHotspot.type === 'INFO' && (
                  <>
                    <FieldGroup label="Label">
                      <Input
                        value={fields.label ?? ''}
                        onChange={e => set('label', e.target.value)}
                        placeholder="Short label"
                        className="bg-zinc-800 border-zinc-700 text-white text-sm"
                      />
                    </FieldGroup>
                    <FieldGroup label="Tooltip">
                      <Input
                        value={fields.tooltip ?? ''}
                        onChange={e => set('tooltip', e.target.value)}
                        placeholder="Hover text"
                        className="bg-zinc-800 border-zinc-700 text-white text-sm"
                      />
                    </FieldGroup>
                    <FieldGroup label="Description">
                      <Textarea
                        value={fields.description ?? ''}
                        onChange={e => set('description', e.target.value)}
                        placeholder="Full description…"
                        rows={3}
                        className="bg-zinc-800 border-zinc-700 text-white text-sm resize-none"
                      />
                    </FieldGroup>
                  </>
                )}

                {/* TAG fields */}
                {selectedHotspot.type === 'TAG' && (
                  <>
                    <FieldGroup label="Label">
                      <Input
                        value={fields.label ?? ''}
                        onChange={e => set('label', e.target.value)}
                        placeholder="Tag label"
                        className="bg-zinc-800 border-zinc-700 text-white text-sm"
                      />
                    </FieldGroup>
                    <FieldGroup label="Color">
                      <div className="flex gap-2 flex-wrap mt-1">
                        {TAG_PALETTE.map(color => (
                          <button
                            key={color}
                            className={cn(
                              'w-7 h-7 rounded-full transition-all border-2',
                              fields.color === color
                                ? 'border-white scale-110'
                                : 'border-transparent hover:scale-105',
                            )}
                            style={{ background: color }}
                            onClick={() => set('color', color)}
                          />
                        ))}
                      </div>
                    </FieldGroup>
                  </>
                )}
              </div>
            </ScrollArea>

            {/* Delete */}
            <div className="p-4 border-t border-zinc-800">
              <Button
                variant="destructive"
                size="sm"
                className="w-full gap-2 h-8"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Hotspot
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function HotspotIcon({ type }: { type: string }) {
  if (type === 'LINK') return <ArrowUpCircle className="w-4 h-4 text-white" />;
  if (type === 'INFO') return <Info className="w-4 h-4 text-blue-400" />;
  return <Tag className="w-4 h-4 text-amber-400" />;
}

function FieldGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-zinc-400 text-xs">{label}</Label>
      {children}
    </div>
  );
}
