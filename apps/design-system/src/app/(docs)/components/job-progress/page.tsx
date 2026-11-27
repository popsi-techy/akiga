'use client';

import * as React from 'react';
import LockOutlined from '@mui/icons-material/LockOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Button, JobProgress, type JobStatus } from '@ds/components';

const TOTAL = 9000;

/** A live run, so the sheen and the hand-off to the finished state can be seen. */
function LiveDemo() {
  const [startedAt, setStartedAt] = React.useState<number | null>(null);
  const [status, setStatus] = React.useState<JobStatus>('running');
  const [now, setNow] = React.useState(0);

  React.useEffect(() => {
    if (startedAt == null || status !== 'running') return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n - startedAt >= TOTAL) setStatus('succeeded');
    }, 100);
    return () => clearInterval(t);
  }, [startedAt, status]);

  if (startedAt == null) {
    return (
      <Button startIcon={<LockOutlined />} onClick={() => { setStartedAt(Date.now()); setNow(Date.now()); setStatus('running'); }}>
        Start a Run
      </Button>
    );
  }

  return (
    <JobProgress
      status={status}
      icon={<LockOutlined />}
      progress={Math.min(1, Math.max(0, now - startedAt) / TOTAL)}
      title={status === 'running' ? 'Generating SAMA CSF 1.0 Package · Apr 1 – Jun 30, 2026' : status === 'succeeded' ? 'Package Generated (PKG-4F1A20C7)' : 'Generation Canceled'}
      meta={
        status === 'running'
          ? `About ${Math.max(1, Math.ceil((TOTAL - (now - startedAt)) / 1000))} sec left`
          : status === 'succeeded'
            ? 'Sealed as Partial'
            : `Stopped at ${Math.round((Math.min(TOTAL, now - startedAt) / TOTAL) * 100)}%, nothing saved`
      }
      actions={
        status === 'running' ? (
          <Button size="sm" variant="secondary" onClick={() => setStatus('canceled')}>
            Cancel
          </Button>
        ) : status === 'succeeded' ? (
          <Button size="sm" variant="secondary" startIcon={<FileDownloadOutlined sx={{ fontSize: 16 }} />}>
            Download
          </Button>
        ) : undefined
      }
      onDismiss={() => setStartedAt(null)}
    />
  );
}

export default function JobProgressDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Job Progress"
        description="A long-running job the reader started and can watch, cancel, or collect the result of: generating an evidence package, a bulk import, a large export."
      />

      <Section title="Live Run">
        <Example label="start, watch, cancel or let it finish">
          <div className="w-full">
            <LiveDemo />
          </div>
        </Example>
      </Section>

      <Section title="States">
        <Example label="running · succeeded · failed · canceled">
          <div className="flex w-full flex-col gap-3">
            <JobProgress
              status="running"
              icon={<LockOutlined />}
              progress={0.36}
              title="Generating SAMA CSF 1.0 Package · Apr 1 – Jun 30, 2026"
              meta="About 2 min left"
              actions={<Button size="sm" variant="secondary">Cancel</Button>}
            />
            <JobProgress
              status="succeeded"
              progress={1}
              title="Package Generated (PKG-4F1A20C7)"
              meta="Sealed as Partial"
              actions={<Button size="sm" variant="secondary" startIcon={<FileDownloadOutlined sx={{ fontSize: 16 }} />}>Download</Button>}
              onDismiss={() => undefined}
            />
            <JobProgress
              status="failed"
              progress={0.62}
              title="Generation Failed"
              meta="Could not be rendered at 62%"
              actions={<Button size="sm" variant="secondary">Retry</Button>}
              onDismiss={() => undefined}
            />
            <JobProgress
              status="canceled"
              progress={0.27}
              title="Generation Canceled"
              meta="Stopped at 27%, nothing saved"
              onDismiss={() => undefined}
            />
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'status', type: "'running' | 'succeeded' | 'failed' | 'canceled'", description: 'Where the job is. Sets the mark, the bar colour and whether the percentage shows.' },
            { name: 'title', type: 'ReactNode', description: 'What the job is; once done, the result with its ID in brackets, e.g. "Package Generated (PKG-4F1A20C7)".' },
            { name: 'progress', type: 'number', description: 'How far along it is, 0 to 1. Kept where it stopped on failed and canceled.' },
            { name: 'meta', type: 'ReactNode', description: 'The one fact to the right of the title: time left (before the percentage) while running, the outcome once it ends.' },
            { name: 'icon', type: 'ReactNode', description: 'The job mark while it runs.' },
            { name: 'actions', type: 'ReactNode', description: 'Cancel while running; Download or Retry when it ends. size="sm" Buttons.' },
            { name: 'onDismiss', type: '() => void', description: 'Puts a finished job away. Never shown while running.' },
            { name: 'ariaLabel', type: 'string', default: "'Job progress'", description: 'Accessible name for the progress bar.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Show it in the page, in the DetailShell notice slot, so it holds on every tab.',
            'Always offer Cancel while it runs, with a confirmation that says what is lost.',
            'Disable the action that starts the job while one is running, with a tooltip that says why.',
            'Name the result when it ends (ID, outcome) and offer what to do with it.',
          ]}
          donts={[
            'Do not put a slow job in a modal: the reader cannot use the page for minutes.',
            'Do not use it for work under a few seconds; a loading Button is enough.',
            'Do not invent steps the job does not report; one bar and a percentage are honest.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { JobProgress } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
