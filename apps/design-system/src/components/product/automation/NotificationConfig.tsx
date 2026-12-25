'use client';

import * as React from 'react';
import MailOutline from '@mui/icons-material/MailOutline';
import ChatOutlined from '@mui/icons-material/ChatBubbleOutline';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import DataObjectOutlined from '@mui/icons-material/DataObjectOutlined';
import { Button, Input, Menu, Modal, Select, Switch, IconButton } from '@ds/components';
import type { NotificationConfig as NConfig, NotifTemplate } from '@/data/automation-types';
import {
  BUILTIN_TEMPLATES,
  listCustomTemplates,
  saveCustomTemplate,
  TEMPLATE_VARIABLES,
} from '@/data/notification-templates';

type ChannelKey = 'email' | 'slack';

export function NotificationConfig({ config, onChange }: { config: NConfig; onChange: (next: NConfig) => void }) {
  const [editing, setEditing] = React.useState<ChannelKey | null>(null);

  const setChannel = (key: ChannelKey, patch: Partial<NConfig[ChannelKey]>) =>
    onChange({ ...config, [key]: { ...config[key], ...patch } });

  return (
    <div className="space-y-3">
      <div className="text-caption-strong uppercase tracking-[0.07em] text-text-tertiary">Channels</div>
      {(['email', 'slack'] as const).map((key) => {
        const ch = config[key];
        const Icon = key === 'email' ? MailOutline : ChatOutlined;
        return (
          <div key={key} className="flex items-center gap-3 rounded-md border border-border bg-surface px-3 py-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-subtle text-icon-brand">
              <Icon sx={{ fontSize: 18 }} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-body-sm-strong capitalize text-text-primary">{key}</div>
              <div className="truncate text-caption text-text-secondary">
                {ch.enabled ? ch.template.name || 'No template selected' : 'Off'}
              </div>
            </div>
            <IconButton
              label={`Configure ${key}`}
              icon={<SettingsOutlined />}
              onClick={() => setEditing(key)}
            />
            <Switch
              size="sm"
              checked={ch.enabled}
              onChange={(e) => setChannel(key, { enabled: e.target.checked })}
              inputProps={{ 'aria-label': `Enable ${key}` }}
            />
          </div>
        );
      })}

      {editing && (
        <ChannelEditor
          channel={editing}
          value={config[editing].template}
          onClose={() => setEditing(null)}
          onSave={(template) => {
            setChannel(editing, { template, enabled: true });
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function ChannelEditor({
  channel,
  value,
  onClose,
  onSave,
}: {
  channel: ChannelKey;
  value: NotifTemplate;
  onClose: () => void;
  onSave: (t: NotifTemplate) => void;
}) {
  const [tpl, setTpl] = React.useState<NotifTemplate>(value);
  const [custom, setCustom] = React.useState<NotifTemplate[]>([]);
  const isEmail = channel === 'email';

  React.useEffect(() => {
    setCustom(listCustomTemplates());
  }, []);

  const catalog = [...BUILTIN_TEMPLATES, ...custom];

  const applyTemplate = (id: string) => {
    const t = catalog.find((x) => x.id === id);
    if (t) setTpl({ ...t });
  };

  const insertVar = (token: string) => {
    setTpl((t) => ({ ...t, body: `${t.body}${token}` }));
  };

  return (
    <Modal
      open
      onClose={onClose}
      width={640}
      icon={isEmail ? <MailOutline /> : <ChatOutlined />}
      title={`${isEmail ? 'Email' : 'Slack'} Configuration`}
      footer={
        <>
          <span className="mr-auto">
            <Button
              variant="secondary"
              disabled={!tpl.name.trim()}
              onClick={() => {
                const saved = saveCustomTemplate(tpl);
                setCustom(listCustomTemplates());
                setTpl(saved);
              }}
            >
              Save as Custom Template
            </Button>
          </span>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!tpl.name.trim()} onClick={() => onSave(tpl)}>
            Save
          </Button>
        </>
      }
    >
      <Select
        label="Template"
        options={[
          ...BUILTIN_TEMPLATES.map((t) => ({ value: t.id!, label: t.name })),
          ...custom.map((t) => ({ value: t.id!, label: `${t.name} (custom)` })),
        ]}
        value={catalog.find((t) => t.name === tpl.name)?.id ?? ''}
        placeholder="Select starting template"
        onChange={applyTemplate}
      />

      <Input label="Template Name" required size="sm" value={tpl.name} onChange={(e) => setTpl({ ...tpl, name: e.target.value })} />

      {isEmail && (
        <Input label="Subject" size="sm" value={tpl.subject ?? ''} onChange={(e) => setTpl({ ...tpl, subject: e.target.value })} />
      )}

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-body-sm-strong text-text-primary">Body</span>
          <Menu
            ariaLabel="Insert Variable"
            offset={1}
            items={TEMPLATE_VARIABLES.map((v) => ({ label: v.label, description: v.token, onClick: () => insertVar(v.token) }))}
            trigger={
              <Button variant="secondary" size="sm" startIcon={<DataObjectOutlined />}>
                Insert Variable
              </Button>
            }
          />
        </div>
        <Input aria-label="Body" size="sm" multiline minRows={6} value={tpl.body} onChange={(e) => setTpl({ ...tpl, body: e.target.value })} />
      </div>
    </Modal>
  );
}

export default NotificationConfig;
