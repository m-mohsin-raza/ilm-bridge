"use client";

import { PageTitle } from "@/components/icon-tile";
import { Wallet } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addFees, alertFees, deleteFees, feeOpenedInWhatsapp } from "@/lib/fee-actions";
import { rupees, type Fee, type FeeForm, type FeesPage } from "@/lib/fees";
import { momentInPakistan, shortDate } from "@/lib/messages";
import { STATUS_LABEL } from "@/lib/student-profile";
import { BOX, ErrorText, Field, Select, TEXT_BUTTON } from "../form-parts";
import { PaymentDialog } from "./payment-dialog";
import { useSave } from "../use-save";

type Show = "unpaid" | "late" | "paid";
type Props = FeesPage & { classes: { id: string; name: string }[]; students: { id: string; name: string; rollNo: number; classId: string }[] };

const STEP = 50; // rows shown at a time
const EMPTY: FeeForm = { classId: "", studentId: "", title: "", amount: "", dueDate: "" };
const people = (n: number) => `${n} ${n === 1 ? "student" : "students"}`;

function AddFee({ classes, students, close }: Pick<Props, "classes" | "students"> & { close: () => void }) {
  const [form, setForm] = useState(EMPTY);
  const { error, isPending, save } = useSave();
  const set = (change: Partial<FeeForm>) => setForm((current) => ({ ...current, ...change }));
  const inClass = students.filter((s) => s.classId === form.classId).sort((a, b) => a.rollNo - b.rollNo);
  const number = form.studentId ? 1 : form.classId ? inClass.length : students.length;

  function submit(event: FormEvent) {
    event.preventDefault();
    save(() => addFees(form), "Fee added", ({ added }) => {
      if (added < number) toast.info(`Added for ${people(added)}. The others already had it.`);
      close();
    });
  }

  return (
    <form onSubmit={submit} className="mt-6 rounded-[16px] border border-[#e2e6ee] bg-[#f7f9fd] p-5 md:p-6">
      <h2 className="text-lg font-semibold text-[#131f35]">Add a fee</h2>
      <p className="mt-1 text-sm text-[#586478]">Parents see an unpaid fee on their own page. Teachers do not see fees.</p>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <Field id="fee-title" label="Name"><Input id="fee-title" required maxLength={60} placeholder="January fee" value={form.title} onChange={(e) => set({ title: e.target.value })} className={BOX} /></Field>
        <Field id="fee-amount" label="Amount in rupees"><Input id="fee-amount" required inputMode="numeric" maxLength={10} placeholder="3000" value={form.amount} onChange={(e) => set({ amount: e.target.value })} className={BOX} /></Field>
        <Field id="fee-due" label="Last date to pay"><Input id="fee-due" required type="date" lang="en-GB" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} className={BOX} /></Field>
        <Field id="fee-class" label="Class">
          <Select id="fee-class" value={form.classId} onChange={(e) => set({ classId: e.target.value, studentId: "" })}>
            <option value="">All classes</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field id="fee-student" label="Student">
          <Select id="fee-student" value={form.studentId} disabled={!form.classId} onChange={(e) => set({ studentId: e.target.value })}>
            <option value="">{form.classId ? "Whole class" : "Everyone"}</option>
            {inClass.map((s) => <option key={s.id} value={s.id}>{s.rollNo}. {s.name}</option>)}
          </Select>
        </Field>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="mt-5 flex gap-3">
        <Button type="submit" disabled={isPending || number === 0} className="h-[46px] rounded-[10px] px-5">{isPending ? "Saving..." : `Add for ${people(number)}`}</Button>
        <Button type="button" variant="outline" disabled={isPending} onClick={close} className="h-[46px] rounded-[10px] px-5">Cancel</Button>
      </div>
    </form>
  );
}

