'use client';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Plus, ExternalLink, Trash2 } from 'lucide-react';
import { portfolioSchema } from '@edupilot/validators';
import {
  Card,
  Button,
  Input,
  Textarea,
  Select,
  Label,
  Badge,
  EmptyState,
  Alert,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@edupilot/ui';
import { PageHeading } from '@/components/page-heading';
import { LoadingState, ErrorState } from '@/components/query-state';
import { useApi } from '@/hooks/use-api';
import { frontendPreview } from '@/lib/app-mode';
export function Portfolio() {
  const preview = frontendPreview();
  const api = useApi(),
    client = useQueryClient();
  const [open, setOpen] = useState(false),
    [status, setStatus] = useState('');
  const q = useQuery({ queryKey: ['portfolio'], queryFn: api.portfolio });
  const remove = useMutation({
    mutationFn: api.deletePortfolio,
    onSuccess: () => {
      setStatus(preview ? 'Project removed from this preview only.' : 'Portfolio item deleted.');
      void client.invalidateQueries({ queryKey: ['portfolio'] });
      void client.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof portfolioSchema>>({
    resolver: zodResolver(portfolioSchema),
    defaultValues: { title: '', description: '', project_url: null, visibility: 'private' },
  });
  const [saveError, setSaveError] = useState('');
  const save = handleSubmit(async (data) => {
    setSaveError('');
    try {
      await api.createPortfolio(data);
      await client.invalidateQueries({ queryKey: ['portfolio'] });
      await client.invalidateQueries({ queryKey: ['dashboard'] });
      setOpen(false);
      reset();
      setStatus(
        preview
          ? 'Project added to this preview only. Nothing has been published.'
          : 'Your project has been added.',
      );
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to save your project.');
    }
  });
  if (q.isPending) return <LoadingState />;
  if (q.isError) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  return (
    <>
      <PageHeading
        eyebrow="SHOW WHAT YOU CAN DO"
        title="My portfolio."
        description={
          preview
            ? 'Explore example projects and try adding your own. Nothing is published or stored remotely.'
            : 'Collect your projects. Tell your story. Choose what the world can see.'
        }
      >
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus size={17} />
              Add a project
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>Add a portfolio project</DialogTitle>
            <DialogDescription>
              {preview
                ? 'Try project details and visibility settings. Both visibility choices stay local in this preview.'
                : 'Projects are private by default. Public items are visible to everyone. Only publish work you want to share.'}
            </DialogDescription>
            <form onSubmit={save} noValidate>
              <div className="field">
                <Label htmlFor="title">Project title</Label>
                <Input id="title" {...register('title')} aria-invalid={!!errors.title} />
              </div>
              <div className="field">
                <Label htmlFor="description">What did you build or learn?</Label>
                <Textarea
                  id="description"
                  {...register('description')}
                  aria-invalid={!!errors.description}
                />
              </div>
              <div className="field">
                <Label htmlFor="project_url">Project URL (optional)</Label>
                <Input
                  id="project_url"
                  type="url"
                  {...register('project_url', { setValueAs: (v) => v || null })}
                  aria-invalid={!!errors.project_url}
                />
              </div>
              <div className="field">
                <Label htmlFor="visibility">Visibility</Label>
                <Select id="visibility" {...register('visibility')}>
                  <option value="private">Private · only you</option>
                  <option value="public">
                    {preview ? 'Public · preview only' : 'Public · visible to everyone'}
                  </option>
                </Select>
              </div>
              {Object.values(errors).map((e, i) => (
                <p className="field-error" key={i}>
                  {e.message}
                </p>
              ))}
              {saveError && <Alert variant="error">{saveError}</Alert>}
              <Button disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Save project'}</Button>
            </form>
          </DialogContent>
        </Dialog>
      </PageHeading>
      {status && <Alert variant="success">{status}</Alert>}
      {remove.isError && <Alert variant="error">{remove.error.message}</Alert>}
      {!q.data.length ? (
        <EmptyState
          title="Your work belongs here."
          description="Add a course project, a personal experiment or something you’re proud of. You control its visibility."
        />
      ) : (
        <div className="tool-grid">
          {q.data.map((item) => (
            <Card key={item.id} className="tool-card">
              <Badge>
                {item.visibility === 'public' ? (preview ? 'Public preview' : 'Public') : 'Private'}
              </Badge>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              {item.project_url && (
                <a href={item.project_url} target="_blank" rel="noopener noreferrer">
                  View project <ExternalLink size={15} />
                </a>
              )}
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="small">
                    <Trash2 size={15} />
                    Delete
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogTitle>Delete this project?</DialogTitle>
                  <DialogDescription>
                    “{item.title}” will be removed from your portfolio.
                  </DialogDescription>
                  <div className="hero-actions">
                    <DialogClose asChild>
                      <Button variant="secondary">Cancel</Button>
                    </DialogClose>
                    <DialogClose asChild>
                      <Button
                        variant="destructive"
                        disabled={remove.isPending}
                        onClick={() => remove.mutate(item.id)}
                      >
                        Delete project
                      </Button>
                    </DialogClose>
                  </div>
                </DialogContent>
              </Dialog>
            </Card>
          ))}
        </div>
      )}
      <p className="fine-print">
        {preview
          ? 'All projects and visibility changes remain in this preview. A shareable portfolio page is coming soon.'
          : 'You choose which projects to make public. A shareable portfolio page is coming soon.'}
      </p>
    </>
  );
}
