import { Fragment } from "react";

/** Render **bold** spans inside a line of contract text. */
function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

/**
 * Shows contract terms the same way the PDF lays them out:
 * "1. Heading" lines become headings and "- item" lines become bullets.
 */
export function ContractTerms({ text, className = "" }: { text: string; className?: string }) {
  const blocks: JSX.Element[] = [];
  let bullets: string[] = [];

  const flushBullets = () => {
    if (!bullets.length) return;
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="list-disc pl-5 space-y-0.5">
        {bullets.map((b, i) => (
          <li key={i}>{renderInline(b)}</li>
        ))}
      </ul>,
    );
    bullets = [];
  };

  text.split("\n").forEach((raw) => {
    const line = raw.trim();
    if (!line) {
      flushBullets();
      return;
    }
    if (/^[-*•]\s/.test(line)) {
      bullets.push(line.slice(2).trim());
      return;
    }
    flushBullets();
    if (/^\d+\.\s/.test(line)) {
      blocks.push(
        <h3 key={`h-${blocks.length}`} className="font-semibold pt-3">
          {renderInline(line)}
        </h3>,
      );
    } else {
      blocks.push(<p key={`p-${blocks.length}`}>{renderInline(line)}</p>);
    }
  });
  flushBullets();

  return <div className={`space-y-1.5 text-sm leading-relaxed ${className}`}>{blocks}</div>;
}
