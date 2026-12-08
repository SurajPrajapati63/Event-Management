import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Eye } from 'lucide-react';
import { eventApi } from '../api/eventApi';
import { LandingPageRenderer } from '../components/landing/LandingPageRenderer';
import { Button } from '../components/ui/Button';
import { EmptyState, Spinner } from '../components/ui/Feedback';

export function EventPreviewPage() {
  const { id } = useParams();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['event-preview', id],
    queryFn: () => eventApi.preview(id),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError || !data?.event) {
    return (
      <div className="p-8">
        <EmptyState
          title="Preview unavailable"
          description="This event could not be loaded."
          action={
            <Link to="/dashboard/events">
              <Button>Back to Events</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4" />
          <span>
            Authenticated Draft Preview &mdash; Status: <strong className="uppercase">{data.event.status}</strong>
          </span>
        </div>
        <Link to={`/dashboard/events/${id}`} className="inline-flex">
          <Button size="sm" variant="outline">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Event
          </Button>
        </Link>
      </div>

      <LandingPageRenderer
        config={data.event.landingPage}
        event={data.event}
        organization={data.organization}
        isPreview
      />
    </div>
  );
}
