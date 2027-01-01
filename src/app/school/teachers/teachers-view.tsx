"use client";

import { PhotoPicker } from "@/components/photo-picker";
import { Avatar } from "@/components/avatar";
import { PageTitle } from "@/components/icon-tile";
import { IdCard } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useWarnBeforeLeaving } from "@/components/use-warn-before-leaving";
import type { School, SchoolTeacher, TeacherForm } from "@/lib/school";
import { addTeacher, changeStaffPhoto, deleteTeacher, editTeacher, newTeacherPassword, setTeacherActive } from "@/lib/school-actions";
import { mobileNumber } from "@/lib/new-student";
import { ABOUT_POSITION, POSITIONS, positionLabel, type Position } from "@/lib/positions";
import { staffRows } from "@/lib/staff";
import { BOX, ErrorText, Field, Select, TEXT_BUTTON } from "../form-parts";
import { useSave } from "../use-save";

type Login = { name: string; email: string; phone: string; password: string; position: Position };

/** What the teacher gets. */
const loginMessage = ({ name, email, password, position }: Login) =>
  `Assalam-o-Alaikum ${name},

Your ilm-Bridge login is ready.

1. Open: ${window.location.origin}/login/${ABOUT_POSITION[position].portal}
2. Email: ${email}
3. First password: ${password}

The first time you log in, you will choose your own password. Please do not share this message.`;

/** The only time the password can be seen. */
function LoginCard({ login, hasClass, onClose }: { login: Login; hasClass: boolean; onClose: () => void }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(loginMessage(login));
      toast.success("Message copied");
    } catch {
      toast.error("It could not be copied. Please write it down.");
    }
  }

  return (
    <section role="status" className="mt-5 rounded-[14px] bg-[#e6efff] p-5">
      <h3 className="font-semibold text-[#131f35]">Send this login to {login.name}</h3>
      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-[15px] text-[#131f35]">
        <dt className="text-[#586478]">Email</dt><dd className="break-all">{login.email}</dd>
        <dt className="text-[#586478]">First password</dt><dd className="font-mono">{login.password}</dd>
      </dl>
      <p className="mt-3 text-sm text-[#586478]">They choose their own password at the first login. You will not see this one again.</p>
      {hasClass || ABOUT_POSITION[login.position].portal === "school" ? null : <p className="mt-2 text-sm font-medium text-[#8d5406]">After you send this, give {login.name} a class or subject on the Classes page. Until then they cannot log in.</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        {/* Without a number, WhatsApp asks which contact to send it to. */}
        <Button type="button" onClick={() => window.open(`https://wa.me/${mobileNumber(login.phone) ?? ""}?text=${encodeURIComponent(loginMessage(login))}`, "_blank", "noopener,noreferrer")} className="h-[42px] rounded-[10px] px-5">Send on WhatsApp</Button>
        <Button type="button" variant="outline" onClick={copy} className="h-[42px] rounded-[10px] px-5">Copy message</Button>
        <Button type="button" variant="outline" onClick={onClose} className="h-[42px] rounded-[10px] px-5">Done</Button>
      </div>
    </section>
  );
}

const EMPTY: TeacherForm = { name: "", email: "", phone: "", position: "teacher", department: "", responsibilities: "", qualification: "", experience: "", joiningDate: "", dateOfBirth: "", emergencyPhone: "", address: "" };

/** The same boxes for a new teacher and for changing one. id keeps the boxes of two teachers apart. */
function TeacherFields({ id, form, onChange, isNew = false }: { id: string; form: TeacherForm; onChange: (form: TeacherForm) => void; isNew?: boolean }) {
  const box = (key: keyof TeacherForm) => ({
    id: `${id}-${key}`,
    autoComplete: "off",
    value: form[key],
    onChange: (event: ChangeEvent<HTMLInputElement>) => onChange({ ...form, [key]: event.target.value }),
    className: BOX,
  });
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field id={`${id}-name`} label="Full name"><Input {...box("name")} maxLength={60} placeholder="Ayesha Khan" /></Field>
      <Field id={`${id}-email`} label={isNew ? "Email (used to log in)" : "Email (cannot be changed)"}><Input {...box("email")} type="email" maxLength={254} placeholder="ayesha@school.example" disabled={!isNew} /></Field>
      <Field id={`${id}-phone`} label="WhatsApp number"><Input {...box("phone")} type="tel" maxLength={20} placeholder="0300 1234567" /></Field>
      <div>
        <Field id={`${id}-position`} label="Position">
          <Select id={`${id}-position`} value={form.position} onChange={(event) => onChange({ ...form, position: event.target.value as Position })}>
            {POSITIONS.map((p) => <option key={p} value={p}>{ABOUT_POSITION[p].label}</option>)}
          </Select>
        </Field>
        <p className="mt-1.5 text-[13px] leading-5 text-[#586478]">{ABOUT_POSITION[form.position].can}</p>
      </div>
      <Field id={`${id}-department`} label="Department (optional)"><Input {...box("department")} maxLength={60} placeholder="Sciences" /></Field>
      <Field id={`${id}-responsibilities`} label="Responsibilities (optional)"><Input {...box("responsibilities")} maxLength={200} placeholder="Exams and the science lab" /></Field>
      <Field id={`${id}-qualification`} label="Qualification (optional)"><Input {...box("qualification")} maxLength={100} placeholder="MSc Mathematics, BEd" /></Field>
      <Field id={`${id}-experience`} label="Experience in years (optional)"><Input {...box("experience")} inputMode="numeric" maxLength={2} placeholder="5" /></Field>
      <Field id={`${id}-joiningDate`} label="Joining date (optional)"><Input {...box("joiningDate")} type="date" /></Field>
      <Field id={`${id}-dateOfBirth`} label="Date of birth (optional)"><Input {...box("dateOfBirth")} type="date" /></Field>
      <Field id={`${id}-emergencyPhone`} label="Emergency number (optional)"><Input {...box("emergencyPhone")} type="tel" maxLength={20} placeholder="0300 7654321" /></Field>
      <Field id={`${id}-address`} label="Address (optional)"><Input {...box("address")} maxLength={200} placeholder="Street, area, city" /></Field>
    </div>
  );
}

