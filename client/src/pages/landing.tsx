import { useState, type FormEvent, type ReactNode, type ChangeEvent } from "react";
import { Clock, Zap, ShieldCheck, CalendarClock, ArrowRight } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://hvac-management-api.onrender.com";

const PHONE_DISPLAY = "(561) 577-5327";
const PHONE_TEL = "tel:+15615775327";
const LICENSE = "CAC1822074";

const BLUE = "#125EA6";
const NAVY = "#0F2A55";
const INK = "#0F1B2D";
const BODY = "#33404F";
const MUTED = "#4A5668";
const LINE = "#E3E9F1";
const TINT = "#EEF4FB";

const HERO_PHOTO = { src: "/images/crane-lift.jpg", alt: "New condenser lifted by crane at a condo building" };

const SERVICE_TYPES = [
  "AC Repair",
  "AC Replacement",
  "Maintenance / Tune-Up",
  "Heat Pump",
  "Ductwork / Air Quality",
  "Commercial / Rooftop",
  "Free Evaluation",
  "Other",
];

const TIME_SLOTS = [
  "8:00 AM – 10:00 AM",
  "10:00 AM – 12:00 PM",
  "12:00 PM – 2:00 PM",
  "2:00 PM – 4:00 PM",
  "4:00 PM – 6:00 PM",
];

const TRUST = [
  { Icon: Clock, title: "20+ years", desc: "of experience on every job" },
  { Icon: Zap, title: "Same-day service", desc: "on most repairs" },
  { Icon: ShieldCheck, title: "Licensed & insured", desc: `FL ${LICENSE}` },
  { Icon: CalendarClock, title: "24/7 emergency", desc: "when your AC quits" },
];

const SERVICES = [
  { title: "AC Repair", desc: "Fast diagnostics and an honest fix. No commission-driven upselling." },
  { title: "Installation & Replacement", desc: "New condensers and air handlers, sized right, strapped down and set level to code." },
  { title: "Maintenance & Tune-ups", desc: "Yearly service that keeps Florida systems running and catches problems early." },
  { title: "Mini-Splits & Heat Pumps", desc: "Ductless mini-splits for rooms without ductwork, plus heat pump install, repair and service." },
  { title: "Duct Work & Air Quality", desc: "Duct repair, sealing and cleaning for cleaner, more even air." },
  { title: "Commercial & Rooftop", desc: "Condos, offices and crane-set rooftop equipment, planned for minimal downtime." },
];

const WORK = [
  { src: "/images/crane-wide.jpg", alt: "Crane lifting a new unit to a condo rooftop", caption: "Crane lift to a condo rooftop" },
  { src: "/images/install-blue-house.jpg", alt: "New condenser installed beside a home", caption: "Residential system replacement" },
  { src: "/images/air-handler.jpg", alt: "New air handler installed in a closet", caption: "New air handler, closet install" },
  { src: "/images/install-gray.jpg", alt: "New condenser on a concrete pad", caption: "Condenser changeout" },
  { src: "/images/mini-split-indoor.jpg", alt: "New ductless mini-split head mounted on a bedroom wall", caption: "Ductless mini-split, indoor head" },
  { src: "/images/mini-split-outdoor.jpg", alt: "Mini-split outdoor unit wall-mounted with line set cover and disconnect", caption: "Mini-split outdoor unit, wall-mounted" },
];

const WHY = [
  { title: "Upfront pricing", desc: "You approve the price before we start." },
  { title: "Clean installs", desc: "Leveled, strapped to code, cleaned up after." },
  { title: "Homes & businesses", desc: "Residential, condo and commercial work." },
  { title: "Local crew", desc: "Palm Beach, Broward & Martin counties." },
];

const EMPTY_FORM = {
  name: "",
  phone: "",
  email: "",
  address: "",
  service_type: SERVICE_TYPES[0],
  preferred_date: "",
  preferred_time: TIME_SLOTS[0],
  notes: "",
};

function Eyebrow({ children, color = BLUE }: { children: ReactNode; color?: string }) {
  return <p className="fa-eyebrow" style={{ color }}>{children}</p>;
}

