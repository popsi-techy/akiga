import { DocsFrame } from '@/components/docs/DocsFrame';

// The Design System docs shell (ADR-0084): line-art mark, ⌘K search, centred column.
export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return <DocsFrame>{children}</DocsFrame>;
}
