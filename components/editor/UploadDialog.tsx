'use client';

import { useState, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { uploadFile, createScene } from '@/lib/api';
import { Scene } from '@/lib/types';
import { Upload, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  open: boolean;
  onClose: () => void;
  onSceneCreated: (scene: Scene) => void;
  tourId: string;
  nextOrder: number;
}

export function UploadDialog({ open, onClose, onSceneCreated, tourId, nextOrder }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [roomName, setRoomName] = useState('');
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [aspectWarning, setAspectWarning] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const checkAspect = (f: File) => {
    const img = new Image();
    img.onload = () => {
      const ratio = img.width / img.height;
      setAspectWarning(ratio < 1.8 || ratio > 2.2);
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  };

  const handleFileSelect = (f: File) => {
    setFile(f);
    if (!roomName) setRoomName(f.name.replace(/\.[^.]+$/, ''));
    checkAspect(f);
  };

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const f = e.dataTransfer.files[0];
      if (f) handleFileSelect(f);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roomName],
  );

  const handleSubmit = async () => {
    if (!file || !roomName.trim()) return;
    setUploading(true);
    try {
      const { url } = await uploadFile(file, pct => setProgress(pct));
      const scene = await createScene(tourId, {
        name: roomName.trim(),
        panoramaUrl: url,
        order: nextOrder,
      });
      onSceneCreated(scene);
      toast.success('Room added');
      reset();
    } catch {
      toast.error('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const reset = () => {
    setFile(null);
    setRoomName('');
    setProgress(0);
    setAspectWarning(false);
  };

  const handleClose = () => {
    if (uploading) return;
    reset();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={open => !open && handleClose()}>
      <DialogContent className="bg-zinc-900 border-zinc-700 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white">Add Room</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Drop zone */}
          <div
            className={cn(
              'border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer',
              dragOver
                ? 'border-zinc-400 bg-zinc-800/60'
                : 'border-zinc-700 hover:border-zinc-600',
              file && 'border-emerald-500/50 bg-emerald-500/5',
            )}
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => document.getElementById('pano-file-input')?.click()}
          >
            <input
              id="pano-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={e => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
            />
            {file ? (
              <div>
                <p className="text-sm font-medium text-emerald-400">{file.name}</p>
                <p className="text-xs text-zinc-500 mt-1">
                  {(file.size / 1024 / 1024).toFixed(1)} MB
                </p>
                <p className="text-xs text-zinc-600 mt-1">Click to change</p>
              </div>
            ) : (
              <div>
                <Upload className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
                <p className="text-sm text-zinc-400">
                  Drag & drop a 360° panorama here
                </p>
                <p className="text-xs text-zinc-600 mt-1">
                  JPEG, PNG, WebP · up to 100 MB
                </p>
              </div>
            )}
          </div>

          {/* Aspect warning */}
          {aspectWarning && (
            <div className="flex gap-2 items-start bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-300">
                This image doesn&apos;t look like an equirectangular panorama (expected ~2:1
                ratio). It may not display correctly as a 360° view.
              </p>
            </div>
          )}

          {/* Room name */}
          <div className="space-y-1.5">
            <Label className="text-zinc-300 text-sm">Room name</Label>
            <Input
              value={roomName}
              onChange={e => setRoomName(e.target.value)}
              placeholder="e.g. Living Room"
              className="bg-zinc-800 border-zinc-700 text-white"
              onKeyDown={e => e.key === 'Enter' && handleSubmit()}
            />
          </div>

          {/* Progress */}
          {uploading && (
            <div className="space-y-1">
              <Progress value={progress} className="h-1.5" />
              <p className="text-xs text-zinc-500 text-right">{progress}%</p>
            </div>
          )}
        </div>

        <DialogFooter className="mt-4">
          <Button variant="ghost" onClick={handleClose} disabled={uploading}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!file || !roomName.trim() || uploading}
          >
            {uploading ? 'Uploading…' : 'Add Room'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
