"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cancelFeePayment, giveDiscount, setFeePaid, takePayment } from "@/lib/fee-actions";
import { METHOD_LABEL, rupees, type Fee, type PaymentMethod } from "@/lib/fees";
import { fullDate } from "@/lib/messages";
import { BOX, ErrorText, Field, Select, TEXT_BUTTON } from "../form-parts";
import { useSave } from "../use-save";

/** Payments, receipts and the discount of one fee. */
export function PaymentDialog({ fee, today, close }: { fee: Fee; today: string; close: () => void }) {
  const [typed, setPay] = useState({ amount: null as string | null, paidOn: today, method: "cash" as PaymentMethod });
  const pay = { ...typed, amount: typed.amount ?? String(fee.left) }; // what is left, until another amount is typed
  const [discount, setDiscount] = useState({ amount: fee.discount ? String(fee.discount) : "", note: fee.discountNote });
  const [receipt, setReceipt] = useState<string | null>(null);
  const { error, isPending, save } = useSave();

  function submitPayment(event: FormEvent) {
    event.preventDefault();
    save(() => takePayment(fee.id, pay), "Payment saved", ({ receiptId }) => {
      setReceipt(receiptId);
      setPay({ ...typed, amount: null });
    });
  }
  function submitDiscount(event: FormEvent) {
    event.preventDefault();
    save(() => giveDiscount(fee.id, discount), "Discount saved", () => setPay({ ...typed, amount: null }));
  }

  const facts = [["Full amount", fee.amount], ["Discount", fee.discount], ["Paid", fee.paid], ["Still to pay", fee.left]] as const;
  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen && !isPending) close(); }}>
      <DialogContent className="max-h-[92svh] overflow-y-auto rounded-[16px] bg-white p-5 sm:max-w-[560px] md:p-6">
        <DialogTitle className="text-[20px] font-bold text-[#0c2d6f]">{fee.title}</DialogTitle>
        <DialogDescription className="text-sm text-[#586478]">{fee.studentName}, {fee.className}, roll {fee.rollNo}</DialogDescription>
        <dl className="grid grid-cols-2 gap-3 rounded-[12px] bg-[#f7f9fd] p-4 sm:grid-cols-4">
          {facts.map(([label, value]) => <div key={label}><dt className="text-[13px] text-[#586478]">{label}</dt><dd className="font-semibold text-[#131f35]">Rs {rupees(value)}</dd></div>)}
        </dl>
        {receipt ? <p className="rounded-[10px] bg-[#e1f7e7] p-3 text-[15px] text-[#1b683e]">Payment saved. <Link href={`/school/fees/receipt/${receipt}`} className="font-semibold underline">Open the receipt</Link></p> : null}

        {fee.left > 0 && !fee.paidOn ? (
          <>
            <form onSubmit={submitPayment} noValidate>
              <fieldset disabled={isPending} className="grid min-w-0 gap-4 sm:grid-cols-3">
                <Field id="pay-amount" label="Amount in rupees"><Input id="pay-amount" inputMode="numeric" autoComplete="off" maxLength={10} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} className={BOX} /></Field>
                <Field id="pay-day" label="Paid on"><Input id="pay-day" type="date" max={today} value={pay.paidOn} onChange={(e) => setPay({ ...typed, paidOn: e.target.value })} className={BOX} /></Field>
                <Field id="pay-method" label="How?"><Select id="pay-method" value={pay.method} onChange={(e) => setPay({ ...typed, method: e.target.value as PaymentMethod })}>{Object.entries(METHOD_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select></Field>
              </fieldset>
              <Button type="submit" disabled={isPending} className="mt-4 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Save payment"}</Button>
            </form>
            <details className="border-t border-[#e2e6ee] pt-4">
              <summary className={`cursor-pointer ${TEXT_BUTTON}`}>{fee.discount > 0 ? "Change the discount" : "Give a discount"}</summary>
              <form onSubmit={submitDiscount} noValidate className="mt-3">
                <fieldset disabled={isPending} className="grid min-w-0 gap-4 sm:grid-cols-2">
                  <Field id="discount-amount" label="Discount in rupees"><Input id="discount-amount" inputMode="numeric" autoComplete="off" maxLength={10} placeholder="0" value={discount.amount} onChange={(e) => setDiscount({ ...discount, amount: e.target.value })} className={BOX} /></Field>
                  <Field id="discount-note" label="Reason"><Input id="discount-note" autoComplete="off" maxLength={80} placeholder="Brother studies here" value={discount.note} onChange={(e) => setDiscount({ ...discount, note: e.target.value })} className={BOX} /></Field>
                </fieldset>
                <Button type="submit" variant="outline" disabled={isPending} className="mt-3 h-[42px] rounded-[10px] px-5">Save discount</Button>
              </form>
            </details>
          </>
        ) : null}
        <ErrorText>{error}</ErrorText>

        {fee.payments.length > 0 ? (
          <section>
            <h3 className="text-sm font-medium text-[#131f35]">Payments</h3>
            <ul className="mt-2 divide-y divide-[#e2e6ee] rounded-[10px] border border-[#e2e6ee]">
              {fee.payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2.5 text-sm">
                  <span className={p.cancelled ? "text-[#586478] line-through" : "text-[#131f35]"}>Rs {rupees(p.amount)}, {fullDate(p.paidOn)}, no. {p.receiptNo}</span>
                  <span className="flex gap-4">
                    <Link href={`/school/fees/receipt/${p.id}`} className={TEXT_BUTTON}>Receipt</Link>
                    {p.cancelled ? <span className="text-[#586478]">Cancelled</span> : <button type="button" disabled={isPending} onClick={() => { if (window.confirm(`Cancel receipt ${p.receiptNo}? The amount becomes unpaid again.`)) save(() => cancelFeePayment(p.id), "Payment cancelled", () => { setReceipt(null); setPay({ ...typed, amount: null }); }); }} className="font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Cancel</button>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : fee.paidOn && fee.discount === 0 ? (
          // Marked as paid before receipts existed.
          <p className="text-sm text-[#586478]">Marked as paid on {fullDate(fee.paidOn)}, without a receipt. <button type="button" disabled={isPending} onClick={() => save(() => setFeePaid(fee.id, false), "Marked as not paid", close)} className={TEXT_BUTTON}>Mark as not paid</button></p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
