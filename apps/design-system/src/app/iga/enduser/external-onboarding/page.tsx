"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import PersonAddAlt1Outlined from "@mui/icons-material/PersonAddAlt1Outlined";
import {
  Button,
  DirectoryListPage,
  IdentityCell,
  Tabs,
  type Column,
  type FilterGroup,
  type FilterSelection,
} from "@ds/components";
import { useSetBreadcrumbs } from "@/lib/breadcrumb";
import { formatRequestDate } from "@/data/access-requests";
import {
  fullName,
  listIdentityTypes,
  listOnboardingRequests,
  onboardableTypes,
  type OnboardingRequest,
  type OnboardingStatus,
} from "@/data/external-onboarding";
import {
  IdentityTypeChip,
  ONBOARDING_LIST,
  ONBOARDING_STATUS_META,
  OnboardingStatusChip,
} from "@/components/product/external-onboarding/labels";
import { OnboardExternalUserDrawer } from "@/components/product/external-onboarding/OnboardExternalUserDrawer";

type Tab = "all" | "pending" | "active" | "closed";
const TAB_STATUSES: Record<Tab, OnboardingStatus[] | null> = {
  all: null,
  pending: ["pending"],
  active: ["active"],
  closed: ["rejected", "withdrawn"],
};

export default function ExternalOnboardingPage() {
  const router = useRouter();
  useSetBreadcrumbs([{ label: "External Onboarding" }]);
  const [rows, setRows] = React.useState<OnboardingRequest[]>([]);
  const [typeNames, setTypeNames] = React.useState<Record<string, string>>({});
  const [canOnboard, setCanOnboard] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  const [tab, setTab] = React.useState<Tab>("all");
  const [adding, setAdding] = React.useState(false);

  React.useEffect(() => {
    setRows(listOnboardingRequests());
    setTypeNames(
      Object.fromEntries(listIdentityTypes().map((t) => [t.id, t.name])),
    );
    setCanOnboard(onboardableTypes().length > 0);
    setLoaded(true);
  }, []);

  const typeName = (r: OnboardingRequest) =>
    typeNames[r.typeId] ?? "Removed Type";
  const inTab = (t: Tab) => (r: OnboardingRequest) =>
    !TAB_STATUSES[t] || TAB_STATUSES[t]!.includes(r.status);
  const shown = rows.filter(inTab(tab));

  const columns: Column<OnboardingRequest>[] = [
    {
      id: "name",
      header: "Person",
      sortable: true,
      value: (r) => fullName(r),
      render: (r) => <IdentityCell name={fullName(r)} email={r.email} />,
    },
    {
      id: "type",
      header: "Identity Type",
      sortable: true,
      value: (r) => typeName(r),
      render: (r) => <IdentityTypeChip name={typeName(r)} />,
    },
    {
      id: "sponsor",
      header: "Sponsor",
      sortable: true,
      value: (r) => r.sponsor.name,
      render: (r) => <IdentityCell name={r.sponsor.name} />,
    },
    {
      id: "access",
      header: "Access Ends",
      sortable: true,
      value: (r) => r.endDate,
      render: (r) => (
        <span className="whitespace-nowrap text-text-secondary">
          {formatRequestDate(r.endDate)}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      sortable: true,
      value: (r) => r.status,
      render: (r) => <OnboardingStatusChip status={r.status} />,
    },
    {
      id: "submitted",
      header: "Submitted On",
      sortable: true,
      value: (r) => r.submittedAt,
      render: (r) => (
        <span className="whitespace-nowrap text-text-secondary">
          {formatRequestDate(r.submittedAt)}
        </span>
      ),
    },
  ];

  const filterGroups: FilterGroup[] = [
    {
      id: "type",
      label: "Identity Type",
      options: [...new Set(shown.map((r) => r.typeId))].map((id) => ({
        id,
        label: typeNames[id] ?? "Removed Type",
      })),
    },
    {
      id: "status",
      label: "Status",
      options: [...new Set(shown.map((r) => r.status))].map((s) => ({
        id: s,
        label: ONBOARDING_STATUS_META[s].label,
      })),
    },
  ];
  const filterMatches = (r: OnboardingRequest, sel: FilterSelection) =>
    (!sel.type?.length || sel.type.includes(r.typeId)) &&
    (!sel.status?.length || sel.status.includes(r.status));

  return (
    <>
      <DirectoryListPage<OnboardingRequest>
        key={tab}
        title="External Onboarding"
        description="Bring contractors, vendors and partners in. Their sponsor approves each request before access starts."
        searchPlaceholder="Search by name, email or company e.g. Asha Verma"
        columns={columns}
        rows={loaded ? shown : []}
        summary={
          <Tabs
            aria-label="Onboarding requests by status"
            value={tab}
            onChange={(v) => setTab(v as Tab)}
            items={[
              { value: "all", label: "All", count: rows.length },
              {
                value: "pending",
                label: "Pending Approval",
                count: rows.filter(inTab("pending")).length,
              },
              {
                value: "active",
                label: "Approved",
                count: rows.filter(inTab("active")).length,
              },
              {
                value: "closed",
                label: "Closed",
                count: rows.filter(inTab("closed")).length,
              },
            ]}
          />
        }
        filterGroups={filterGroups}
        filterMatches={filterMatches}
        matches={(r, q) =>
          fullName(r).toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.company.toLowerCase().includes(q)
        }
        onOpen={(id) => router.push(`${ONBOARDING_LIST}/${id}`)}
        emptyTitle={loaded ? "No Onboarding Requests" : "Loading Requests"}
        emptyMessage={
          loaded
            ? canOnboard
              ? "Onboard a contractor, vendor or partner to give them access for a set time."
              : "You cannot onboard external people yet. Ask an administrator to add you as a requester."
            : "Fetching the latest requests…"
        }
        // The tabs only filter the same list, so the action sits with the table, not above the tabs.
        actions={
          canOnboard ? (
            <Button
              startIcon={<PersonAddAlt1Outlined />}
              onClick={() => setAdding(true)}
            >
              Onboard External User
            </Button>
          ) : null
        }
      />
      <OnboardExternalUserDrawer
        open={adding}
        onClose={() => setAdding(false)}
        onSubmitted={(created) => {
          setAdding(false);
          router.push(`${ONBOARDING_LIST}/${created.id}`);
        }}
      />
    </>
  );
}
