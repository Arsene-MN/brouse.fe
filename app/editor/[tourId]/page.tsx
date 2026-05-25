'use client';

import { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { getTour } from '@/lib/api';
import { useEditorStore } from '@/lib/store';
import { EditorToolbar } from '@/components/editor/EditorToolbar';
import { SceneList } from '@/components/editor/SceneList';
import { PanoramaViewer } from '@/components/editor/PanoramaViewer';
import { PropertiesPanel } from '@/components/editor/PropertiesPanel';
import { Skeleton } from '@/components/ui/skeleton';

export default function EditorPage() {
  const { tourId } = useParams<{ tourId: string }>();
  const setTour = useEditorStore(s => s.setTour);
  const setActiveScene = useEditorStore(s => s.setActiveScene);
  const tour = useEditorStore(s => s.tour);

  const { data, isLoading } = useQuery({
    queryKey: ['tour', tourId],
    queryFn: () => getTour(tourId),
  });

  useEffect(() => {
    if (data) {
      setTour(data);
      const startScene =
        data.scenes.find(s => s.id === data.startingSceneId) ?? data.scenes[0] ?? null;
      setActiveScene(startScene);
    }
  }, [data, setTour, setActiveScene]);

  if (isLoading || !tour) {
    return (
      <div className="h-screen bg-zinc-950 flex flex-col">
        <Skeleton className="h-14 bg-zinc-900 border-b border-zinc-800 rounded-none" />
        <div className="flex-1 flex">
          <Skeleton className="w-72 bg-zinc-900 border-r border-zinc-800 rounded-none" />
          <div className="flex-1 bg-zinc-950" />
          <Skeleton className="w-80 bg-zinc-900 border-l border-zinc-800 rounded-none" />
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-zinc-950 flex flex-col overflow-hidden">
      <EditorToolbar />
      <div className="flex-1 flex overflow-hidden">
        <SceneList />
        <PanoramaViewer />
        <PropertiesPanel />
      </div>
    </div>
  );
}
