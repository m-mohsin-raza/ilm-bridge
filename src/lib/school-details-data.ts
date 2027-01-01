import "server-only";
import { NO_DETAILS, type Manager, type SchoolDetails } from "./school-details";
import { createDb } from "./supabase/server";

// Nothing here checks the login. Only show the details to the public if isPublic is true.

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

export async function readSchoolDetails(): Promise<SchoolDetails> {
  const { data: d, error } = await createDb().from("school_details").select("name, address, phone, head, other_phone, email, website, timings, about, managers, is_public, admissions_open").maybeSingle();
  check("read the school details", error);
  if (!d) return NO_DETAILS;
  return {
    name: d.name, about: d.about ?? "", address: d.address ?? "", timings: d.timings ?? "", phone: d.phone ?? "", otherPhone: d.other_phone ?? "",
    email: d.email ?? "", website: d.website ?? "", head: d.head ?? "", managers: (d.managers ?? []) as Manager[], isPublic: d.is_public, admissionsOpen: d.admissions_open,
  };
}

export async function saveSchoolDetails(s: SchoolDetails): Promise<void> {
  const { error } = await createDb().from("school_details").upsert({
    id: true, name: s.name, about: s.about || null, address: s.address || null, timings: s.timings || null, phone: s.phone || null, other_phone: s.otherPhone || null,
    email: s.email || null, website: s.website || null, head: s.head || null, managers: s.managers, is_public: s.isPublic, admissions_open: s.admissionsOpen,
  });
  check("save the school details", error);
}
