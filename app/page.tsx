'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { getTours, createTour, deleteTour } from '@/lib/api';
import { Tour } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { Plus, Pencil, Eye, Trash2, Globe, Lock, Home } from 'lucide-react';

export default function Dashboard() {
  const router = useRouter();
  const qc = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [newTourName, setNewTourName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Tour | null>(null);

  const { data: tours = [], isLoading } = useQuery({
    queryKey: ['tours'],
    queryFn: getTours,
  });

  const createMutation = useMutation({
    mutationFn: (name: string) => createTour(name),
    onSuccess: tour => {
      qc.invalidateQueries({ queryKey: ['tours'] });
      setCreateOpen(false);
      setNewTourName('');
      router.push(`/editor/${tour.id}`);
    },
    onError: () => toast.error('Failed to create tour'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTour(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tours'] });
      setDeleteTarget(null);
      toast.success('Tour deleted');
    },
    onError: () => toast.error('Failed to delete tour'),
  });

  const handleCreate = () => {
    if (!newTourName.trim()) return;
    createMutation.mutate(newTourName.trim());
  };

  return (
    <div className="min-h-screen bg-zinc-950">
      {/* Header */}
      <header className="border-b border-zinc-800 px-8 py-5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center">
              <Home className="w-4 h-4 text-zinc-950" />
            </div>
            <span className="text-xl font-bold tracking-tight text-white">Brouse</span>
          </div>
          <Button onClick={() => setCreateOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Tour
          </Button>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-8 py-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white">Your Tours</h1>
          <p className="text-zinc-400 mt-1">
            {tours.length} tour{tours.length !== 1 ? 's' : ''}
          </p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-52 rounded-xl bg-zinc-800" />
            ))}
          </div>
        ) : tours.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-32 text-center"
          >
            <div className="w-16 h-16 bg-zinc-800 rounded-2xl flex items-center justify-center mb-4">
              <Globe className="w-8 h-8 text-zinc-500" />
            </div>
            <h2 className="text-xl font-semibold text-white mb-2">No tours yet</h2>
            <p className="text-zinc-400 mb-6 max-w-sm">
              Create your first virtual tour to get started.
            </p>
            <Button onClick={() => setCreateOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              Create Tour
            </Button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            <AnimatePresence>
              {tours.map(tour => (
                <TourCard
                  key={tour.id}
                  tour={tour}
                  onEdit={() => router.push(`/editor/${tour.id}`)}
                  onPreview={() => window.open(`/view/${tour.id}`, '_blank')}
                  onDelete={() => setDeleteTarget(tour)}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </main>

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-700">
          <DialogHeader>
            <DialogTitle className="text-white">Create new tour</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Tour name"
            value={newTourName}
            onChange={e => setNewTourName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleCreate()}
            className="bg-zinc-800 border-zinc-700 text-white mt-2"
            autoFocus
          />
          <DialogFooter className="mt-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!newTourName.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? 'Creating…' : 'Create & Open Editor'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent className="bg-zinc-900 border-zinc-700">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Delete tour?</AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              This will permanently delete &quot;{deleteTarget?.name}&quot; and all its
              rooms and hotspots. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              disabled={deleteMutation.isPending}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function TourCard({
  tour,
  onEdit,
  onPreview,
  onDelete,
}: {
  tour: Tour;
  onEdit: () => void;
  onPreview: () => void;
  onDelete: () => void;
}) {
  const thumb = tour.scenes[0]?.panoramaUrl;
  const thumbSrc = thumb ? `http://localhost:5000${thumb}` : null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="group bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden hover:border-zinc-600 transition-colors"
    >
      {/* Thumbnail */}
      <div className="h-36 bg-zinc-800 relative overflow-hidden">
        {thumbSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbSrc}
            alt={tour.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Globe className="w-10 h-10 text-zinc-600" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-900/80 to-transparent" />
        <div className="absolute top-3 right-3">
          {tour.published ? (
            <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs gap-1">
              <Globe className="w-3 h-3" /> Published
            </Badge>
          ) : (
            <Badge className="bg-zinc-700/60 text-zinc-400 border-zinc-600/30 text-xs gap-1">
              <Lock className="w-3 h-3" /> Draft
            </Badge>
          )}
        </div>
      </div>

      {/* Info */}
      <div className="p-4">
        <h3 className="font-semibold text-white truncate">{tour.name}</h3>
        <p className="text-sm text-zinc-500 mt-1">
          {tour.scenes.length} room{tour.scenes.length !== 1 ? 's' : ''}
        </p>
      </div>

      {/* Actions */}
      <div className="px-4 pb-4 flex gap-2">
        <Button size="sm" className="flex-1 gap-1.5 h-8 text-xs" onClick={onEdit}>
          <Pencil className="w-3 h-3" /> Edit
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5 h-8 text-xs border-zinc-700 bg-zinc-800 hover:bg-zinc-700"
          onClick={onPreview}
        >
          <Eye className="w-3 h-3" /> Preview
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 w-8 p-0 text-zinc-500 hover:text-red-400 hover:bg-red-400/10"
          onClick={onDelete}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </motion.div>
  );
}
