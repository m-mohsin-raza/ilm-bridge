import { fullDate } from "@/lib/messages";
import type { RequestStatus, StudentRequest } from "@/lib/student-request";

const STATUS: Record<RequestStatus, [string, string]> = {
  pending: ["Waiting", "bg-[#ffeed3] text-[#8d5406]"],
  done: ["Done", "bg-[#e1f7e7] text-[#1b683e]"],
  declined: ["Not accepted", "bg-[#feebe9] text-[#b02a2d]"],
};

export function RequestStatusTag({ status }: { status: RequestStatus }) {
  const [label, colour] = STATUS[status];
  return <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${colour}`}>{label}</span>;
}

/** What the teacher wrote about the student. Empty boxes are left out. */
export function RequestFacts({ request: r }: { request: StudentRequest }) {
  const facts = [
    ["Admission number", r.admissionNo], ["Parent", r.parentName], ["Parent's number", r.parentPhone], ["Roll number", r.rollNo],
    ["Girl or boy", r.gender && r.gender[0].toUpperCase() + r.gender.slice(1)], ["Date of birth", r.dateOfBirth && fullDate(r.dateOfBirth)],
  ].filter(([, value]) => value);
  return (
    <>
      {facts.length > 0 ? <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">{facts.map(([label, value]) => <div key={label}><dt className="text-[#586478]">{label}</dt><dd className="font-medium text-[#131f35]">{value}</dd></div>)}</dl> : null}
      {r.note ? <p dir="auto" className="mt-3 whitespace-pre-line text-[15px] text-[#131f35] [overflow-wrap:anywhere]">{r.note}</p> : null}
    </>
  );
}
