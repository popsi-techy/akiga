import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import { PlaceholderPage } from '@/components/product/PlaceholderPage';

export default function ReviewerDashboardPage() {
  return (
    <PlaceholderPage
      title="Dashboard"
      subtitle="Summary of assigned reviews and pending decisions."
      icon={<DashboardOutlined sx={{ fontSize: 26 }} />}
      emptyTitle="Nothing to Review Yet"
      emptyMessage="When access reviews are assigned to you, they will surface here with what needs your attention first."
    />
  );
}
