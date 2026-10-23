'use client';

import * as React from 'react';
import { AppIcon, Button, Drawer, Input } from '@ds/components';
import { updateApplicationBasics, type OnboardedApplication } from '@/data/applications-store';
import { ApplicationUseCasesFields } from './ApplicationUseCasesFields';

/** Short name for the drawer title — Google Workspace reads as Google. */

export function ApplicationBasicDetailsDrawer({
  open,
  app,
  onClose,
  onSaved,
}: {
  open: boolean;
  app: OnboardedApplication;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = React.useState(app.name);
  const [description, setDescription] = React.useState(app.description);
  const [accessUrl, setAccessUrl] = React.useState(app.accessUrl);
  const [identitySource, setIdentitySource] = React.useState(app.identitySource);
  const [requestable, setRequestable] = React.useState(app.requestable);
  const [allEntitlements, setAllEntitlements] = React.useState(app.allEntitlementsRequestable);

  React.useEffect(() => {
    if (!open) return;
    setName(app.name);
    setDescription(app.description);
    setAccessUrl(app.accessUrl);
    setIdentitySource(app.identitySource);
    setRequestable(app.requestable);
    setAllEntitlements(app.allEntitlementsRequestable);
  }, [open, app]);

  const valid = name.trim() !== '' && description.trim() !== '';

  const save = () => {
    if (!valid) return;
    updateApplicationBasics(app.id, {
      name,
      description,
      accessUrl,
      identitySource,
      requestable,
      allEntitlementsRequestable: requestable && allEntitlements,
    });
    onSaved();
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      leading={<AppIcon app={app.appType} size={44} variant="subtle" />}
      title="Basic Details"
      subtitle="Name this application and choose how IGA manages access."
      width={520}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!valid}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Input
          label="Application Name"
          required
          hint="Shown everywhere in IGA. Two applications of the same type are told apart by this name."
          placeholder={`Enter the application name e.g. ${app.appType || 'Workday'} – Contractors`}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          label="Description"
          required
          size="sm"
          multiline
          minRows={3}
          hint="Shown on the application profile and in lists — what this instance is for."
          placeholder="Describe what it is used for e.g. Production tenant for the Finance team"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Input
          label="Application Access URL"
          hint="The link to open this application, for anyone who has access to it."
          placeholder="Enter the access URL e.g. https://apps.acme.com"
          value={accessUrl}
          onChange={(e) => setAccessUrl(e.target.value)}
        />
        <ApplicationUseCasesFields
          enableProvisioning={app.enableProvisioning}
          provisioningLocked
          identitySource={identitySource}
          onIdentitySource={setIdentitySource}
          requestable={requestable}
          onRequestable={(on) => {
            setRequestable(on);
            if (!on) setAllEntitlements(false);
          }}
          allEntitlements={allEntitlements}
          onAllEntitlements={setAllEntitlements}
        />
      </div>
    </Drawer>
  );
}
