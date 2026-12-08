'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { AttachmentTextArea, useToast, type FileAttachment } from '@ds/components';

export default function AttachmentTextAreaDocs() {
  const toast = useToast();
  const [empty, setEmpty] = React.useState('');
  const [emptyFiles, setEmptyFiles] = React.useState<FileAttachment[]>([]);
  const [text, setText] = React.useState('Approved by the finance lead; the email and the change ticket are attached.');
  const [files, setFiles] = React.useState<FileAttachment[]>([
    { id: 'doc-1', name: 'Finance approval.pdf', size: 184_320, mimeType: 'application/pdf', kind: 'pdf', dataUrl: 'data:application/pdf;base64,', addedAt: '2026-12-08T04:00:00.000Z' },
    { id: 'doc-2', name: 'CHG-20431.png', size: 96_256, mimeType: 'image/png', kind: 'image', dataUrl: 'data:image/png;base64,', addedAt: '2026-12-08T04:01:00.000Z' },
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Attachment Text Area"
        description="A reason and its evidence in one field: a fixed-height text box with the files that back it up inside the same outline. A paperclip at the bottom right adds files, and files dropped onto the field are taken too."
      />

      <Section
        title="Empty"
        description="The paperclip sits in the field's bottom row. Drop a file anywhere on the field and the outline turns dashed brand while it is held there."
      >
        <Example label="Nothing attached yet">
          <div className="w-80">
            <AttachmentTextArea
              label="Justification"
              required
              placeholder="Describe why you need access"
              value={empty}
              onChange={setEmpty}
              files={emptyFiles}
              onFilesChange={setEmptyFiles}
              maxFiles={10}
              onReject={(r) => toast.error(r[0]?.message ?? 'Some files were not attached.')}
            />
          </div>
        </Example>
      </Section>

      <Section
        title="With files"
        description="Each file is a card under the text, the same card the reviewer sees: type mark, name and size. A file being read shows a progress bar, then Uploaded, or Failed with Try Again. Select a card to preview it; the kebab has Preview and Download. The strip scrolls sideways so the text box keeps its height. At the limit the paperclip turns off and says why."
      >
        <Example label="Two files attached">
          <div className="w-80">
            <AttachmentTextArea
              label="Justification"
              required
              maxLength={1000}
              value={text}
              onChange={setText}
              files={files}
              onFilesChange={setFiles}
              maxFiles={3}
              onReject={(r) => toast.error(r[0]?.message ?? 'Some files were not attached.')}
            />
          </div>
        </Example>
        <Example label="Read-only">
          <div className="w-80">
            <AttachmentTextArea label="Justification" readOnly value={text} onChange={() => {}} files={files} />
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'value, onChange', type: 'string, (value) => void', description: 'The text.' },
            { name: 'files, onFilesChange', type: 'FileAttachment[], (files) => boolean | void', description: 'The attached files. Return false from onFilesChange when the list could not be saved.' },
            { name: 'rows', type: 'number', default: '4', description: 'Visible lines of text. The box never grows.' },
            { name: 'maxLength', type: 'number', description: 'The most characters taken; a "n / max" count sits on the helper line.' },
            { name: 'kinds, maxBytes, maxFiles', type: '…', default: 'PDF, Word, image · 10 MB · none', description: 'What the field takes. Files outside them go to onReject.' },
            { name: 'onReject', type: '(errors) => void', description: 'Wrong type, over size, over the limit, or unreadable. Show it as a toast.' },
            { name: 'label, ariaLabel, required, placeholder, helperText, error', type: '…', description: 'As on TextArea.' },
            { name: 'disabled, readOnly', type: 'boolean', description: 'Read-only keeps the cards, without remove or the paperclip.' },
            { name: 'attachLabel', type: 'string', default: "'Attach Files'", description: 'Accessible name and tooltip of the paperclip.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Use it where a form asks why and for proof together: a justification, an exception, an extension.',
            'Set maxFiles so the evidence stays a few files an approver will open.',
            'Toast onReject, so a file that was turned away is never dropped in silence.',
          ]}
          donts={[
            'Do not use it where files are the point of the field (an import, a document set); use FileAttachmentField.',
            'Do not pair it with a separate FileAttachmentField for the same files; one list per form.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { AttachmentTextArea } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
