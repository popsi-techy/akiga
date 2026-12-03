'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import FileUploadOutlined from '@mui/icons-material/FileUploadOutlined';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import { Button, InfoBanner, Menu, useToast, type MenuActionItem } from '@ds/components';
import { IMPORTS_HREF, importsHref, listOpenImportJobsFor, type ImportJob, type ImportSource, type ImportType } from '@/data/import-jobs';
import { ImportIdentitiesCsvModal, importTypesFor } from './ImportIdentitiesCsvModal';

function bannerTitle(jobs: ImportJob[]) {
  const review = jobs.filter((j) => j.status === 'review').length;
  if (review) return `${review} import${review === 1 ? ' is' : 's are'} ready for your review`;
  const importing = jobs.filter((j) => j.status === 'importing').length;
  if (importing) return `${importing} import${importing === 1 ? ' is' : 's are'} being applied`;
  return `${jobs.length} import${jobs.length === 1 ? ' is' : 's are'} being checked`;
}

/**
 * Everything a page needs to import by CSV, the same on every page that imports:
 *
 * - `menuItems`: the page's own imports for its Add menu, then View Imports, which opens the
 *   one Imports list filtered to this page's imports.
 * - `banner`: imports this page started that are still being checked, waiting for review or
 *   being applied. Imports run in the background, so this is how a reviewer finds them again.
 * - `modal`: the upload. Once queued, the import opens on its own review page.
 *
 * `onFinished` runs when one of this page's imports finishes, so the page can re-read its rows.
 */
export function useImportEntry(source: ImportSource, { onFinished }: { onFinished?: () => void } = {}) {
  const router = useRouter();
  const toast = useToast();
  // The type stays set while the modal closes, so its title does not change mid-animation.
  const [open, setOpen] = React.useState(false);
  const [type, setType] = React.useState<ImportType>(importTypesFor(source)[0].value);

  const [jobs, setJobs] = React.useState<ImportJob[]>([]);
  const count = React.useRef(0);
  const finished = React.useRef(onFinished);
  finished.current = onFinished;
  React.useEffect(() => {
    const tick = () => {
      const next = listOpenImportJobsFor(source);
      if (next.length < count.current) finished.current?.();
      count.current = next.length;
      setJobs(next);
    };
    tick();
    const timer = setInterval(tick, 2000);
    return () => clearInterval(timer);
  }, [source]);

  const types = importTypesFor(source);
  const menuItems = [
    ...types.map((t, i) => ({
      label: t.label,
      icon: <span className="inline-flex [&>svg]:!text-[18px]">{t.icon}</span>,
      onClick: () => {
        setType(t.value);
        setOpen(true);
      },
      divider: i === types.length - 1,
    })),
    { label: 'View Imports', icon: <HistoryOutlined sx={{ fontSize: 18 }} />, onClick: () => router.push(importsHref(source)) },
  ];

  const banner =
    jobs.length > 0 ? (
      <InfoBanner
        tone={jobs.some((j) => j.status === 'review') ? 'warning' : 'info'}
        title={bannerTitle(jobs)}
        description="Imported records appear here once an import is approved and finishes."
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => router.push(jobs.length === 1 ? `${IMPORTS_HREF}/${jobs[0].id}` : importsHref(source))}
          >
            {jobs.length === 1 ? 'Open Import' : 'View Imports'}
          </Button>
        }
      />
    ) : undefined;

  const modal = (
    <ImportIdentitiesCsvModal
      open={open}
      type={type}
      source={source}
      onClose={() => setOpen(false)}
      onQueued={(job) => {
        setOpen(false);
        toast.success(`Checking ${job.rowCount} row${job.rowCount === 1 ? '' : 's'} from ${job.fileName}. Nothing is imported until you approve it.`);
        router.push(`${IMPORTS_HREF}/${job.id}`);
      }}
    />
  );

  return { menuItems, banner, modal };
}

/**
 * Import, for a page that has no Add flow of its own yet (the role lists): one button that opens
 * the same menu the Add split button carries, under the same "Import Using CSV" heading.
 */
export function ImportMenuButton({ items }: { items: MenuActionItem[] }) {
  return (
    <Menu
      ariaLabel="Import using CSV"
      offset={1}
      items={[{ label: 'Import Using CSV', disabled: true }, ...items]}
      trigger={
        <Button variant="secondary" startIcon={<FileUploadOutlined />} endIcon={<ExpandMoreOutlined />}>
          Import
        </Button>
      }
    />
  );
}
