'use client';

import * as React from 'react';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import { Button, Menu } from '@ds/components';

export function EntitlementAddActions({
  onAdd,
  onImportCsv,
  noun = 'Entitlement',
  nounPlural = `${noun}s`,
  imports,
}: {
  onAdd: () => void;
  /** The single "Import Using CSV" item. Ignored when `imports` lists several. */
  onImportCsv?: () => void;
  /**
   * Several CSV imports, each its own item under an "Import Using CSV" heading, so the choice
   * is made here and the importer opens on the upload (as Okta's and Entra's bulk actions do).
   */
  imports?: { label: string; icon: React.ReactNode; onClick: () => void }[];
  /** What is added, as a title-case singular — "Entitlement", "Account". */
  noun?: string;
  /** When the plural is not noun + "s" — "User Identities". */
  nounPlural?: string;
}) {
  return (
    <div className="inline-flex overflow-hidden rounded-md">
      <Button onClick={onAdd} sx={{ borderTopRightRadius: 0, borderBottomRightRadius: 0 }}>
        Add New {noun}
      </Button>
      <Menu
        ariaLabel={`Other ways to add ${nounPlural.toLowerCase()}`}
        offset={4}
        items={
          imports?.length
            ? [{ label: 'Import Using CSV', disabled: true }, ...imports]
            : [
                { label: 'Other Methods', disabled: true },
                {
                  label: 'Import Using CSV',
                  icon: <DescriptionOutlined sx={{ fontSize: 18 }} />,
                  onClick: () => onImportCsv?.(),
                },
              ]
        }
        trigger={
          <Button
            iconOnly
            aria-label={`Other Ways to Add ${nounPlural}`}
            sx={{
              borderTopLeftRadius: 0,
              borderBottomLeftRadius: 0,
              borderLeft: '1px solid var(--ds-color-border-strong)',
              minWidth: 36,
              width: 36,
            }}
          >
            <ExpandMoreOutlined sx={{ fontSize: 18 }} />
          </Button>
        }
      />
    </div>
  );
}
