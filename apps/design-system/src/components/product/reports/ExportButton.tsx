'use client';

import * as React from 'react';
import { Button, Menu } from '@ds/components';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import GridOnOutlined from '@mui/icons-material/GridOnOutlined';
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import type { ExportFormat } from '@/components/product/directory/ExportEntitlementsModal';

/**
 * Export — a split button. The main part exports CSV, the everyday format, in one click; the
 * arrow opens the other formats this view can go out in (Excel workbook, PDF). Either way the
 * export modal opens for the chosen format, so every report exports the same way.
 */
export function ExportButton({
  disabled,
  onSelect,
}: {
  disabled?: boolean;
  onSelect: (format: ExportFormat) => void;
}) {
  const icon = { sx: { fontSize: 18 } };
  return (
    <div className="inline-flex">
      <Button
        variant="primary"
        startIcon={<FileDownloadOutlined />}
        disabled={disabled}
        onClick={() => onSelect('csv')}
        sx={{ borderTopRightRadius: 0, borderBottomRightRadius: 0 }}
      >
        Export CSV
      </Button>
      <Menu
        ariaLabel="More export formats"
        offset={1}
        items={[
          { label: 'Excel Workbook (.xlsx)', icon: <GridOnOutlined {...icon} />, onClick: () => onSelect('xlsx') },
          { label: 'PDF Document (.pdf)', icon: <PictureAsPdfOutlined {...icon} />, onClick: () => onSelect('pdf') },
        ]}
        trigger={
          <Button
            variant="primary"
            iconOnly
            aria-label="More export formats"
            disabled={disabled}
            sx={{
              borderTopLeftRadius: 0,
              borderBottomLeftRadius: 0,
              // The seam between the two halves: the label colour, faded, so it holds in every theme.
              borderLeft: '1px solid color-mix(in srgb, currentColor 35%, transparent)',
            }}
          >
            <KeyboardArrowDown sx={{ fontSize: 20 }} />
          </Button>
        }
      />
    </div>
  );
}

export default ExportButton;
