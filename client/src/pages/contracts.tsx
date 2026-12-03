import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CalendarCheck,
  CalendarClock,
  Check,
  Download,
  FileSignature,
  FileText,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Trash2,
  Upload,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { SignaturePad } from "@/components/SignaturePad";
import { ContractTerms } from "@/components/ContractTerms";
import {
  CONTRACT_STATUSES,
  MAX_UPLOAD_BYTES,
  VISITS_PER_YEAR_OPTIONS,
  capitalize,
  contractStatusColors,
  downloadContractDocument,
  downloadContractPdf,
  formatDate,
  formatMoney,
  formatTime,
  isContractQuery,
  readFileAsDataURL,
  todayISO,
  visitStatusColors,
  type Contract,
  type ContractStatus,
  type ContractTemplate,
  type ContractVisit,
} from "@/lib/contracts";
import type { Customer } from "@shared/schema";

// ─── helpers ────────────────────────────────────────────────────────────────

function refreshContracts(alsoAppointments = false) {
  queryClient.invalidateQueries({ predicate: (q) => isContractQuery(q.queryKey) });
  if (alsoAppointments) queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
}

function ColorBadge({ label, color }: { label: string; color: string }) {
  return (
    <Badge variant="outline" style={{ background: `${color}1f`, color, border: `1px solid ${color}40` }}>
      {label}
    </Badge>
  );
}

function ContractStatusBadge({ status }: { status: string }) {
  return <ColorBadge label={capitalize(status)} color={contractStatusColors[status] ?? "#64748b"} />;
}

function VisitStatusBadge({ visit }: { visit: ContractVisit }) {
  if (visit.overdue) return <ColorBadge label="Overdue" color={visitStatusColors.overdue} />;
  const label = visit.status === "upcoming" ? "Not booked" : capitalize(visit.status);
  return <ColorBadge label={label} color={visitStatusColors[visit.status] ?? "#64748b"} />;
}

function SignedBadge({ contract }: { contract: Contract }) {
  if (contract.signed_online) return <ColorBadge label="Signed online" color="#22c55e" />;
  if (contract.document_count > 0) return <ColorBadge label="Signed copy on file" color="#22c55e" />;
  return <ColorBadge label="Not signed yet" color="#f59e0b" />;
}

const intervalLabel = (n: number) =>
  VISITS_PER_YEAR_OPTIONS.find((o) => o.value === n)?.label ?? `${n} visits/yr`;

// ─── form ───────────────────────────────────────────────────────────────────

interface ContractFormState {
  customer_id: number;
  title: string;
  service_address: string;
  client_contact: string;
  systems_covered: string;
  visits_per_year: number;
  price_per_visit: string;
  term_months: string;
  start_date: string;
  auto_renew: boolean;
  payment_terms: string;
  owner_signer_name: string;
  owner_signer_title: string;
  owner_signed_date: string;
  include_owner_signature: boolean;
  terms: string;
  notes: string;
  status: ContractStatus;
}

function emptyForm(template?: ContractTemplate): ContractFormState {
  return {
    customer_id: 0,
    title: "HVAC Preventive Maintenance Agreement",
    service_address: "",
    client_contact: "",
    systems_covered: "",
    visits_per_year: 4,
    price_per_visit: "",
    term_months: "12",
    start_date: todayISO(),
    auto_renew: true,
    payment_terms: template?.payment_terms ?? "within fifteen (15) days of the invoice date",
    owner_signer_name: "Ferde Estime",
    owner_signer_title: "Owner",
    owner_signed_date: todayISO(),
    include_owner_signature: true,
    terms: template?.terms ?? "",
    notes: "",
    status: "draft",
  };
}

function formFromContract(c: Contract): ContractFormState {
  return {
    customer_id: c.customer_id,
    title: c.title || "",
    service_address: c.service_address || "",
    client_contact: c.client_contact || "",
    systems_covered: c.systems_covered || "",
    visits_per_year: c.visits_per_year || 4,
    price_per_visit: String(c.price_per_visit ?? ""),
    term_months: String(c.term_months || 12),
    start_date: c.start_date || "",
    auto_renew: c.auto_renew,
    payment_terms: c.payment_terms || "",
    owner_signer_name: c.owner_signer_name || "",
    owner_signer_title: c.owner_signer_title || "",
    owner_signed_date: c.owner_signed_date || "",
    include_owner_signature: c.include_owner_signature,
    terms: c.terms || "",
    notes: c.notes || "",
    status: c.status,
  };
}

