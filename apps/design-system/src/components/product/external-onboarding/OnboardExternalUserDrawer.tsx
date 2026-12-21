"use client";

import * as React from "react";
import PersonAddAlt1Outlined from "@mui/icons-material/PersonAddAlt1Outlined";
import {
  Button,
  DatePicker,
  Drawer,
  FormSection,
  InfoBanner,
  Input,
  Select,
  useToast,
} from "@ds/components";
import PersonOutline from "@mui/icons-material/PersonOutline";
import EventOutlined from "@mui/icons-material/EventOutlined";
import HowToRegOutlined from "@mui/icons-material/HowToRegOutlined";
import ListAltOutlined from "@mui/icons-material/ListAltOutlined";
import { CURRENT_END_USER, formatRequestDate } from "@/data/access-requests";
import {
  addDays,
  onboardableTypes,
  onboardingPeople,
  submitOnboardingRequest,
  type IdentityType,
  type OnboardingRequest,
} from "@/data/external-onboarding";

const today = () => new Date().toISOString().slice(0, 10);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Onboard an external person, in a drawer over the list. The identity type is the first field, a
 * dropdown with each type's description, and the rest of the form follows from it: the type sets
 * the default and latest end date and adds its own details section.
 */
export function OnboardExternalUserDrawer({
  open,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  onSubmitted: (created: OnboardingRequest) => void;
}) {
  const toast = useToast();
  const [types, setTypes] = React.useState<IdentityType[]>([]);
  const [typeId, setTypeId] = React.useState("");
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [sponsorId, setSponsorId] = React.useState("");
  const [justification, setJustification] = React.useState("");
  const [details, setDetails] = React.useState<Record<string, string>>({});
  const [submitted, setSubmitted] = React.useState(false);

  React.useEffect(() => {
    if (open) setTypes(onboardableTypes());
  }, [open]);
  const type = types.find((t) => t.id === typeId);
  // Your own request needs someone else's approval.
  const sponsors = onboardingPeople().filter(
    (p) => p.id !== CURRENT_END_USER.id,
  );

  // Picking a type, or moving the start, sets the end to the type's default length.
  const pickType = (id: string) => {
    setTypeId(id);
    const t = types.find((x) => x.id === id);
    const start = startDate || today();
    if (!startDate) setStartDate(start);
    if (t && !t.permanent) setEndDate(addDays(start, t.defaultDays - 1));
  };
  const moveStart = (day: string) => {
    setStartDate(day);
    if (type && !type.permanent && day)
      setEndDate(addDays(day, type.defaultDays - 1));
  };

  const latestEnd =
    type && !type.permanent && startDate
      ? addDays(startDate, type.maxDays - 1)
      : undefined;
  const errors = {
    type: !type ? "Select an identity type." : undefined,
    firstName: !firstName.trim() ? "Enter a first name." : undefined,
    lastName: !lastName.trim() ? "Enter a last name." : undefined,
    email: !email.trim()
      ? "Enter a work email."
      : !EMAIL.test(email.trim())
        ? "Enter a valid email e.g. name@company.com."
        : undefined,
    startDate: !startDate ? "Pick a start date." : undefined,
    endDate:
      type && !type.permanent
        ? !endDate
          ? "Pick an end date."
          : endDate < startDate
            ? "The end date cannot be before the start date."
            : latestEnd && endDate > latestEnd
              ? `${type.name} access can last up to ${type.maxDays} days.`
              : undefined
        : undefined,
    sponsor: !sponsorId ? "Select a sponsor." : undefined,
    justification: !justification.trim() ? "Enter a justification." : undefined,
    ...Object.fromEntries(
      (type?.fields ?? [])
        .filter((f) => f.required && !details[f.id]?.trim())
        .map((f) => [f.id, `Enter ${f.label}.`]),
    ),
  } as Record<string, string | undefined>;
  const show = (key: string) => (submitted ? errors[key] : undefined);

  const reset = () => {
    setTypeId("");
    setFirstName("");
    setLastName("");
    setEmail("");
    setCompany("");
    setStartDate("");
    setEndDate("");
    setSponsorId("");
    setJustification("");
    setDetails({});
    setSubmitted(false);
  };
  const close = () => {
    reset();
    onClose();
  };

  const submit = () => {
    setSubmitted(true);
    if (Object.values(errors).some(Boolean) || !type) {
      toast.error("Fill in the highlighted fields.");
      return;
    }
    const sponsor = sponsors.find((p) => p.id === sponsorId)!;
    const created = submitOnboardingRequest({
      typeId: type.id,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      company: company.trim(),
      startDate,
      endDate: type.permanent ? "" : endDate,
      sponsor,
      justification: justification.trim(),
      details: Object.fromEntries(
        Object.entries(details)
          .map(([k, v]) => [k, v.trim()])
          .filter(([, v]) => v),
      ),
    });
    toast.success(`Request sent to ${sponsor.name} for approval.`);
    reset();
    onSubmitted(created);
  };

  const sponsorName = sponsors.find((p) => p.id === sponsorId)?.name;

  return (
    <Drawer
      open={open}
      onClose={close}
      width={640}
      icon={<PersonAddAlt1Outlined />}
      title="Onboard External User"
      subtitle="Their sponsor approves the request before the account is created and access starts."
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button onClick={submit}>Submit for Approval</Button>
        </>
      }
    >
      <Select
        label="Identity Type"
        required
        fullWidth
        placeholder="Select an identity type"
        value={typeId}
        error={show("type")}
        onChange={pickType}
        options={types.map((t) => ({
          value: t.id,
          label: t.name,
          description: t.description || undefined,
        }))}
        hint="The type sets how long their access can last and what else the form asks for."
      />

      {type && (
        <>
          <FormSection
            title="Person"
            icon={<PersonOutline sx={{ fontSize: 18 }} />}
          >
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="First Name"
                required
                placeholder="Enter a first name e.g. Asha"
                value={firstName}
                error={show("firstName")}
                onChange={(e) => setFirstName(e.target.value)}
              />
              <Input
                label="Last Name"
                required
                placeholder="Enter a last name e.g. Verma"
                value={lastName}
                error={show("lastName")}
                onChange={(e) => setLastName(e.target.value)}
              />
              <Input
                label="Work Email"
                required
                placeholder="Enter an email e.g. asha@acme-staffing.com"
                value={email}
                error={show("email")}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                label="Company"
                placeholder="Enter a company e.g. Acme Staffing"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>
          </FormSection>

          <FormSection
            title="Access"
            icon={<EventOutlined sx={{ fontSize: 18 }} />}
          >
            <div className="grid grid-cols-2 gap-4">
              <div>
                <DatePicker
                  label="Start Date"
                  required
                  value={startDate}
                  min={today()}
                  onChange={(d) => moveStart(d)}
                />
                {show("startDate") ? (
                  <p className="mt-1 text-caption text-[var(--ds-color-status-danger-fg)]">
                    {show("startDate")}
                  </p>
                ) : null}
              </div>
              {type.permanent ? (
                <div className="self-end pb-2 text-body-sm text-text-secondary">
                  {type.name} access has no end date.
                </div>
              ) : (
                <div>
                  <DatePicker
                    label="End Date"
                    required
                    value={endDate}
                    min={startDate || today()}
                    max={latestEnd}
                    onChange={(d) => setEndDate(d)}
                  />
                  {show("endDate") ? (
                    <p className="mt-1 text-caption text-[var(--ds-color-status-danger-fg)]">
                      {show("endDate")}
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          </FormSection>

          <FormSection
            title="Sponsor and Justification"
            icon={<HowToRegOutlined sx={{ fontSize: 18 }} />}
          >
            <div className="flex flex-col gap-4">
              <Select
                label="Sponsor"
                required
                fullWidth
                searchable
                searchPlaceholder="Search people"
                placeholder="Select a sponsor"
                value={sponsorId}
                error={show("sponsor")}
                onChange={setSponsorId}
                options={sponsors.map((p) => ({
                  value: p.id,
                  label: p.name,
                  description: p.title,
                }))}
                hint="The sponsor approves this request and is responsible for the person while they have access. You cannot sponsor your own request."
              />
              <Input
                label="Justification"
                required
                multiline
                minRows={3}
                placeholder="Describe why they need access e.g. The Q1 data migration project needs two more engineers"
                value={justification}
                error={show("justification")}
                onChange={(e) => setJustification(e.target.value)}
              />
            </div>
          </FormSection>

          {type.fields.length > 0 && (
            <FormSection
              title={`${type.name} Details`}
              icon={<ListAltOutlined sx={{ fontSize: 18 }} />}
            >
              <div className="grid grid-cols-2 gap-4">
                {type.fields.map((f) => (
                  <Input
                    key={f.id}
                    label={f.label}
                    required={f.required}
                    placeholder={
                      f.example
                        ? `Enter ${f.label} ${f.example}`
                        : `Enter ${f.label}`
                    }
                    value={details[f.id] ?? ""}
                    error={show(f.id)}
                    onChange={(e) =>
                      setDetails((d) => ({ ...d, [f.id]: e.target.value }))
                    }
                  />
                ))}
              </div>
            </FormSection>
          )}

          <InfoBanner
            title="What Happens Next"
            layout="stacked"
            description={`${firstName.trim() || "The person"} is added as inactive, with no access yet. ${
              sponsorName ?? "The sponsor"
            } approves or rejects the request, and may change the end date. Once approved, access starts on ${
              startDate ? formatRequestDate(startDate) : "the start date"
            }.`}
          />
        </>
      )}
    </Drawer>
  );
}