/** The details of one person in a popup. teacher is null for a new one. Nothing is saved before the button at the end. */
function StaffDialog({ teacher, onAdded, onClose }: { teacher: SchoolTeacher | null; onAdded?: (login: Login) => void; onClose: () => void }) {
  const [first] = useState<TeacherForm>(teacher ?? EMPTY);
  const [form, setForm] = useState(first);
  const { error, isPending, save } = useSave();
  const changed = form !== first;
  useWarnBeforeLeaving(changed && !isPending);

  function close() {
    if (isPending || (changed && !window.confirm("Close without saving?"))) return;
    onClose();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (teacher) return save(() => editTeacher(teacher.id, form), "Changes saved", onClose);
    save(() => addTeacher(form), "Staff member added", ({ password }) => {
      onAdded?.({ name: form.name.trim(), email: form.email.trim().toLowerCase(), phone: form.phone, position: form.position, password });
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="block max-h-[94svh] overflow-y-auto rounded-[16px] p-5 text-base sm:max-w-[1000px] md:p-7">
        <DialogTitle className="pr-10 text-[22px] font-bold leading-tight text-[#0c2d6f]">{teacher ? `Edit ${teacher.name}` : "Add a staff member"}</DialogTitle>
        <DialogDescription className="mb-5 mt-1.5">{teacher ? "Nothing changes until you save. A new photo is saved at once." : "Only the name, email, WhatsApp number and position are needed."}</DialogDescription>
        {teacher ? <div className="mb-5"><PhotoPicker name={teacher.name} photo={teacher.photo} save={(photo) => changeStaffPhoto(teacher.id, photo)} /></div> : null}
        <form onSubmit={submit} noValidate>
          <fieldset disabled={isPending} className="min-w-0"><TeacherFields id={teacher ? `t-${teacher.id}` : "teacher"} form={form} onChange={setForm} isNew={!teacher} /></fieldset>
          <ErrorText>{error}</ErrorText>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button type="submit" disabled={isPending} className="h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : teacher ? "Save changes" : "Add staff member"}</Button>
            <Button type="button" variant="outline" disabled={isPending} onClick={close} className="h-[46px] rounded-[10px] px-5">Cancel</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** "MSc Mathematics, 5 years of experience, joined in 2024" */
function background({ qualification, experience, joiningDate }: SchoolTeacher): string {
  return [
    qualification,
    experience && `${experience} ${experience === "1" ? "year" : "years"} of experience`,
    joiningDate && `joined in ${joiningDate.slice(0, 4)}`,
  ].filter(Boolean).join(", ");
}

type Asking = "password" | "off" | "delete";

function TeacherRow({ teacher, work, isHidden }: { teacher: SchoolTeacher; work: string[]; isHidden: boolean }) {
  const { error, setError, isPending, save } = useSave();
  const [isEditing, setIsEditing] = useState(false);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [password, setPassword] = useState<string | null>(null);
  const about = background(teacher);

  function ask(next: Asking | null) {
    setError(null);
    setAsking(next);
  }

  function confirm() {
    if (asking === "delete") save(() => deleteTeacher(teacher.id), `${teacher.name} was deleted`);
    else if (asking === "off") save(() => setTeacherActive(teacher.id, false), `${teacher.name} was turned off`, () => setAsking(null));
    else save(async () => ({ ok: true, password: await newTeacherPassword(teacher.id) }), "New password made", (result) => { setPassword(result.password); setAsking(null); });
  }

  return (
    <li hidden={isHidden} className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 gap-4">
          <Avatar name={teacher.name} photo={teacher.photo} className="size-14 bg-[#ffeed3] text-[#8d5406]" />
          <div className="min-w-0">
          <h3 className="font-semibold text-[#131f35]">
            {teacher.name}
            <span className="ml-2 rounded-full bg-[#e6efff] px-2.5 py-1 text-xs font-medium text-[#1448b0]">{positionLabel(teacher.position, teacher.department)}</span>
            {teacher.active ? null : <span className="ml-2 rounded-full bg-[#f1f3f6] px-2 py-1 text-xs font-medium text-[#586478]">Turned off</span>}
          </h3>
          <p className="mt-1 break-all text-sm text-[#586478]">{teacher.email}{teacher.phone ? `, ${teacher.phone}` : ""}</p>
          {about ? <p className="mt-1 text-sm text-[#586478]">{about}</p> : null}
          {teacher.responsibilities ? <p className="mt-1 text-sm text-[#131f35]">Responsible for: {teacher.responsibilities}</p> : null}
          <p className="mt-1 text-sm text-[#131f35]">{work.length > 0 ? work.join(". ") : ABOUT_POSITION[teacher.position].portal === "school" ? "Works in the school portal." : "No class yet. Choose one on the Classes page."}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-5">
          <button type="button" disabled={isPending} onClick={() => { ask(null); setIsEditing(true); }} className={TEXT_BUTTON}>Edit</button>
          <button type="button" disabled={isPending} onClick={() => ask("password")} className={TEXT_BUTTON}>New password</button>
          {teacher.active
            ? <button type="button" disabled={isPending} onClick={() => ask("off")} className="text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Turn off</button>
            : <button type="button" disabled={isPending} onClick={() => save(() => setTeacherActive(teacher.id, true), `${teacher.name} was turned on`)} className={TEXT_BUTTON}>Turn on</button>}
          {work.length === 0 ? <button type="button" disabled={isPending} onClick={() => ask("delete")} className="text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Delete</button> : null}
        </div>
      </div>

      {isEditing ? <StaffDialog teacher={teacher} onClose={() => setIsEditing(false)} /> : null}

      {asking ? (
        <div className="mt-4 rounded-[12px] bg-[#f7f9fd] p-4">
          <p className="text-[15px] text-[#131f35]">
            {asking === "delete"
              ? `Delete ${teacher.name}? Their login stops working for good. Marks and messages they saved stay.`
              : asking === "off"
              ? `Turn off ${teacher.name}? They cannot open the app until you turn them on again. Their classes and records stay.`
              : `Make a new first password for ${teacher.name}? The old one will stop working.`}
          </p>
          <div className="mt-3 flex gap-3">
            <Button type="button" disabled={isPending} onClick={confirm} className="h-[42px] rounded-[10px] px-5">{asking === "delete" ? "Delete staff member" : asking === "off" ? "Turn off" : "Make new password"}</Button>
            <Button type="button" variant="outline" disabled={isPending} onClick={() => ask(null)} className="h-[42px] rounded-[10px] px-5">Cancel</Button>
          </div>
        </div>
      ) : null}
      <ErrorText>{error}</ErrorText>
      {password ? <LoginCard login={{ ...teacher, password }} hasClass={work.length > 0} onClose={() => setPassword(null)} /> : null}
    </li>
  );
}

/** By name, email, position, subject, class or phone. */
function inSearch(teacher: SchoolTeacher, work: string[], search: string): boolean {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  if ([teacher.name, teacher.email, positionLabel(teacher.position, teacher.department), teacher.responsibilities, ...work].some((v) => v.toLowerCase().includes(text))) return true;
  const digits = text.replace(/\D/g, "").replace(/^0+/, "");
  return digits.length >= 3 && /^[\d\s+()-]+$/.test(text) && teacher.phone.replace(/\D/g, "").includes(digits);
}

export function TeachersView({ school, startAdding }: { school: School; startAdding: boolean }) {
  const [isAdding, setIsAdding] = useState(startAdding);
  const [login, setLogin] = useState<Login | null>(null); // of the person who was just added
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState<Position | "">("");
  const staff = staffRows(school).map((row) => ({ work: row.jobs, teacher: school.teachers.find((t) => t.id === row.id)! })); // the principal first, interns last
  const found = staff.filter(({ teacher, work }) => (!position || teacher.position === position) && inSearch(teacher, work, search));
  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle icon={IdCard} tone="amber">Staff</PageTitle>
        <Button type="button" onClick={() => setIsAdding(true)} className="h-[46px] rounded-[10px] px-5">Add staff</Button>
      </div>
      <p className="mt-2 text-sm leading-6 text-[#586478]">Add everyone who works here, from the principal to interns, and send them their login on WhatsApp. Teachers then get a class or subject on the Classes page.</p>
      {isAdding ? <StaffDialog teacher={null} onAdded={setLogin} onClose={() => setIsAdding(false)} /> : null}
      {login ? <LoginCard login={login} hasClass={false} onClose={() => setLogin(null)} /> : null}
      {staff.length === 0 ? <p className="mt-6 text-[15px] text-[#586478]">No staff yet. Press Add staff for the first person.</p> : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]">
            <Field id="staff-search" label="Search"><Input id="staff-search" type="search" autoComplete="off" placeholder="Name, subject, class or phone" value={search} onChange={(e) => setSearch(e.target.value)} className={BOX} /></Field>
            <Field id="staff-position" label="Position">
              <Select id="staff-position" value={position} onChange={(e) => setPosition(e.target.value as Position | "")}>
                <option value="">All positions</option>
                {POSITIONS.filter((p) => staff.some(({ teacher }) => teacher.position === p)).map((p) => <option key={p} value={p}>{ABOUT_POSITION[p].label}</option>)}
              </Select>
            </Field>
          </div>
          <p aria-live="polite" className="mb-3 mt-5 text-sm text-[#586478]">{found.length} {found.length === 1 ? "person" : "people"}</p>
          {found.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] p-6 text-[15px] text-[#586478]">Nobody matches this search.</p> : null}
        </>
      )}
      {/* Everyone stays on the page, so a new password on screen is not lost by searching. */}
      {staff.length > 0 ? (
        <ul className={`divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee] ${found.length === 0 ? "hidden" : ""}`}>
          {staff.map((row) => <TeacherRow key={row.teacher.id} teacher={row.teacher} work={row.work} isHidden={!found.includes(row)} />)}
        </ul>
      ) : null}
    </main>
  );
}
