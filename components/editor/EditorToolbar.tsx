'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { useEditorStore } from '@/lib/store';
import { updateTour } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  ArrowLeft,
  MousePointer2,
  ArrowUpCircle,
  Info,
  Tag,
  Eye,
  Globe,
  Lock,
  Check,
  Loader2,
} from 'lucide-react';
import { ToolMode } from '@/lib/types';
import { cn } from '@/lib/utils';

const TOOLS: { mode: ToolMode; icon: React.ReactNode; label: string }[] = [
  { mode: 'select', icon: <MousePointer2 className="w-4 h-4" />, label: 'Select' },
  { mode: 'add-link', icon: <ArrowUpCircle className="w-4 h-4" />, label: 'Link' },
  { mode: 'add-info', icon: <Info className="w-4 h-4" />, label: 'Info' },
  { mode: 'add-tag', icon: <Tag className="w-4 h-4" />, label: 'Tag' },
];

export function EditorToolbar() {
  const router = useRouter();
  const tour = useEditorStore(s => s.tour);
  const toolMode = useEditorStore(s => s.toolMode);
  const saveStatus = useEditorStore(s => s.saveStatus);
  const setToolMode = useEditorStore(s => s.setToolMode);
  const setTour = useEditorStore(s => s.setTour);
  const setSaveStatus = useEditorStore(s => s.setSaveStatus);

  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(tour?.name ?? '');
  const inputRef = useRef<HTMLInputElement>(null);

  const updateMutation = useMutation({
    mutationFn: (data: Parameters<typeof updateTour>[1]) =>
      updateTour(tour!.id, data),
    onMutate: () => setSaveStatus('saving'),
    onSuccess: updated => {
      setSaveStatus('saved');
      setTour({ ...tour!, ...updated });
      setTimeout(() => setSaveStatus('idle'), 2000);
    },
    onError: () => {
      setSaveStatus('idle');
      toast.error('Save failed');
    },
  });

  const handleNameSubmit = () => {
    setEditingName(false);
    if (nameValue.trim() && nameValue !== tour?.name) {
      updateMutation.mutate({ name: nameValue.trim() });
    }
  };

  const handlePublishToggle = () => {
    updateMutation.mutate({ published: !tour?.published });
  };

  if (!tour) return null;

  return (
    <div className="h-14 bg-zinc-900 border-b border-zinc-800 flex items-center px-4 gap-4 shrink-0">
      {/* Back */}
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 text-zinc-400 hover:text-white h-8"
        onClick={() => router.push('/')}
      >
        <ArrowLeft className="w-4 h-4" />
        <span className="hidden sm:inline">Tours</span>
      </Button>

      <div className="w-px h-6 bg-zinc-800" />

      {/* Tour Name */}
      {editingName ? (
        <Input
          ref={inputRef}
          value={nameValue}
          onChange={e => setNameValue(e.target.value)}
          onBlur={handleNameSubmit}
          onKeyDown={e => {
            if (e.key === 'Enter') handleNameSubmit();
            if (e.key === 'Escape') { setEditingName(false); setNameValue(tour.name); }
          }}
          className="h-8 w-48 bg-zinc-800 border-zinc-700 text-white text-sm font-medium"
          autoFocus
        />
      ) : (
        <button
          className="text-sm font-semibold text-white hover:text-zinc-300 transition-colors truncate max-w-48"
          onClick={() => { setEditingName(true); setNameValue(tour.name); }}
          title="Click to rename"
        >
          {tour.name}
        </button>
      )}

      {/* Tool Modes — center */}
      <div className="flex-1 flex items-center justify-center">
        <div className="flex bg-zinc-800 rounded-lg p-0.5 gap-0.5">
          {TOOLS.map(tool => (
            <button
              key={tool.mode}
              onClick={() => setToolMode(tool.mode)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all',
                toolMode === tool.mode
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-400 hover:text-white',
              )}
            >
              {tool.icon}
              {tool.label}
            </button>
          ))}
        </div>
      </div>

      {/* Right side */}
      <div className="flex items-center gap-2">
        {/* Save status */}
        <span className="text-xs text-zinc-500 min-w-14 text-right">
          {saveStatus === 'saving' && (
            <span className="flex items-center gap-1 text-zinc-400">
              <Loader2 className="w-3 h-3 animate-spin" /> Saving…
            </span>
          )}
          {saveStatus === 'saved' && (
            <span className="flex items-center gap-1 text-emerald-400">
              <Check className="w-3 h-3" /> Saved
            </span>
          )}
        </span>

        {/* Preview */}
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5 h-8 text-xs border-zinc-700 bg-zinc-800 hover:bg-zinc-700"
          onClick={() => window.open(`/view/${tour.id}`, '_blank')}
        >
          <Eye className="w-3.5 h-3.5" />
          Preview
        </Button>

        {/* Publish */}
        <Button
          size="sm"
          className={cn(
            'gap-1.5 h-8 text-xs',
            tour.published
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-zinc-700 hover:bg-zinc-600',
          )}
          onClick={handlePublishToggle}
          disabled={updateMutation.isPending}
        >
          {tour.published ? (
            <><Globe className="w-3.5 h-3.5" /> Published</>
          ) : (
            <><Lock className="w-3.5 h-3.5" /> Publish</>
          )}
        </Button>
      </div>
    </div>
  );
}
