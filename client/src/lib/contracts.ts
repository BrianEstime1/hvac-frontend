import { api } from "@/lib/queryClient";

export type ContractStatus = "draft" | "sent" | "active" | "expired" | "cancelled";
export type VisitStatus = "upcoming" | "scheduled" | "completed" | "skipped";

export interface ContractVisit {
  id: number;
  contract_id: number;
  visit_number: number;
  visit_total: number | null;
  due_date: string;
  status: VisitStatus;
  overdue: boolean;
  appointment_id: number | null;
  appointment_date: string | null;
  appointment_time: string | null;
  technician: string | null;
  completed_date: string | null;
  notes: string | null;
  // Present on /api/contract-visits/upcoming
  contract_number?: string;
  customer_id?: number;
  customer_name?: string;
  service_address?: string;
}

export interface ContractDocument {
  id: number;
  contract_id: number;
  file_name: string;
  mime_type: string;
  uploaded_at: string | null;
}

export interface Contract {
  id: number;
  contract_number: string;
  customer_id: number;
  customer_name: string;
  customer_phone: string | null;
  customer_address: string | null;
  title: string;
  service_address: string | null;
  client_contact: string | null;
  systems_covered: string | null;
  visits_per_year: number;
  visit_interval_months: number;
  price_per_visit: number;
  annual_total: number;
  payment_terms: string | null;
  start_date: string | null;
  term_months: number;
  term_start: string | null;
  end_date: string | null;
  auto_renew: boolean;
  notes: string | null;
  status: ContractStatus;
  owner_signer_name: string | null;
  owner_signer_title: string | null;
  owner_signed_date: string | null;
  include_owner_signature: boolean;
  customer_signer_name: string | null;
  customer_signer_title: string | null;
  signature_date: string | null;
  signed_online: boolean;
  document_count: number;
  created_at: string | null;
  updated_at: string | null;
  terms?: string;
  visits?: ContractVisit[];
  documents?: ContractDocument[];
  visits_completed?: number;
  visits_total?: number;
  next_visit_date?: string | null;
  next_visit_status?: VisitStatus | null;
  has_overdue_visit?: boolean;
}

export interface ContractTemplate {
  terms: string;
  payment_terms: string;
  placeholders: string[];
}

export const CONTRACT_STATUSES: ContractStatus[] = ["draft", "sent", "active", "expired", "cancelled"];

export const VISITS_PER_YEAR_OPTIONS = [
  { value: 1, label: "Once a year" },
  { value: 2, label: "Every 6 months (2/yr)" },
  { value: 3, label: "Every 4 months (3/yr)" },
  { value: 4, label: "Every 3 months (4/yr)" },
  { value: 6, label: "Every 2 months (6/yr)" },
  { value: 12, label: "Monthly (12/yr)" },
];

export const contractStatusColors: Record<string, string> = {
  draft: "#64748b",
  sent: "#3b82f6",
  active: "#22c55e",
  expired: "#f59e0b",
  cancelled: "#ef4444",
};

export const visitStatusColors: Record<string, string> = {
  upcoming: "#64748b",
  scheduled: "#3b82f6",
  completed: "#22c55e",
  skipped: "#94a3b8",
  overdue: "#ef4444",
};

export function capitalize(value: string) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

export function formatMoney(value: number | string | null | undefined) {
  return `$${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Format YYYY-MM-DD without timezone drift (new Date("2027-03-03") is UTC midnight). */
export function formatDate(value?: string | null, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) {
  if (!value) return "";
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return value;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(undefined, opts);
}

export function formatTime(time?: string | null) {
  if (!time) return "";
  const match = time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return time;
  let hours = Number(match[1]);
  const minutes = match[2];
  const meridiem = match[3]?.toUpperCase();
  if (meridiem) return `${hours}:${minutes} ${meridiem}`;
  const suffix = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 === 0 ? 12 : hours % 12;
  return `${hours}:${minutes} ${suffix}`;
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function isContractQuery(queryKey: readonly unknown[]) {
  const first = queryKey[0];
  return typeof first === "string" && first.startsWith("/api/contract");
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function downloadContractPdf(contract: Pick<Contract, "id" | "customer_name">) {
  const res = await api.get(`/api/contracts/${contract.id}/pdf`, { responseType: "blob" });
  const safeName = (contract.customer_name || "client").replace(/[^A-Za-z0-9]+/g, "_");
  saveBlob(res.data as Blob, `Ferdair_Agreement_C-${contract.id}_${safeName}.pdf`);
}

export async function downloadContractDocument(contractId: number, doc: ContractDocument) {
  const res = await api.get(`/api/contracts/${contractId}/documents/${doc.id}`);
  const dataUrl: string = res.data.file_data;
  const blob = await (await fetch(dataUrl)).blob();
  saveBlob(blob, doc.file_name);
}

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
