import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import { PlaceholderPage } from '@/components/product/PlaceholderPage';

export default function EndUserDashboardPage() {
  return (
    <PlaceholderPage
      title="Dashboard"
      subtitle="Summary of current access and open requests."
      icon={<DashboardOutlined sx={{ fontSize: 26 }} />}
      emptyTitle="Your Dashboard Is Being Set Up"
      emptyMessage="Requests, approvals, and the access assigned to you will show up here."
    />
  );
}