// ─── page ───────────────────────────────────────────────────────────────────

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "pending", label: "Draft / Sent" },
  { key: "ended", label: "Ended" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

export default function Contracts() {
  const { toast } = useToast();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Contract | null>(null);
  const [form, setForm] = useState<ContractFormState>(emptyForm());
  const [openId, setOpenId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Contract | null>(null);
  const [scheduling, setScheduling] = useState<ContractVisit | null>(null);
  const [signLink, setSignLink] = useState<{ url: string; contract: Contract } | null>(null);
  const [linkLoading, setLinkLoading] = useState<number | null>(null);

  const { data: contracts, isLoading, isError, refetch } = useQuery<Contract[]>({ queryKey: ["/api/contracts"] });
  const { data: upcoming } = useQuery<ContractVisit[]>({ queryKey: ["/api/contract-visits/upcoming?days=30"] });
  const { data: customers } = useQuery<Customer[]>({ queryKey: ["/api/customers"] });
  const { data: template } = useQuery<ContractTemplate>({ queryKey: ["/api/contracts/template"] });

  const filtered = useMemo(() => {
    const term = search.toLowerCase();
    return (contracts ?? []).filter((c) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "active" && c.status === "active") ||
        (filter === "pending" && (c.status === "draft" || c.status === "sent")) ||
        (filter === "ended" && (c.status === "expired" || c.status === "cancelled"));
      const matchesSearch =
        !term ||
        c.customer_name?.toLowerCase().includes(term) ||
        c.contract_number.toLowerCase().includes(term) ||
        (c.service_address || "").toLowerCase().includes(term);
      return matchesFilter && matchesSearch;
    });
  }, [contracts, filter, search]);

  // ── mutations ──
  const saveMutation = useMutation({
    mutationFn: async (values: ContractFormState) => {
      const payload = {
        ...values,
        price_per_visit: Number(values.price_per_visit || 0),
        term_months: Number(values.term_months || 12),
        start_date: values.start_date || null,
        owner_signed_date: values.owner_signed_date || null,
      };
      if (editing) return apiRequest("PUT", `/api/contracts/${editing.id}`, payload);
      return apiRequest("POST", "/api/contracts", payload);
    },
    onSuccess: (result: any) => {
      refreshContracts();
      setFormOpen(false);
      const id = editing?.id ?? result?.id;
      setEditing(null);
      toast({ description: editing ? "Contract updated" : "Contract created" });
      if (id) setOpenId(id);
    },
    onError: (e: any) => toast({ variant: "destructive", description: e?.message || "Failed to save contract" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/contracts/${id}`),
    onSuccess: () => {
      refreshContracts();
      setDeleting(null);
      setOpenId(null);
      toast({ description: "Contract deleted" });
    },
    onError: (e: any) => toast({ variant: "destructive", description: e?.message || "Failed to delete" }),
  });

  const visitMutation = useMutation({
    mutationFn: ({ visit, status }: { visit: ContractVisit; status: string }) =>
      apiRequest("PUT", `/api/contracts/${visit.contract_id}/visits/${visit.id}`, { status }),
    onSuccess: () => refreshContracts(true),
    onError: (e: any) => toast({ variant: "destructive", description: e?.message || "Failed to update visit" }),
  });

  // ── actions ──
  const openNew = () => {
    setEditing(null);
    setForm(emptyForm(template));
    setFormOpen(true);
  };

  const openEdit = async (c: Contract) => {
    try {
      const full: Contract = await apiRequest("GET", `/api/contracts/${c.id}`);
      setEditing(full);
      setForm(formFromContract(full));
      setFormOpen(true);
    } catch (e: any) {
      toast({ variant: "destructive", description: e?.message || "Failed to load contract" });
    }
  };

  const handleDownload = async (c: Contract) => {
    try {
      await downloadContractPdf(c);
    } catch {
      toast({ variant: "destructive", description: "Could not build the PDF" });
    }
  };

  const handleSignLink = async (c: Contract) => {
    setLinkLoading(c.id);
    try {
      const result: any = await apiRequest("POST", `/api/contracts/${c.id}/signing-token`, {});
      let copied = false;
      try {
        await navigator.clipboard.writeText(result.url);
        copied = true;
      } catch {
        // clipboard unavailable; the dialog lets them copy by hand
      }
      setSignLink({ url: result.url, contract: c });
      refreshContracts();
      if (copied) toast({ description: "Signing link copied" });
    } catch (e: any) {
      toast({ variant: "destructive", description: e?.message || "Failed to create signing link" });
    } finally {
      setLinkLoading(null);
    }
  };

  const set = <K extends keyof ContractFormState>(key: K, value: ContractFormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const annualPreview = Number(form.price_per_visit || 0) * form.visits_per_year;

  // ─── render ───
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Contracts</h1>
          <p className="text-sm text-muted-foreground">
            Maintenance agreements, visit schedules and signed copies.
          </p>
        </div>
        <Button onClick={openNew} data-testid="button-add-contract">
          <Plus className="w-4 h-4 mr-2" />
          New Contract
        </Button>
      </div>

      {/* Visits due soon */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <CalendarClock className="w-5 h-5" />
            Visits due in the next 30 days
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!upcoming ? (
            <Skeleton className="h-16 w-full" />
          ) : upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing due. Visits from active contracts show up here.</p>
          ) : (
            <div className="divide-y">
              {upcoming.map((v) => (
                <div key={v.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{v.customer_name}</div>
                    <div className="text-xs text-muted-foreground">
                      Visit {v.visit_number} of {v.visit_total} · {v.contract_number} · due {formatDate(v.due_date)}
                      {v.status === "scheduled" && v.appointment_date
                        ? ` · booked ${formatDate(v.appointment_date)} ${formatTime(v.appointment_time)}`
                        : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <VisitStatusBadge visit={v} />
                    <Button size="sm" variant="outline" onClick={() => setScheduling(v)}>
                      <CalendarCheck className="w-4 h-4 mr-1" />
                      {v.status === "scheduled" ? "Reschedule" : "Book"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      title="Mark done"
                      onClick={() => visitMutation.mutate({ visit: v, status: "completed" })}
                    >
                      <Check className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Filters + search */}
      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
        <div className="mobile-filter-row !mb-0">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={`mobile-filter-pill ${filter === f.key ? "active" : ""}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Input
          placeholder="Search customer, contract # or address..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="md:w-80"
        />
      </div>

      {/* Contract list */}
      {isError ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-sm text-muted-foreground">Unable to load contracts right now.</p>
            <Button onClick={() => refetch()}>Retry</Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="mobile-card-list">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <FileSignature className="w-10 h-10 mx-auto mb-3 opacity-60" />
          <div className="font-medium">No contracts yet</div>
          <div className="text-sm">Create one for each maintenance customer.</div>
        </div>
      ) : (
        <div className="mobile-card-list md:grid md:grid-cols-2 md:gap-3">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="mobile-card"
              onClick={() => setOpenId(c.id)}
              data-testid={`card-contract-${c.id}`}
            >
              <div className="mobile-card-top">
                <div className="min-w-0">
                  <div className="mobile-card-title truncate">{c.customer_name}</div>
                  <div className="mobile-card-meta">
                    <span className="mobile-card-date">{c.contract_number}</span>
                    <ContractStatusBadge status={c.status} />
                    <SignedBadge contract={c} />
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="mobile-card-amount">{formatMoney(c.price_per_visit)}</div>
                  <div className="text-xs text-muted-foreground">per visit · {formatMoney(c.annual_total)}/yr</div>
                </div>
              </div>
              <div className="mobile-card-desc">
                {c.status === "active" && c.next_visit_date
                  ? `Next visit ${formatDate(c.next_visit_date)}${c.next_visit_status === "scheduled" ? " (booked)" : ""}`
                  : intervalLabel(c.visits_per_year)}
                {c.visits_total ? ` · ${c.visits_completed}/${c.visits_total} visits done` : ""}
                {c.has_overdue_visit ? " · ⚠ overdue visit" : ""}
              </div>
              <div className="mobile-card-actions" onClick={(e) => e.stopPropagation()}>
                <Button size="sm" variant="outline" onClick={() => handleDownload(c)}>
                  <Download className="w-4 h-4 mr-1" /> PDF
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleSignLink(c)}
                  disabled={linkLoading === c.id || c.signed_online}
                  title={c.signed_online ? "Already signed" : "Send a link for the client to sign"}
                >
                  <Link2 className="w-4 h-4 mr-1" /> Sign link
                </Button>
                <Button size="sm" variant="outline" onClick={() => openEdit(c)}>
                  <Pencil className="w-4 h-4 mr-1" /> Edit
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail */}
      {openId !== null && (
        <ContractDetailDialog
          contractId={openId}
          onClose={() => setOpenId(null)}
          onEdit={openEdit}
          onDelete={setDeleting}
          onDownload={handleDownload}
          onSignLink={handleSignLink}
          onSchedule={setScheduling}
        />
      )}

      {/* Create / edit */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.contract_number}` : "New Contract"}</DialogTitle>
            <DialogDescription>
              The PDF and the client's signing page are built from these details.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!form.customer_id) {
                toast({ variant: "destructive", description: "Pick a customer" });
                return;
              }
              saveMutation.mutate(form);
            }}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Customer</Label>
                <Select
                  value={form.customer_id ? String(form.customer_id) : undefined}
                  onValueChange={(value) => {
                    const id = Number(value);
                    const customer = customers?.find((c) => c.id === id);
                    setForm((f) => ({
                      ...f,
                      customer_id: id,
                      service_address: f.service_address || customer?.address || "",
                    }));
                  }}
                >
                  <SelectTrigger><SelectValue placeholder="Select a customer" /></SelectTrigger>
                  <SelectContent>
                    {(customers ?? []).map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Title</Label>
                <Input value={form.title} onChange={(e) => set("title", e.target.value)} />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label>Service address</Label>
                <Input
                  value={form.service_address}
                  onChange={(e) => set("service_address", e.target.value)}
                  placeholder="Where the equipment is"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Client contact (email or phone)</Label>
                <Input value={form.client_contact} onChange={(e) => set("client_contact", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Systems covered</Label>
                <Input
                  value={form.systems_covered}
                  onChange={(e) => set("systems_covered", e.target.value)}
                  placeholder="e.g. 2 split systems"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1.5 col-span-2">
                <Label>How often</Label>
                <Select value={String(form.visits_per_year)} onValueChange={(v) => set("visits_per_year", Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {VISITS_PER_YEAR_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Price per visit</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price_per_visit}
                  onChange={(e) => set("price_per_visit", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Term (months)</Label>
                <Input
                  type="number"
                  min="1"
                  max="60"
                  value={form.term_months}
                  onChange={(e) => set("term_months", e.target.value)}
                />
              </div>
            </div>
            <p className="text-sm text-muted-foreground -mt-2">
              {formatMoney(annualPreview)} per year ({form.visits_per_year} visits)
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Start date (first visit)</Label>
                <Input type="date" value={form.start_date} onChange={(e) => set("start_date", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Payment due</Label>
                <Input value={form.payment_terms} onChange={(e) => set("payment_terms", e.target.value)} />
              </div>
              <label className="flex items-center gap-3 text-sm">
                <Switch checked={form.auto_renew} onCheckedChange={(v) => set("auto_renew", v)} />
                Renews automatically each term
              </label>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => set("status", v as ContractStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CONTRACT_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>{capitalize(s)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="rounded-lg border p-3 space-y-3">
              <div className="text-sm font-medium">Ferdair signature</div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Input
                  placeholder="Printed name"
                  value={form.owner_signer_name}
                  onChange={(e) => set("owner_signer_name", e.target.value)}
                />
                <Input
                  placeholder="Title"
                  value={form.owner_signer_title}
                  onChange={(e) => set("owner_signer_title", e.target.value)}
                />
                <Input
                  type="date"
                  value={form.owner_signed_date}
                  onChange={(e) => set("owner_signed_date", e.target.value)}
                />
              </div>
              <label className="flex items-center gap-3 text-sm">
                <Switch
                  checked={form.include_owner_signature}
                  onCheckedChange={(v) => set("include_owner_signature", v)}
                />
                Put the saved owner signature (from "My Signature") on the PDF
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Contract terms</Label>
                {template && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => set("terms", template.terms)}>
                    <RotateCcw className="w-3.5 h-3.5 mr-1" /> Standard terms
                  </Button>
                )}
              </div>
              <Textarea
                value={form.terms}
                onChange={(e) => set("terms", e.target.value)}
                className="min-h-[220px] font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground">
                Lines like "3. Price and Payment" become headings, "- " lines become bullets, and **text** is bold.
                Words in braces fill in from the fields above:{" "}
                {(template?.placeholders ?? []).map((p) => `{${p}}`).join(" ")}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Private notes (not on the contract)</Label>
              <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} className="min-h-[60px]" />
            </div>

            <DialogFooter>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving..." : "Save Contract"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Book a visit */}
      {scheduling && <ScheduleVisitDialog visit={scheduling} onClose={() => setScheduling(null)} />}

      {/* Signing link */}
      <Dialog open={!!signLink} onOpenChange={(o) => !o && setSignLink(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Signing link for {signLink?.contract.customer_name}</DialogTitle>
            <DialogDescription>
              The client opens this link, reads the agreement, types their name and signs. It turns active and the
              visit schedule fills in automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <Input readOnly value={signLink?.url || ""} className="text-xs" onFocus={(e) => e.target.select()} />
            <Button
              size="sm"
              onClick={() => {
                if (!signLink) return;
                navigator.clipboard.writeText(signLink.url).catch(() => {});
                toast({ description: "Link copied" });
              }}
            >
              Copy
            </Button>
          </div>
          {signLink && (
            <div className="grid grid-cols-2 gap-2">
              <Button asChild variant="outline">
                <a href={`sms:?&body=${encodeURIComponent(`Here is your Ferdair maintenance agreement to review and sign: ${signLink.url}`)}`}>
                  Text it
                </a>
              </Button>
              <Button asChild variant="outline">
                <a
                  href={`mailto:${/@/.test(signLink.contract.client_contact || "") ? signLink.contract.client_contact : ""}?subject=${encodeURIComponent(
                    "Ferdair HVAC maintenance agreement",
                  )}&body=${encodeURIComponent(
                    `Hi,\n\nHere is the maintenance agreement for ${signLink.contract.customer_name}. You can read it and sign from any phone or computer:\n${signLink.url}\n\nThank you,\nFerdair HVAC`,
                  )}`}
                >
                  Email it
                </a>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {deleting?.contract_number}?</DialogTitle>
            <DialogDescription>
              This removes the contract, its visit schedule and any signed copies stored with it. Appointments
              already booked stay on the calendar. If the client ended the agreement, consider setting it to
              Cancelled instead so you keep the record.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>Keep it</Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── detail dialog ──────────────────────────────────────────────────────────

function ContractDetailDialog({
  contractId,
  onClose,
  onEdit,
  onDelete,
  onDownload,
  onSignLink,
  onSchedule,
}: {
  contractId: number;
  onClose: () => void;
  onEdit: (c: Contract) => void;
  onDelete: (c: Contract) => void;
  onDownload: (c: Contract) => void;
  onSignLink: (c: Contract) => void;
  onSchedule: (v: ContractVisit) => void;
}) {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [showTerms, setShowTerms] = useState(false);
  const [signingInPerson, setSigningInPerson] = useState(false);
  const [signer, setSigner] = useState({ name: "", title: "" });
  const [uploading, setUploading] = useState(false);

  const { data: c, isLoading } = useQuery<Contract>({ queryKey: [`/api/contracts/${contractId}`] });

  const statusMutation = useMutation({
    mutationFn: (status: string) => apiRequest("PUT", `/api/contracts/${contractId}`, { status }),
    onSuccess: (_r, status) => {
      refreshContracts();
      if (status === "active") toast({ description: "Contract is active. Visit schedule is ready." });
    },
    onError: (e: any) => toast({ variant: "destructive", description: e?.message || "Failed to update status" }),
  });

  const visitMutation = useMutation({
    mutationFn: ({ visit, status }: { visit: ContractVisit; status: string }) =>
      apiRequest("PUT", `/api/contracts/${contractId}/visits/${visit.id}`, { status }),
    onSuccess: () => refreshContracts(true),
    onError: (e: any) => toast({ variant: "destructive", description: e?.message || "Failed to update visit" }),
  });

  const regenerateMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/contracts/${contractId}/visits/generate`, {}),
    onSuccess: (r: any) => {
      refreshContracts();
      toast({ description: r?.message || "Schedule updated" });
    },
    onError: (e: any) => toast({ variant: "destructive", description: e?.message || "Failed to rebuild schedule" }),
  });

  const deleteDocMutation = useMutation({
    mutationFn: (docId: number) => apiRequest("DELETE", `/api/contracts/${contractId}/documents/${docId}`),
    onSuccess: () => refreshContracts(),
  });

  const signMutation = useMutation({
    mutationFn: (signature: string) =>
      apiRequest("POST", `/api/contracts/${contractId}/customer-signature`, {
        signature,
        signer_name: signer.name,
        signer_title: signer.title,
      }),
    onSuccess: () => {
      refreshContracts();
      setSigningInPerson(false);
      toast({ description: "Client signature saved. Contract is active." });
    },
    onError: (e: any) => toast({ variant: "destructive", description: e?.message || "Failed to save signature" }),
  });

  const handleUpload = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      toast({ variant: "destructive", description: "That file is over 10 MB. Try a smaller scan or photo." });
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataURL(file);
      const result: any = await apiRequest("POST", `/api/contracts/${contractId}/documents`, {
        file_data: dataUrl,
        file_name: file.name,
      });
      refreshContracts();
      toast({
        description: result?.activated
          ? "Signed copy saved. Contract is now active and visits are scheduled."
          : "Signed copy saved.",
      });
    } catch (e: any) {
      toast({ variant: "destructive", description: e?.message || "Upload failed" });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        {isLoading || !c ? (
          <div className="space-y-3 py-6">
            <DialogTitle className="sr-only">Loading contract</DialogTitle>
            <DialogDescription className="sr-only">Loading contract details</DialogDescription>
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 flex-wrap">
                {c.customer_name}
                <span className="text-sm font-normal text-muted-foreground">{c.contract_number}</span>
              </DialogTitle>
              <DialogDescription>{c.title}</DialogDescription>
            </DialogHeader>

            {/* Summary */}
            <div className="flex flex-wrap items-center gap-2">
              <Select value={c.status} onValueChange={(v) => statusMutation.mutate(v)}>
                <SelectTrigger className="w-36 h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONTRACT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>{capitalize(s)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <SignedBadge contract={c} />
              <div className="ml-auto flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => onDownload(c)}>
                  <Download className="w-4 h-4 mr-1" /> PDF
                </Button>
                <Button size="sm" variant="outline" onClick={() => onEdit(c)}>
                  <Pencil className="w-4 h-4 mr-1" /> Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onDelete(c)} title="Delete contract">
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div className="rounded-lg bg-muted/50 p-3">
                <div className="text-xs text-muted-foreground">Price</div>
                <div className="font-semibold">{formatMoney(c.price_per_visit)} / visit</div>
                <div className="text-xs text-muted-foreground">{formatMoney(c.annual_total)} per year</div>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <div className="text-xs text-muted-foreground">Visits</div>
                <div className="font-semibold">{intervalLabel(c.visits_per_year)}</div>
                <div className="text-xs text-muted-foreground">
                  {c.visits_total ? `${c.visits_completed} of ${c.visits_total} done` : "Schedule starts when active"}
                </div>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <div className="text-xs text-muted-foreground">Term</div>
                <div className="font-semibold">
                  {c.start_date ? formatDate(c.term_start || c.start_date) : "No start date"}
                </div>
                <div className="text-xs text-muted-foreground">
                  {c.end_date ? `to ${formatDate(c.end_date)}` : `${c.term_months} months`}
                  {c.auto_renew ? " · auto-renews" : ""}
                </div>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <div className="text-xs text-muted-foreground">Client</div>
                <div className="font-semibold truncate" title={c.client_contact || c.customer_phone || ""}>
                  {c.client_contact || c.customer_phone || "—"}
                </div>
                <div className="text-xs text-muted-foreground truncate" title={c.service_address || ""}>
                  {c.service_address || c.customer_address}
                </div>
              </div>
            </div>

            {/* Visit schedule */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Visit schedule</h3>
                {c.status === "active" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => regenerateMutation.mutate()}
                    disabled={regenerateMutation.isPending}
                    title="Rebuild open visits from the start date and frequency (keeps done and booked visits)"
                  >
                    <RefreshCw className="w-4 h-4 mr-1" /> Rebuild
                  </Button>
                )}
              </div>
              {!c.visits?.length ? (
                <p className="text-sm text-muted-foreground rounded-lg border border-dashed p-4">
                  Visits are planned automatically once the contract is active: when the client signs the link, you
                  upload their signed copy, or you set the status to Active.
                </p>
              ) : (
                <div className="rounded-lg border divide-y">
                  {c.visits.map((v) => (
                    <div key={v.id} className="p-3 flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm">
                          Visit {v.visit_number} · due {formatDate(v.due_date)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {v.status === "scheduled" && v.appointment_date
                            ? `Booked ${formatDate(v.appointment_date)} at ${formatTime(v.appointment_time)}${v.technician ? ` · ${v.technician}` : ""}`
                            : v.status === "completed"
                              ? `Done${v.completed_date ? ` ${formatDate(v.completed_date)}` : ""}`
                              : v.status === "skipped"
                                ? "Skipped"
                                : "Not booked yet"}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <VisitStatusBadge visit={{ ...v, contract_id: c.id }} />
                        {(v.status === "upcoming" || v.status === "scheduled") && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => onSchedule({ ...v, customer_name: c.customer_name })}>
                              <CalendarCheck className="w-4 h-4 mr-1" />
                              {v.status === "scheduled" ? "Reschedule" : "Book"}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Mark done"
                              onClick={() => visitMutation.mutate({ visit: v, status: "completed" })}
                            >
                              <Check className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Skip this visit"
                              onClick={() => visitMutation.mutate({ visit: v, status: "skipped" })}
                            >
                              <SkipForward className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                        {(v.status === "completed" || v.status === "skipped") && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Undo (back to not booked)"
                            onClick={() => visitMutation.mutate({ visit: v, status: "upcoming" })}
                          >
                            <RotateCcw className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Signatures + signed copies */}
            <section className="space-y-2">
              <h3 className="font-semibold">Client signature & signed copies</h3>
              {c.signed_online ? (
                <p className="text-sm">
                  Signed online by <strong>{c.customer_signer_name}</strong>
                  {c.customer_signer_title ? ` (${c.customer_signer_title})` : ""} on {formatDate(c.signature_date)}. The
                  PDF includes their signature.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => onSignLink(c)}>
                    <Link2 className="w-4 h-4 mr-1" /> Send signing link
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setSigningInPerson(true)}>
                    <FileSignature className="w-4 h-4 mr-1" /> Sign in person
                  </Button>
                </div>
              )}

              <div className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm text-muted-foreground">
                    Got it back by email or on paper? Upload the signed PDF or a photo of it.
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/pdf,image/*"
                    className="hidden"
                    onChange={(e) => handleUpload(e.target.files?.[0])}
                  />
                  <Button size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                    <Upload className="w-4 h-4 mr-1" /> {uploading ? "Uploading..." : "Upload"}
                  </Button>
                </div>
                {c.documents?.length ? (
                  <div className="divide-y">
                    {c.documents.map((d) => (
                      <div key={d.id} className="py-2 flex items-center gap-2 text-sm">
                        <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                        <span className="flex-1 truncate">{d.file_name}</span>
                        <span className="text-xs text-muted-foreground hidden sm:inline">
                          {d.uploaded_at ? new Date(d.uploaded_at).toLocaleDateString() : ""}
                        </span>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Download"
                          onClick={() =>
                            downloadContractDocument(c.id, d).catch(() =>
                              toast({ variant: "destructive", description: "Download failed" }),
                            )
                          }
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Delete"
                          onClick={() => {
                            if (window.confirm(`Delete ${d.file_name}?`)) deleteDocMutation.mutate(d.id);
                          }}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </section>

            {c.notes && (
              <section className="space-y-1">
                <h3 className="font-semibold">Notes</h3>
                <p className="text-sm whitespace-pre-wrap text-muted-foreground">{c.notes}</p>
              </section>
            )}

            <section>
              <Button variant="ghost" size="sm" className="px-0" onClick={() => setShowTerms((s) => !s)}>
                {showTerms ? "Hide contract text" : "Show contract text"}
              </Button>
              {showTerms && c.terms && (
                <div className="rounded-lg border p-4 mt-2 bg-muted/30">
                  <ContractTerms text={fillPreview(c)} />
                </div>
              )}
            </section>

            {/* In-person signing */}
            <Dialog open={signingInPerson} onOpenChange={setSigningInPerson}>
              <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Client signs in person</DialogTitle>
                  <DialogDescription>
                    Hand the phone to the client. They type their name and sign for {c.customer_name}.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    placeholder="Full name"
                    value={signer.name}
                    onChange={(e) => setSigner((s) => ({ ...s, name: e.target.value }))}
                  />
                  <Input
                    placeholder="Title (optional)"
                    value={signer.title}
                    onChange={(e) => setSigner((s) => ({ ...s, title: e.target.value }))}
                  />
                </div>
                <SignaturePad
                  hint="Sign below to accept the maintenance agreement."
                  saveLabel="Sign agreement"
                  isSaving={signMutation.isPending}
                  onSave={(sig) => {
                    if (!signer.name.trim()) {
                      toast({ variant: "destructive", description: "Type the client's full name first" });
                      return;
                    }
                    signMutation.mutate(sig);
                  }}
                />
              </DialogContent>
            </Dialog>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Fill the {placeholders} for the on-screen preview (the server does the same for the PDF). */
function fillPreview(c: Contract) {
  const values: Record<string, string> = {
    customer_name: c.customer_name || "",
    service_address: c.service_address || c.customer_address || "",
    systems_covered: c.systems_covered || "the air conditioning system(s) serving the premises",
    visits_per_year: String(c.visits_per_year),
    visit_interval_months: String(c.visit_interval_months),
    price_per_visit: Number(c.price_per_visit || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }),
    annual_total: Number(c.annual_total || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }),
    term_months: String(c.term_months),
    payment_terms: c.payment_terms || "within fifteen (15) days of the invoice date",
    renewal_clause: c.auto_renew
      ? "It renews automatically for additional terms of the same length unless either party gives written notice at least thirty (30) days before the end of the current term."
      : "It does not renew automatically.",
  };
  return (c.terms || "").replace(/\{(\w+)\}/g, (m, key) => values[key] ?? m);
}

// ─── book a visit ───────────────────────────────────────────────────────────

function ScheduleVisitDialog({ visit, onClose }: { visit: ContractVisit; onClose: () => void }) {
  const { toast } = useToast();
  const [date, setDate] = useState(visit.appointment_date || visit.due_date);
  const [time, setTime] = useState(() => {
    const t = visit.appointment_time;
    return t && /^\d{2}:\d{2}$/.test(t) ? t : "09:00";
  });
  const [technician, setTechnician] = useState(visit.technician || "");

  const mutation = useMutation({
    mutationFn: () =>
      apiRequest("POST", `/api/contracts/${visit.contract_id}/visits/${visit.id}/schedule`, {
        appointment_date: date,
        appointment_time: time,
        technician,
      }),
    onSuccess: () => {
      refreshContracts(true);
      toast({ description: "Visit booked. It's on the Appointments calendar." });
      onClose();
    },
    onError: (e: any) => toast({ variant: "destructive", description: e?.message || "Failed to book visit" }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Book visit {visit.visit_number}{visit.customer_name ? ` · ${visit.customer_name}` : ""}</DialogTitle>
          <DialogDescription>
            Due {formatDate(visit.due_date)}. This adds it to the Appointments calendar.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Date</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Time</Label>
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <div className="space-y-1.5 col-span-2">
            <Label>Technician</Label>
            <Input value={technician} onChange={(e) => setTechnician(e.target.value)} placeholder="Optional" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !date || !time}>
            {mutation.isPending ? "Booking..." : "Book visit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
