'use client';

import * as React from 'react';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import { Drawer } from '@ds/components';
import { IdentityClassificationCardV2 } from './IdentityClassificationCardV2';

/**
 * Identity classification in a drawer — opened from the sub-row under the event that imports
 * accounts (Accounts Fetch on REST, User import on SCIM). The card saves itself; saving closes.
 */
export function IdentityClassificationDrawer({
  open,
  applicationId,
  applicationName,
  onClose,
  onSaved,
}: {
  open: boolean;
  applicationId: string;
  applicationName: string;
  onClose: () => void;
  onSaved?: () => void;
}) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<BadgeOutlined sx={{ fontSize: 22 }} />}
      title="Identity classification"
      subtitle={`The identity type given to people imported from ${applicationName}.`}
    >
      {open && (
        <IdentityClassificationCardV2
          applicationId={applicationId}
          onSaved={() => {
            onSaved?.();
            onClose();
          }}
        />
      )}
    </Drawer>
  );
}

export default IdentityClassificationDrawer;
