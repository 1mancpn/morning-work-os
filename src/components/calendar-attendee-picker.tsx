"use client";

import { useEffect, useState } from "react";
import { UserMultiSelect } from "@/components/admin/user-multi-select";

type Employee = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  position: string | null;
};

// Thin wrapper over the shared <UserMultiSelect>: self-fetches employees and stores
// EMAILS (gcal invitee format) via valueKey="email". The dropdown/search/select-all
// UI now comes from the shared component instead of a bespoke combobox.
export function CalendarAttendeePicker({
  value,
  onChange,
}: {
  value: string[];
  onChange: (emails: string[]) => void;
}) {
  const [employees, setEmployees] = useState<Employee[]>([]);

  useEffect(() => {
    fetch("/api/employees")
      .then((r) => r.json())
      .then((j) => setEmployees(j.users ?? []))
      .catch(() => setEmployees([]));
  }, []);

  return (
    <UserMultiSelect
      users={employees}
      value={value}
      onChange={onChange}
      valueKey="email"
      collapsible
      selectAll
      placeholder="เลือกคนเข้าร่วม..."
      emptyLabel="ไม่พบคน"
    />
  );
}