export function FeesView({ fees, today, classes, students }: Props) {
  const [adding, setAdding] = useState(false);
  const [classId, setClassId] = useState("");
  const [title, setTitle] = useState("");
  const [show, setShow] = useState<Show>("unpaid");
  const [shown, setShown] = useState(STEP);
  const { error, isPending, save } = useSave();

  const [openId, setOpenId] = useState<string | null>(null);
  const open = fees.find((f) => f.id === openId);

  const isLate = (fee: Fee) => !fee.paidOn && fee.dueDate < today;
  const titles = [...new Set(fees.map((f) => f.title))];
  const chosen = fees.filter((f) => (!classId || f.classId === classId) && (!title || f.title === title));
  const list = chosen.filter((f) => (show === "paid" ? f.paidOn : show === "late" ? isLate(f) : !f.paidOn));
  const total = (some: Fee[], part: "left" | "paid") => `Rs ${rupees(some.reduce((sum, f) => sum + f[part], 0))}`;
  const toRemind = list.filter((f) => !f.paidOn && f.status === "active");
  const cards = [
    { label: "Not paid", colour: "bg-[#ffeed3]", value: total(chosen, "left") },
    { label: "Late", colour: "bg-[#feebe9]", value: total(chosen.filter(isLate), "left") },
    { label: "Paid", colour: "bg-[#e1f7e7]", value: total(chosen, "paid") },
  ];
  const filter = (change: () => void) => { change(); setShown(STEP); };

  function alertAll() {
    if (!window.confirm(`Send a free phone alert about ${toRemind.length} unpaid ${toRemind.length === 1 ? "fee" : "fees"}? Only parents who turned on alerts get it.`)) return;
    save(() => alertFees(toRemind.map((f) => f.id)), "Phone alerts sent", ({ alerted }) =>
      toast.info(`${alerted} ${alerted === 1 ? "parent" : "parents"} got a phone alert.`));
  }

  function openWhatsapp(fee: Fee) {
    if (!fee.waLink) return;
    window.open(fee.waLink, "_blank", "noopener,noreferrer");
    save(() => feeOpenedInWhatsapp(fee.id), "Opened in WhatsApp");
  }

  function remove(some: Fee[], question: string) {
    if (window.confirm(question)) save(() => deleteFees(some.map((f) => f.id)), "Fee deleted");
  }

  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle icon={Wallet} tone="amber">Fees</PageTitle>
        {!adding && students.length > 0 ? <Button type="button" onClick={() => setAdding(true)} className="h-[46px] rounded-[10px] px-5">Add a fee</Button> : null}
      </div>
      {adding ? <AddFee classes={classes} students={students} close={() => setAdding(false)} /> : null}

      {fees.length === 0 ? <p className="mt-6 rounded-[16px] border border-[#e2e6ee] p-6 text-[15px] text-[#586478]">No fees yet. Add one for a class, and its parents can see it on their page.</p> : (
        <>
          <dl className="mt-6 grid gap-3 sm:grid-cols-3 md:gap-4">
            {cards.map((card) => (
              <div key={card.label} className={`flex items-baseline justify-between gap-3 rounded-[16px] px-5 py-4 sm:block ${card.colour}`}>
                <dt className="text-sm text-[#131f35]">{card.label}</dt>
                <dd className="text-[22px] font-bold leading-tight text-[#0c2d6f] sm:mt-1">{card.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
            <Field id="show" label="Show">
              <Select id="show" value={show} onChange={(e) => filter(() => setShow(e.target.value as Show))}>
                <option value="unpaid">Not paid</option>
                <option value="late">Late</option>
                <option value="paid">Paid</option>
              </Select>
            </Field>
            <Field id="class-filter" label="Class">
              <Select id="class-filter" value={classId} onChange={(e) => filter(() => setClassId(e.target.value))}>
                <option value="">All classes</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <div className="col-span-2 md:col-span-1">
              <Field id="title-filter" label="Fee">
                <Select id="title-filter" value={title} onChange={(e) => filter(() => setTitle(e.target.value))}>
                  <option value="">All fees</option>
                  {titles.map((t) => <option key={t} value={t}>{t}</option>)}
                </Select>
              </Field>
            </div>
          </div>

          <div className="mb-3 mt-5 flex min-h-[42px] flex-wrap items-center justify-between gap-3">
            <p aria-live="polite" className="text-sm text-[#586478]">{list.length} {list.length === 1 ? "fee" : "fees"}</p>
            <div className="flex flex-wrap items-center gap-5">
              {title && show !== "paid" && list.length > 1 ? <button type="button" disabled={isPending} onClick={() => remove(list, `Delete these ${list.length} unpaid fees "${title}"? Paid ones and those with a receipt stay.`)} className="text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Delete these {list.length}</button> : null}
              {toRemind.length > 0 ? <Button type="button" variant="outline" disabled={isPending} onClick={alertAll} className="h-[42px] rounded-[10px] px-5">Send phone alerts</Button> : null}
            </div>
          </div>
          <ErrorText>{error}</ErrorText>

          {list.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] p-6 text-[15px] text-[#586478]">Nothing to show here.</p> : (
            <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee]">
              {list.slice(0, shown).map((fee) => (
                <li key={fee.id} className="grid gap-x-4 gap-y-2 px-5 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#131f35]">{fee.studentName}</p>
                    <p className="text-sm text-[#586478]">{fee.className}, roll {fee.rollNo}{fee.status === "active" ? "" : `, ${STATUS_LABEL[fee.status].toLowerCase()}`}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[15px] text-[#131f35] [overflow-wrap:anywhere]">Rs {rupees(fee.paidOn ? fee.paid : fee.left)}, {fee.title}</p>
                    {!fee.paidOn && fee.left < fee.amount ? <p className="text-sm text-[#586478]">{[fee.paid > 0 ? `Rs ${rupees(fee.paid)} paid` : "", fee.discount > 0 ? `Rs ${rupees(fee.discount)} discount` : ""].filter(Boolean).join(", ")}</p> : null}
                    <p className={`text-sm ${isLate(fee) ? "font-medium text-[#b02a2d]" : "text-[#586478]"}`}>
                      {fee.paidOn ? `Paid on ${shortDate(fee.paidOn)}` : `${isLate(fee) ? "Late, was due" : "Due"} ${shortDate(fee.dueDate)}`}
                      {!fee.paidOn && fee.remindedAt ? <span className="font-normal text-[#586478]">. Reminded {momentInPakistan(fee.remindedAt, "en").day}</span> : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    {fee.paidOn ? <button type="button" disabled={isPending} onClick={() => setOpenId(fee.id)} className={TEXT_BUTTON}>Payments and receipts</button> : (
                      <>
                        {fee.waLink ? <button type="button" disabled={isPending} onClick={() => openWhatsapp(fee)} className={TEXT_BUTTON}>Remind on WhatsApp</button> : null}
                        <button type="button" disabled={isPending} onClick={() => setOpenId(fee.id)} className={TEXT_BUTTON}>Payment or discount</button>
                        {fee.payments.length > 0 ? null : <button type="button" disabled={isPending} onClick={() => remove([fee], `Delete "${fee.title}" of ${fee.studentName}?`)} className="text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Delete</button>}
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {list.length > shown ? <Button type="button" variant="outline" onClick={() => setShown(shown + STEP)} className="mt-4 h-[46px] rounded-[10px] px-5">Show more</Button> : null}
        </>
      )}
      {open ? <PaymentDialog key={open.id} fee={open} today={today} close={() => setOpenId(null)} /> : null}
    </main>
  );
}