function QuoteForm() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof EMPTY_FORM) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = tomorrow.toISOString().split("T")[0];

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/bookings/public`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setStatus("sent");
      setForm(EMPTY_FORM);
    } catch (err: any) {
      setError(err?.message || "Something went wrong.");
      setStatus("idle");
    }
  };

  if (status === "sent") {
    return (
      <div className="fa-form" role="status" style={{ display: "flex", flexDirection: "column", gap: 14, justifyContent: "center" }}>
        <h3 style={{ margin: 0, fontSize: 26, color: NAVY }}>Thanks — we got your request.</h3>
        <p style={{ margin: 0, fontSize: 17, lineHeight: 1.6, color: BODY }}>
          A licensed tech will call you to confirm a time, usually the same day. If it's an emergency, call us now at{" "}
          <a href={PHONE_TEL} style={{ fontWeight: 700 }}>{PHONE_DISPLAY}</a>.
        </p>
        <button type="button" className="fa-link-btn" onClick={() => setStatus("idle")}>Send another request</button>
      </div>
    );
  }

  return (
    <form className="fa-form fa-form-grid" onSubmit={onSubmit}>
      <label className="fa-field">Name*
        <input required type="text" value={form.name} onChange={set("name")} placeholder="Full name" autoComplete="name" />
      </label>
      <label className="fa-field">Phone*
        <input required type="tel" value={form.phone} onChange={set("phone")} placeholder="(561) 555-0123" autoComplete="tel" />
      </label>
      <label className="fa-field">Email
        <input type="email" value={form.email} onChange={set("email")} placeholder="you@email.com" autoComplete="email" />
      </label>
      <label className="fa-field">Service address*
        <input required type="text" value={form.address} onChange={set("address")} placeholder="Street, city" autoComplete="street-address" />
      </label>
      <label className="fa-field">What do you need?*
        <select required value={form.service_type} onChange={set("service_type")}>
          {SERVICE_TYPES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <div className="fa-field-pair">
        <label className="fa-field">Preferred day*
          <input required type="date" min={minDate} value={form.preferred_date} onChange={set("preferred_date")} />
        </label>
        <label className="fa-field">Time*
          <select required value={form.preferred_time} onChange={set("preferred_time")}>
            {TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
      </div>
      <label className="fa-field fa-span">Details
        <textarea rows={4} value={form.notes} onChange={set("notes")} placeholder="What's happening with your system? Age of unit, any noises, etc." />
      </label>
      {error && (
        <p className="fa-span" role="alert" style={{ margin: 0, color: "#B42318", fontWeight: 600 }}>
          {error} Please try again or call {PHONE_DISPLAY}.
        </p>
      )}
      <div className="fa-span" style={{ display: "flex", flexWrap: "wrap", gap: "12px 20px", alignItems: "center" }}>
        <button type="submit" className="fa-btn fa-btn-blue" disabled={status === "sending"}>
          {status === "sending" ? "SENDING…" : "REQUEST MY FREE QUOTE"}
        </button>
        <span style={{ color: MUTED, fontSize: 14 }}>We usually reply the same day.</span>
      </div>
    </form>
  );
}

export default function LandingPage() {
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:ital,wght@1,700;1,800&display=swap');
        html { scroll-behavior: smooth; }
        body { background: #fff; }
        .fa-page { font-family: 'Barlow', system-ui, sans-serif; color: ${INK}; background: #fff; }
        .fa-page *, .fa-page *::before, .fa-page *::after { box-sizing: border-box; }
        .fa-page a { color: ${BLUE}; }
        .fa-page a:hover { color: ${NAVY}; }
        .fa-wrap { max-width: 1200px; margin: 0 auto; padding-left: 24px; padding-right: 24px; }
        .fa-h { margin: 0; font-family: 'Barlow Condensed', sans-serif; font-style: italic; font-weight: 800; line-height: 1; color: ${NAVY}; }
        .fa-eyebrow { margin: 0; font-weight: 700; letter-spacing: 0.14em; font-size: 14px; }
        .fa-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 14px 24px; border-radius: 6px; font: inherit; font-weight: 700; font-size: 17px; letter-spacing: 0.05em; text-decoration: none; cursor: pointer; border: 2px solid transparent; transition: background .15s, color .15s, border-color .15s; }
        .fa-page a.fa-btn-blue, .fa-btn-blue { background: ${BLUE}; color: #fff; }
        .fa-page a.fa-btn-blue:hover, .fa-btn-blue:hover { background: ${NAVY}; color: #fff; }
        .fa-btn-blue:disabled { opacity: .7; cursor: wait; }
        .fa-page a.fa-btn-white { background: #fff; color: ${NAVY}; }
        .fa-page a.fa-btn-white:hover { background: ${TINT}; color: ${NAVY}; }
        .fa-page a.fa-btn-ghost { border-color: #fff; color: #fff; }
        .fa-page a.fa-btn-ghost:hover { background: rgba(255,255,255,.12); color: #fff; }
        .fa-page a.fa-btn-outline { border-color: ${BLUE}; color: ${BLUE}; }
        .fa-page a.fa-btn-outline:hover { background: ${TINT}; color: ${NAVY}; }
        .fa-nav a.fa-nav-link { color: ${INK}; text-decoration: none; font-weight: 600; }
        .fa-nav a.fa-nav-link:hover { color: ${BLUE}; }
        .fa-hero { display: flex; flex-wrap: wrap; }
        .fa-hero-photo { flex: 1 1 560px; min-width: 0; min-height: 520px; background: ${LINE}; }
        .fa-hero-photo img { width: 100%; height: 100%; min-height: 520px; object-fit: cover; display: block; }
        .fa-hero-panel { flex: 1 1 420px; min-width: 0; background: ${BLUE}; color: #fff; padding: 56px 48px; display: flex; flex-direction: column; justify-content: center; gap: 22px; }
        .fa-trust { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); border: 1px solid ${LINE}; border-top: 0; }
        .fa-trust > div { padding: 22px 24px; display: flex; gap: 14px; align-items: center; border-right: 1px solid ${LINE}; }
        .fa-trust > div:last-child { border-right: 0; }
        .fa-form { flex: 1 1 560px; min-width: 0; background: #fff; border: 1px solid #D6E1EE; border-radius: 10px; padding: 32px; }
        .fa-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
        .fa-span { grid-column: 1 / -1; }
        .fa-field-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .fa-field { display: flex; flex-direction: column; gap: 6px; font-weight: 600; font-size: 15px; color: ${INK}; }
        .fa-field input, .fa-field select, .fa-field textarea { font: inherit; font-weight: 400; color: ${INK}; padding: 11px 14px; border: 1px solid #B9C6D6; border-radius: 6px; min-height: 46px; background: #fff; width: 100%; }
        .fa-field textarea { resize: vertical; }
        .fa-field input:focus, .fa-field select:focus, .fa-field textarea:focus { outline: 2px solid ${BLUE}; outline-offset: 1px; border-color: ${BLUE}; }
        .fa-field input::placeholder, .fa-field textarea::placeholder { color: #6B7685; }
        .fa-link-btn { align-self: flex-start; background: none; border: 0; padding: 0; font: inherit; font-weight: 700; color: ${BLUE}; cursor: pointer; text-decoration: underline; min-height: 44px; }
        .fa-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px; }
        .fa-card { border: 1px solid ${LINE}; border-radius: 10px; padding: 28px; display: flex; flex-direction: column; gap: 10px; }
        .fa-gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
        .fa-gallery img { width: 100%; height: 340px; object-fit: cover; border-radius: 8px; display: block; }
        .fa-why-grid { flex: 1 1 460px; min-width: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
        @media (max-width: 640px) {
          .fa-hero-photo, .fa-hero-photo img { min-height: 300px; }
          .fa-hero-panel { padding: 36px 24px; }
          .fa-hero-panel h1 { font-size: 44px !important; }
          .fa-h2 { font-size: 38px !important; }
          .fa-form { padding: 22px; }
          .fa-form-grid, .fa-why-grid { grid-template-columns: minmax(0, 1fr); }
          .fa-trust > div { border-right: 0; border-bottom: 1px solid ${LINE}; }
          .fa-trust > div:last-child { border-bottom: 0; }
        }
      `}</style>

      <div className="fa-page">
        {/* License bar */}
        <div style={{ background: NAVY, color: "#fff", fontSize: 14, fontWeight: 500, letterSpacing: "0.04em" }}>
          <div className="fa-wrap" style={{ paddingTop: 10, paddingBottom: 10, display: "flex", flexWrap: "wrap", gap: "8px 24px", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 20px" }}>
              <span>FL LIC. {LICENSE}</span>
              <span style={{ opacity: 0.85 }}>Licensed &amp; Insured</span>
              <span style={{ opacity: 0.85 }}>Family-owned</span>
              <span style={{ opacity: 0.85 }}>24/7 Emergency Service</span>
            </div>
            <a href={PHONE_TEL} style={{ color: "#fff", textDecoration: "none", fontWeight: 700 }}>{PHONE_DISPLAY}</a>
          </div>
        </div>

        {/* Header */}
        <header style={{ borderBottom: `1px solid ${LINE}`, background: "#fff" }}>
          <div className="fa-wrap" style={{ paddingTop: 16, paddingBottom: 16, display: "flex", flexWrap: "wrap", gap: "16px 32px", alignItems: "center", justifyContent: "space-between" }}>
            <a href="#top" aria-label="Ferdair HVAC home" style={{ display: "flex", alignItems: "center" }}>
              <img src="/images/ferdair-logo-wide.png" alt="Ferdair LLC" style={{ height: 46, width: "auto", display: "block" }} />
            </a>
            <nav aria-label="Main" className="fa-nav" style={{ display: "flex", flexWrap: "wrap", gap: "8px 28px", alignItems: "center", fontSize: 16 }}>
              <a className="fa-nav-link" href="#services">Services</a>
              <a className="fa-nav-link" href="#work">Our Work</a>
              <a className="fa-nav-link" href="#about">About</a>
              <a className="fa-nav-link" href="#quote">Free Quote</a>
              <a className="fa-btn fa-btn-blue" href={PHONE_TEL} style={{ fontSize: 16, padding: "10px 20px", minHeight: 44 }}>Call Now</a>
            </nav>
          </div>
        </header>

        <main>
          {/* Hero */}
          <section id="top">
            <div className="fa-wrap" style={{ paddingTop: 32 }}>
              <div className="fa-hero">
                <div className="fa-hero-photo">
                  <img src={HERO_PHOTO.src} alt={HERO_PHOTO.alt} />
                </div>
                <div className="fa-hero-panel">
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 700, letterSpacing: "0.16em" }}>LICENSED • INSURED • FAMILY-OWNED</p>
                  <h1 style={{ margin: 0, fontFamily: "'Barlow Condensed', sans-serif", fontStyle: "italic", fontWeight: 800, fontSize: 60, lineHeight: 0.98, letterSpacing: "-0.01em", color: "#fff" }}>
                    AC repair &amp; installation, done right the first time.
                  </h1>
                  <p style={{ margin: 0, fontSize: 15, fontWeight: 700, letterSpacing: "0.08em", color: "#CFE0F3" }}>FLORIDA LICENSE {LICENSE}</p>
                  <p style={{ margin: 0, fontSize: 18, lineHeight: 1.55, color: "#EAF2FB" }}>
                    Repairs, replacements, heat pumps, duct work and maintenance for homes and businesses across Palm Beach, Broward and Martin counties. Upfront price before we start.
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 6 }}>
                    <a className="fa-btn fa-btn-white" href={PHONE_TEL}>CALL {PHONE_DISPLAY}</a>
                    <a className="fa-btn fa-btn-ghost" href="#quote">GET A FREE QUOTE</a>
                  </div>
                </div>
              </div>
              <div className="fa-trust">
                {TRUST.map(({ Icon, title, desc }) => (
                  <div key={title}>
                    <Icon size={28} color={BLUE} strokeWidth={2} aria-hidden="true" />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 17 }}>{title}</div>
                      <div style={{ color: MUTED, fontSize: 15 }}>{desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Quote form */}
          <section id="quote" style={{ background: TINT, marginTop: 72, scrollMarginTop: 16 }}>
            <div className="fa-wrap" style={{ paddingTop: 72, paddingBottom: 72, display: "flex", flexWrap: "wrap", gap: 48, alignItems: "flex-start" }}>
              <div style={{ flex: "1 1 340px", minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
                <Eyebrow>FREE QUOTE</Eyebrow>
                <h2 className="fa-h fa-h2" style={{ fontSize: 48 }}>Tell us what's going on. We'll call you back.</h2>
                <p style={{ margin: 0, fontSize: 18, lineHeight: 1.6, color: BODY }}>
                  Send your info and a licensed tech will reach out to confirm a time. Need help right now? Call us — we answer 24/7 for emergencies.
                </p>
                <a href={PHONE_TEL} style={{ color: NAVY, fontWeight: 700, fontSize: 26, textDecoration: "none", marginTop: 8 }}>{PHONE_DISPLAY}</a>
                <p style={{ margin: 0, color: MUTED, fontSize: 15 }}>451 Oleander Rd, Lantana, FL 33462</p>
              </div>
              <QuoteForm />
            </div>
          </section>

          {/* Services */}
          <section id="services">
            <div className="fa-wrap" style={{ paddingTop: 88, paddingBottom: 24 }}>
              <Eyebrow>WHAT WE DO</Eyebrow>
              <h2 className="fa-h fa-h2" style={{ fontSize: 48, margin: "10px 0 40px" }}>Full-service HVAC, homes and businesses.</h2>
              <div className="fa-cards">
                {SERVICES.map((s) => (
                  <div key={s.title} className="fa-card">
                    <h3 style={{ margin: 0, fontSize: 21, fontWeight: 700, color: NAVY }}>{s.title}</h3>
                    <p style={{ margin: 0, color: BODY, lineHeight: 1.6 }}>{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Recent work */}
          <section id="work">
            <div className="fa-wrap" style={{ paddingTop: 72, paddingBottom: 72 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "12px 24px", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 32 }}>
                <div>
                  <Eyebrow>RECENT WORK</Eyebrow>
                  <h2 className="fa-h fa-h2" style={{ fontSize: 48, marginTop: 10 }}>Real jobs. Real crew.</h2>
                </div>
                <a href="#quote" style={{ fontWeight: 700, fontSize: 17, display: "inline-flex", alignItems: "center", gap: 6 }}>
                  Start your project <ArrowRight size={18} aria-hidden="true" />
                </a>
              </div>
              <div className="fa-gallery">
                {WORK.map((w) => (
                  <figure key={w.src} style={{ margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
                    <img src={w.src} alt={w.alt} loading="lazy" />
                    <figcaption style={{ fontWeight: 600, color: BODY }}>{w.caption}</figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>

          {/* Why Ferdair */}
          <section id="about" style={{ background: NAVY, color: "#fff" }}>
            <div className="fa-wrap" style={{ paddingTop: 80, paddingBottom: 80, display: "flex", flexWrap: "wrap", gap: 48, alignItems: "center" }}>
              <div style={{ flex: "1 1 460px", minWidth: 0, display: "flex", flexDirection: "column", gap: 18 }}>
                <Eyebrow color="#9CC1E8">WHY FERDAIR</Eyebrow>
                <h2 className="fa-h fa-h2" style={{ fontSize: 48, color: "#fff" }}>The HVAC company that actually calls back.</h2>
                <p style={{ margin: 0, fontSize: 18, lineHeight: 1.65, color: "#DCE7F4" }}>
                  We're a family-owned company based in Lantana with 20+ years of experience. Every job gets honest diagnostics and a straightforward price before we start — no runaround, no pressure.
                </p>
              </div>
              <div className="fa-why-grid">
                {WHY.map((w) => (
                  <div key={w.title} style={{ background: "#16376B", borderRadius: 10, padding: 24 }}>
                    <div style={{ fontWeight: 700, fontSize: 19, marginBottom: 6 }}>{w.title}</div>
                    <div style={{ color: "#DCE7F4", lineHeight: 1.5 }}>{w.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* CTA band */}
          <section>
            <div className="fa-wrap" style={{ paddingTop: 72, paddingBottom: 72, display: "flex", flexWrap: "wrap", gap: 24, justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ flex: "1 1 520px", minWidth: 0 }}>
                <h2 className="fa-h" style={{ fontSize: 40, lineHeight: 1.05, marginBottom: 10 }}>AC out? We're one call away.</h2>
                <p style={{ margin: 0, fontSize: 18, color: BODY }}>
                  Serving Palm Beach, Broward and Martin counties — Lantana, Boynton Beach, Lake Worth, Delray, Boca, Deerfield, Fort Lauderdale, Stuart and more.
                </p>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                <a className="fa-btn fa-btn-blue" href={PHONE_TEL}>CALL {PHONE_DISPLAY}</a>
                <a className="fa-btn fa-btn-outline" href="#quote">FREE QUOTE</a>
              </div>
            </div>
          </section>
        </main>

        <footer style={{ borderTop: `1px solid ${LINE}`, background: "#F7F9FC" }}>
          <div className="fa-wrap" style={{ paddingTop: 36, paddingBottom: 36, display: "flex", flexWrap: "wrap", gap: "16px 40px", justifyContent: "space-between", alignItems: "center", color: MUTED, fontSize: 15 }}>
            <img src="/images/ferdair-logo-wide.png" alt="Ferdair LLC" style={{ height: 34, width: "auto", display: "block" }} />
            <span>451 Oleander Rd, Lantana, FL 33462</span>
            <span>FL License {LICENSE} · Licensed &amp; Insured</span>
            <span>© {new Date().getFullYear()} Ferdair LLC</span>
          </div>
        </footer>
      </div>
    </>
  );
}
