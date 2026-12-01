import React, { useState } from "react";
import { Copy, KeyRound, Loader2, UserPen } from "lucide-react";
import type { UserDto } from "../@types/types";
import { useResetUserPassword, useSetUserActive, useUpdateUser } from "../hooks/userHooks";
import { showToast } from "./AppToast";
import { FormAlert, FormDialog, getErrorMessage } from "./form/FormKit";
import { AccountFields } from "./form/AccountFields";
import { validateAccount, type AccountErrors, type AccountValues } from "./form/accountForm";

type EditUserProps = {
  onClose(): void;
  user: UserDto;
};

export default function EditUser({ user, onClose }: EditUserProps) {
  const update = useUpdateUser();
  const setActive = useSetUserActive();
  const resetPassword = useResetUserPassword();
  const isPending = update.isPending || setActive.isPending;
  const [submitError, setSubmitError] = useState("");
  const [tempPassword, setTempPassword] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [errors, setErrors] = useState<AccountErrors>({});

  const [values, setValues] = useState<AccountValues>({
    employeeNo: user.employeeNo ?? "",
    firstName: user.firstName ?? "",
    lastName: user.lastName ?? "",
    email: user.email ?? "",
    role: user.role,
    isEventCoordinator: user.isEventCoordinator,
    defaultRoomId: user.defaultRoomId,
    status: user.status,
  });

  const onChange = <K extends keyof AccountValues>(key: K, value: AccountValues[K]) => {
    setValues((prev) => ({
      ...prev,
      [key]: value,
      ...(key === "role" && value !== "INSTRUCTOR" ? { defaultRoomId: null } : {}),
    }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setSubmitError("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const next = validateAccount(values);
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    const data = {
      ...values,
      employeeNo: values.employeeNo.trim(),
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email.trim(),
    };
    // PUT /users/{id} ignores status; activate/deactivate is its own call (it also guards the last admin).
    const statusChanged = values.status !== user.status;
    (async () => {
      try {
        await update.mutateAsync({ id: user.id, data });
        if (statusChanged) await setActive.mutateAsync({ id: user.id, active: values.status === "ACTIVE" });
        showToast.success("Account Updated", "The account was updated successfully.");
        onClose();
      } catch (err) {
        const message = getErrorMessage(err, "Failed to update account.");
        setSubmitError(message);
        showToast.error("Update Failed", message);
      }
    })();
  };

  const handleReset = () => {
    if (!confirmReset) return setConfirmReset(true);
    resetPassword.mutate(user.id, {
      onSuccess: (res) => {
        setTempPassword(res.temporaryPassword);
        setConfirmReset(false);
      },
      onError: (err) => {
        setConfirmReset(false);
        showToast.error("Password Not Reset", getErrorMessage(err, "Failed to reset the password."));
      },
    });
  };

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(tempPassword);
      showToast.success("Copied", "Temporary password copied.");
    } catch {
      showToast.error("Not Copied", "Select the password and copy it by hand.");
    }
  };

  return (
    <FormDialog
      title="Edit account"
      subtitle={`${user.firstName} ${user.lastName}`}
      icon={UserPen}
      onClose={onClose}
      onSubmit={handleSubmit}
      isSubmitting={isPending}
      footerNote={<><span className="text-rose-500">*</span> Required fields</>}
    >
      <AccountFields values={values} errors={errors} onChange={onChange} showStatus />

      <div className="rounded-lg border border-slate-200 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-slate-900">Password</p>
            <p className="text-xs text-slate-500">Issues a one-time temporary password and signs the user out everywhere.</p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            disabled={resetPassword.isPending}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${
              confirmReset ? "bg-rose-600 text-white hover:bg-rose-700" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {resetPassword.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            {confirmReset ? "Confirm reset" : "Reset password"}
          </button>
        </div>
        {tempPassword && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-md bg-amber-50 px-3 py-2">
            <div className="min-w-0">
              <p className="text-xs text-amber-800">Give this to {user.firstName}. It is shown only once.</p>
              <p className="select-all font-mono text-sm font-semibold text-slate-900">{tempPassword}</p>
            </div>
            <button type="button" onClick={copyPassword} aria-label="Copy temporary password" className="rounded-md p-1.5 text-amber-800 hover:bg-amber-100">
              <Copy className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {submitError && <FormAlert tone="error">{submitError}</FormAlert>}
    </FormDialog>
  );
}
