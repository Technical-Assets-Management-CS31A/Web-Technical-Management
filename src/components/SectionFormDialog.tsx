import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Layers } from "lucide-react";
import type { SectionDto, SectionForm } from "../@types/types";
import { useAllSections, useAllUsers, useCreateSection, useUpdateSection } from "../hooks/userHooks";
import { fullName } from "../lib/utils";
import { showToast } from "./AppToast";
import { Field, FormAlert, FormDialog, FormSection, SelectInput, TextInput, getErrorMessage } from "./form/FormKit";
import { validateRequired } from "./form/validators";
import { currentSchoolYear, isValidSchoolYear } from "./rosterCsv";

// New section (POST /sections) or edit one (PUT /sections/{id}). Sections are unique on code + school year (PRD 7.3).
// There is no delete: students keep pointing at their section.

type Errors = Partial<Record<keyof SectionForm, string>>;

const YEAR_LEVELS = [1, 2, 3, 4, 5];

export default function SectionFormDialog({ section, onClose }: { section?: SectionDto; onClose: () => void }) {
  const isNew = !section;
  const { data: sections = [] } = useQuery(useAllSections());
  const { data: users = [] } = useQuery(useAllUsers());
  const instructors = users.filter((u) => u.role === "INSTRUCTOR" && !u.deletedAt);
  const create = useCreateSection();
  const update = useUpdateSection();
  const isPending = create.isPending || update.isPending;

  const [values, setValues] = useState<SectionForm>({
    code: section?.code ?? "",
    program: section?.program ?? "",
    yearLevel: section?.yearLevel ?? 1,
    schoolYear: section?.schoolYear ?? currentSchoolYear(),
    adviserUserId: section?.adviserUserId ?? null,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState("");

  const onChange = <K extends keyof SectionForm>(key: K, value: SectionForm[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setSubmitError("");
  };

  const code = values.code.trim().toUpperCase();
  const schoolYear = values.schoolYear.trim();
  const duplicate = sections.some((s) => s.id !== section?.id && s.code.toUpperCase() === code && s.schoolYear === schoolYear);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Errors = {
      code: validateRequired(code, "Section code") ?? (duplicate ? `${code} already exists for ${schoolYear}` : undefined),
      program: validateRequired(values.program, "Program"),
      schoolYear: validateRequired(schoolYear, "School year") ?? (isValidSchoolYear(schoolYear) ? undefined : "Use consecutive years, e.g. 2026-2027"),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    const data: SectionForm = { ...values, code, program: values.program.trim(), schoolYear };
    const callbacks = {
      onSuccess: () => {
        showToast.success(isNew ? "Section Added" : "Section Updated", `${code} · ${schoolYear}`);
        onClose();
      },
      onError: (err: unknown) => {
        const message = getErrorMessage(err, isNew ? "Failed to add section." : "Failed to update section.");
        setSubmitError(message);
        showToast.error(isNew ? "Add Failed" : "Update Failed", message);
      },
    };
    if (section) update.mutate({ id: section.id, data }, callbacks);
    else create.mutate(data, callbacks);
  };

  return (
    <FormDialog
      title={isNew ? "New section" : "Edit section"}
      subtitle={isNew ? "Students are placed in a section by the roster form or CSV import" : `${section.code} · ${section.schoolYear}`}
      icon={Layers}
      size="md"
      onClose={onClose}
      onSubmit={handleSubmit}
      isSubmitting={isPending}
      submitLabel={isNew ? "Add section" : "Save changes"}
      footerNote={<><span className="text-rose-500">*</span> Required fields</>}
    >
      <FormSection title="Section">
        <Field label="Section code" htmlFor="section-code" required error={errors.code} hint="As it appears on the roster">
          <TextInput id="section-code" value={values.code} onChange={(e) => onChange("code", e.target.value)} placeholder="BSCS-2A" maxLength={20} error={!!errors.code} className="font-mono uppercase" />
        </Field>
        <Field label="School year" htmlFor="section-sy" required error={errors.schoolYear}>
          <TextInput id="section-sy" value={values.schoolYear} onChange={(e) => onChange("schoolYear", e.target.value)} placeholder="2026-2027" maxLength={9} error={!!errors.schoolYear} className="tabular-nums" />
        </Field>
        <Field label="Program" htmlFor="section-program" required error={errors.program}>
          <TextInput id="section-program" value={values.program} onChange={(e) => onChange("program", e.target.value)} placeholder="BS Computer Science" maxLength={120} error={!!errors.program} />
        </Field>
        <Field label="Year level" htmlFor="section-year">
          <SelectInput id="section-year" value={values.yearLevel} onChange={(e) => onChange("yearLevel", Number(e.target.value))}>
            {YEAR_LEVELS.map((level) => (
              <option key={level} value={level}>Year {level}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Adviser" htmlFor="section-adviser" optional hint="Shown on reports only" className="sm:col-span-2">
          <SelectInput id="section-adviser" value={values.adviserUserId ?? ""} onChange={(e) => onChange("adviserUserId", e.target.value || null)}>
            <option value="">No adviser</option>
            {instructors.map((instructor) => (
              <option key={instructor.id} value={instructor.id}>{fullName(instructor)} · {instructor.employeeNo}</option>
            ))}
          </SelectInput>
        </Field>
      </FormSection>

      {submitError && <FormAlert tone="error">{submitError}</FormAlert>}
    </FormDialog>
  );
}
