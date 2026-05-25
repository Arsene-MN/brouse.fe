'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { getTour } from '@/lib/api';
import { TourViewer } from '@/components/viewer/TourViewer';
import type { Tour } from '@/lib/types';

export default function ViewPage() {
  const params = useParams();
  const tourId = params?.tourId as string | undefined;

  const [tour, setTour] = useState<Tour | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tourId) return;
    getTour(tourId)
      .then(data => setTour(data))
      .catch((err: Error) => setError(err?.message ?? 'Failed to load tour'));
  }, [tourId]);

  if (error) {
    return (
      <div className="h-screen bg-zinc-950 flex items-center justify-center">
        <p className="text-red-400 text-sm">{error}</p>
      </div>
    );
  }

  if (!tour) {
    return (
      <div className="h-screen bg-zinc-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-zinc-600 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (tour.scenes.length === 0) {
    return (
      <div className="h-screen bg-zinc-950 flex items-center justify-center">
        <p className="text-zinc-500 text-sm">No scenes — add some in the editor first</p>
      </div>
    );
  }

  return <TourViewer tour={tour} />;
}
