'use client';

import * as React from 'react';
import { SettingsNested, SettingsNestedRow, SettingsRow, SettingsStack, Switch } from '@ds/components';

/**
 * The three use-case switches from the onboard drawer.
 *
 * Automated lifecycle is locked after onboard — turning it on later would
 * invent a Configure surface the application never chose, and turning it off
 * would hide one that already has authorizations.
 */
export function ApplicationUseCasesFields({
  enableProvisioning,
  onEnableProvisioning,
  provisioningLocked = false,
  identitySource,
  onIdentitySource,
  requestable,
  onRequestable,
  allEntitlements,
  onAllEntitlements,
}: {
  enableProvisioning: boolean;
  onEnableProvisioning?: (v: boolean) => void;
  provisioningLocked?: boolean;
  identitySource: boolean;
  onIdentitySource: (v: boolean) => void;
  requestable: boolean;
  onRequestable: (v: boolean) => void;
  allEntitlements: boolean;
  onAllEntitlements: (v: boolean) => void;
}) {
  return (
    <div>
      <h2 className="mb-3 text-h5 text-text-primary">Application Use Cases</h2>
      <SettingsStack>
        <SettingsRow
          surface="subtle"
          title="Automated Lifecycle Provisioning"
          // Said on the row, not hidden in the tooltip: it is the one choice here that is final.
          note={
            provisioningLocked ? 'Set during onboarding and cannot be changed.' : 'Cannot be edited after this step.'
          }
          hint={
            provisioningLocked
              ? 'Set during onboarding. Cannot be changed later.'
              : 'The product creates, updates, and disables accounts here as access changes. Cannot be changed later.'
          }
        >
          <Switch
            checked={enableProvisioning}
            disabled={provisioningLocked}
            onChange={(e) => onEnableProvisioning?.(e.target.checked)}
            inputProps={{ 'aria-label': 'Automated lifecycle provisioning' }}
          />
        </SettingsRow>
        <SettingsRow
          surface="subtle"
          title="Authoritative Identity Source"
          hint="Its records create and update user identities in the product, as an HR system would."
        >
          <Switch
            checked={identitySource}
            onChange={(e) => onIdentitySource(e.target.checked)}
            inputProps={{ 'aria-label': 'Authoritative identity source' }}
          />
        </SettingsRow>
        <SettingsRow
          surface="subtle"
          title="Requestable by Users"
          hint="User identities can request access. Each request needs approval."
          nested={
            requestable ? (
              <SettingsNested>
                <SettingsNestedRow
                  title="Make All Imported Entitlements Requestable by Default"
                  hint="Every imported entitlement starts requestable. You can still turn off individual ones."
                >
                  <Switch
                    checked={allEntitlements}
                    onChange={(e) => onAllEntitlements(e.target.checked)}
                    inputProps={{ 'aria-label': 'Make all imported entitlements requestable by default' }}
                  />
                </SettingsNestedRow>
              </SettingsNested>
            ) : null
          }
        >
          <Switch
            checked={requestable}
            onChange={(e) => onRequestable(e.target.checked)}
            inputProps={{ 'aria-label': 'Requestable by users' }}
          />
        </SettingsRow>
      </SettingsStack>
    </div>
  );
}
