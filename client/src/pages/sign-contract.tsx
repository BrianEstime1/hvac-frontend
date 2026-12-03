import { useState } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import axios from "axios";
import { SignaturePad } from "@/components/SignaturePad";
import { ContractTerms } from "@/components/ContractTerms";
import { formatDate, formatMoney } from "@/lib/contracts";

const DEFAULT_API_BASE_URL = "https://hvac-management-api.onrender.com";
const apiBase = import.meta.env.VITE_API_BASE_URL?.trim() || DEFAULT_API_BASE_URL;

interface PublicContract {
  contract_number: string;
  title: string;
  customer_name: string;
  service_address: string | null;
  visits_per_year: number;
  price_per_visit: number;
  annual_total: number;
  term_months: number;
  start_date: string | null;
  intro: string;
  terms: string;
  already_signed: boolean;
  signature_date: string | null;
  signer_name: string | null;
}

function errorMessage(err: unknown) {
  if (axios.isAxiosError(err)) return (err.response?.data as any)?.error || err.message;
  return (err as Error)?.message || "Something went wrong. Please try again.";
}

const Footer = () => (
  <p className="text-center text-xs text-gray-400 pb-4">
    FerdAir LLC &middot; LICENSED &amp; INSURED CAC1822074 &middot; 451 Oleander Rd Lantana, FL 33462 &middot;
    561-577-5327
  </p>
);

export default function SignContractPage() {
  const { token } = useParams<{ token: string }>();
  const [signed, setSigned] = useState(false);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [localError, setLocalError] = useState("");

  const { data: contract, isLoading, error } = useQuery<PublicContract>({
    queryKey: ["sign-contract", token],
    queryFn: () => axios.get(`${apiBase}/api/sign-contract/${token}`).then((r) => r.data),
    retry: false,
  });

  const submit = useMutation({
    mutationFn: (signature: string) =>
      axios
        .post(`${apiBase}/api/sign-contract/${token}/signature`, {
          signature,
          signer_name: name.trim(),
          signer_title: title.trim(),
        })
        .then((r) => r.data),
    onSuccess: () => setSigned(true),
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center text-gray-500">Loading agreement&hellip;</div>
      </div>
    );
  }

  if (error || !contract) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="max-w-md w-full text-center space-y-3">
          <div className="text-4xl">&#9888;&#65039;</div>
          <h1 className="text-xl font-bold text-gray-800">Link Not Found</h1>
          <p className="text-gray-500 text-sm">
            This signing link is invalid or no longer active. Please contact FerdAir LLC for a new link.
          </p>
          <p className="text-sm text-gray-400">Phone: 561-577-5327</p>
        </div>
      </div>
    );
  }

  const pdfUrl = `${apiBase}/api/sign-contract/${token}/pdf`;

  if (signed || contract.already_signed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="text-5xl text-green-600">&#10003;</div>
          <h1 className="text-2xl font-bold text-gray-800">Agreement Signed</h1>
          <p className="text-gray-600">
            Thank you{contract.signer_name || name ? `, ${contract.signer_name || name}` : ""}. The maintenance
            agreement for <strong>{contract.customer_name}</strong> is signed
            {contract.signature_date ? ` (${formatDate(contract.signature_date)})` : ""}. FerdAir will reach out to
            book your first visit.
          </p>
          <a href={pdfUrl} target="_blank" rel="noreferrer" className="inline-block text-sm text-blue-600 underline">
            Download a signed copy (PDF)
          </a>
          <p className="text-sm text-gray-400 mt-2">
            FerdAir LLC &middot; 561-577-5327 &middot; ferde.estime@yahoo.com
          </p>
        </div>
      </div>
    );
  }

  const handleSave = (signature: string) => {
    setLocalError("");
    if (!name.trim()) {
      setLocalError("Please type your full name above the signature.");
      return;
    }
    if (!agreed) {
      setLocalError("Please check the box to confirm you have read the agreement.");
      return;
    }
    submit.mutate(signature);
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center space-y-1">
          <img
            src="/ferdair-logo.png"
            alt="FerdAir LLC"
            className="h-16 mx-auto object-contain"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
          <h1 className="text-2xl font-bold text-gray-800">FERDAIR LLC</h1>
          <p className="text-sm text-gray-500">AIR CONDITIONING, HEATING &amp; COOLING</p>
        </div>

        {/* Summary */}
        <div className="bg-white rounded-2xl shadow-sm border p-5 space-y-4">
          <div className="flex justify-between items-start gap-4">
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide">Agreement</p>
              <p className="font-bold text-gray-800 text-lg">{contract.title}</p>
            </div>
            <p className="text-sm text-gray-500 shrink-0">{contract.contract_number}</p>
          </div>
          <div className="border-t pt-3">
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Prepared for</p>
            <p className="font-semibold text-gray-800">{contract.customer_name}</p>
            {contract.service_address && <p className="text-sm text-gray-600">{contract.service_address}</p>}
          </div>
          <div className="border-t pt-3 grid grid-cols-3 gap-3 text-sm">
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide">Visits</p>
              <p className="font-semibold text-gray-800">{contract.visits_per_year} per year</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide">Per visit</p>
              <p className="font-semibold text-gray-800">{formatMoney(contract.price_per_visit)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide">Per year</p>
              <p className="font-semibold text-gray-800">{formatMoney(contract.annual_total)}</p>
            </div>
          </div>
          {contract.start_date && (
            <p className="text-sm text-gray-600 border-t pt-3">
              {contract.term_months}-month term starting {formatDate(contract.start_date)}.
            </p>
          )}
        </div>

        {/* Terms */}
        <div className="bg-white rounded-2xl shadow-sm border p-5 space-y-3 text-gray-700">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-gray-800 text-lg">Terms</h2>
            <a href={pdfUrl} target="_blank" rel="noreferrer" className="text-sm text-blue-600 underline shrink-0">
              View PDF
            </a>
          </div>
          {contract.intro && <p className="text-sm">{contract.intro}</p>}
          <ContractTerms text={contract.terms} className="text-gray-700 [&_h3]:text-gray-900" />
        </div>

        {/* Sign */}
        <div className="bg-white rounded-2xl shadow-sm border p-5 space-y-4">
          <div>
            <h2 className="font-bold text-gray-800 text-lg">Sign the agreement</h2>
            <p className="text-sm text-gray-500 mt-1">
              Signing here is the same as signing on paper. You'll be able to download a signed copy afterwards.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-sm space-y-1">
              <span className="text-gray-600">Full name</span>
              <input
                className="w-full rounded-md border px-3 py-2 text-base"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </label>
            <label className="text-sm space-y-1">
              <span className="text-gray-600">Title (optional)</span>
              <input
                className="w-full rounded-md border px-3 py-2 text-base"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Office Manager"
              />
            </label>
          </div>
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              className="mt-1"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            <span>
              I have read this agreement and I'm authorized to sign it for {contract.customer_name}.
            </span>
          </label>
          <SignaturePad
            hint="Sign with your finger or mouse."
            saveLabel="Sign agreement"
            onSave={handleSave}
            isSaving={submit.isPending}
          />
          {(localError || submit.isError) && (
            <p className="text-sm text-red-500">{localError || errorMessage(submit.error)}</p>
          )}
        </div>

        <Footer />
      </div>
    </div>
  );
}
