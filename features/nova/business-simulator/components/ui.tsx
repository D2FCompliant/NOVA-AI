"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CircleHelp, X } from "lucide-react";
import { clsx } from "clsx";
import { Button } from "@/components/ui/button";

export { Button };

export function Panel({ title, description, actions, children, className }: {
  title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string;
}) {
  return <section className={clsx("panel", className)}>
    {(title || actions) && <div className="panel-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{actions}</div>}
    {children}
  </section>;
}

export function Num({ label, value, onChange, min = 0, max = 1e12, step = "any", placeholder, hint }: {
  label: string; value: number | null; onChange: (value: number | null) => void;
  min?: number; max?: number; step?: number | "any"; placeholder?: string; hint?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <label className="field"><span>{label}{hint && <Info text={hint} />}</span>
    <input type="number" value={draft ?? value ?? ""} min={min} max={max} step={step} placeholder={placeholder}
      onChange={event => {
        const field = event.currentTarget;
        const number = field.valueAsNumber;
        setDraft(field.value);
        if (field.validity.badInput) return;
        if (field.value === "") onChange(null);
        else if (Number.isFinite(number) && number >= min && number <= max && (step !== 1 || Number.isInteger(number))) onChange(number);
      }}
      onBlur={event => {
        const number = event.currentTarget.valueAsNumber;
        if (Number.isFinite(number)) {
          const bounded = Math.max(min, Math.min(max, number));
          onChange(step === 1 ? Math.round(bounded) : bounded);
        }
        setDraft(null);
      }} />
  </label>;
}

export function Text({ label, value, onChange, type = "text", max = 120 }: {
  label: string; value: string; onChange: (value: string) => void; type?: "text" | "date" | "url"; max?: number;
}) {
  const [draft, setDraft] = useState(value);
  const [previous, setPrevious] = useState(value);
  if (previous !== value) { setPrevious(value); setDraft(value); }
  function commit(next: string) {
    if (type === "url" && next && !/^https?:\/\/[^\s]+$/.test(next)) return;
    onChange(next);
  }
  return <label className="field"><span>{label}</span>
    <input type={type} maxLength={max} value={draft} onChange={event => {
      setDraft(event.target.value);
      if (type === "date") commit(event.target.value);
    }} onBlur={() => commit(draft)} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
  </label>;
}

export function Select<T extends string | number>({ label, value, options, onChange, compact = false }: {
  label: string; value: T; options: readonly (readonly [T, string])[];
  onChange: (value: T) => void; compact?: boolean;
}) {
  return <label className={clsx("field", compact && "compact-field")}>
    {!compact && <span>{label}</span>}
    <select aria-label={label} value={value} onChange={event => {
      const option = options.find(([id]) => String(id) === event.target.value);
      if (option) onChange(option[0]);
    }}>{options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>
  </label>;
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <label className="toggle"><input type="checkbox" checked={value} onChange={e => onChange(e.target.checked)} /><span>{label}</span></label>;
}

export function Info({ text }: { text: string }) {
  return <span tabIndex={0} className="help" aria-label={text}><CircleHelp size={13} /><span role="tooltip">{text}</span></span>;
}

export function Modal({ title, close, children, closeLabel }: { title: string; close: () => void; children: ReactNode; closeLabel: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} aria-label={title} className="modal" onCancel={event => { event.preventDefault(); close(); }}>
    <header><h2>{title}</h2><Button variant="ghost" aria-label={closeLabel} onClick={close}><X size={18} /></Button></header>
    <div className="modal-body">{children}</div>
  </dialog>;
}

export function Table({ columns, children }: { columns: string[]; children: ReactNode }) {
  return <div className="table-scroll" tabIndex={0} aria-label={columns.join(", ")} role="region"><table><thead><tr>{columns.map((column, i) => <th key={i}>{column}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
