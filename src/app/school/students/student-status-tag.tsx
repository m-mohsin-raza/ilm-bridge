import { STATUS_LABEL, type StudentStatus } from "@/lib/student-profile";

const style: Record<StudentStatus, string> = {
  active: "bg-[#e1f7e7] text-[#1b683e]",
  struck_off: "bg-[#feebe9] text-[#b02a2d]",
  left: "bg-[#f1f3f6] text-[#586478]",
};

export function StudentStatusTag({ status }: { status: StudentStatus }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${style[status]}`}>{STATUS_LABEL[status]}</span>;
}
