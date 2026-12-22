import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound, Lock } from "lucide-react";
import toast from "react-hot-toast";

import { EditPage } from "@/components/form/EditPage";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/fields";
import { lastUpdated } from "@/components/form/utils";
import { UserProfileRow, UserRoleBadge, UserStatusBadge } from "@/components/UserProfileTable";
import { apiErrorText } from "@/lib/apiError";
import { useGetMyProfile, useGetUserById, useUpdateMyProfile, useUpdateUserProfile } from "@/hook/users/users";
import { getCurrentUserRole } from "@/lib/permissions";

const schema = z
  .object({
    user_name: z.string().trim().min(1, "Required").max(50, "At most 50 characters"),
    user_mobile: z.string().trim().max(30, "At most 30 characters"),
    user_tel: z.string().trim().max(30, "At most 30 characters"),
    current_password: z.string(),
    new_password: z.string(),
    confirm_password: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.new_password && v.new_password.length < 8)
      ctx.addIssue({ code: "custom", path: ["new_password"], message: "At least 8 characters" });
    if (v.new_password && v.confirm_password !== v.new_password)
      ctx.addIssue({ code: "custom", path: ["confirm_password"], message: "Passwords do not match" });
    if (!v.new_password && v.confirm_password)
      ctx.addIssue({ code: "custom", path: ["new_password"], message: "Type the new password here too" });
  });

/** On "My profile" a new password also needs the current one. */
const selfSchema = schema.superRefine((v, ctx) => {
  if (v.new_password && !v.current_password)
    ctx.addIssue({ code: "custom", path: ["current_password"], message: "Type your current password" });
});

type UserForm = z.infer<typeof schema>;

const EMPTY: UserForm = { user_name: "", user_mobile: "", user_tel: "", current_password: "", new_password: "", confirm_password: "" };

const LABELS: Record<string, string> = {
  user_name: "Name (EN)",
  user_mobile: "Mobile",
  user_tel: "Telephone",
  current_password: "Current password",
  new_password: "New password",
  confirm_password: "Confirm new password",
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="truncate text-sm font-medium">{children || "-"}</div>
    </div>
  );
}

/**
 * Edit a user's name, phones and password.
 * - `id` + `kind`: an Admin editing someone (Admin only; no current password needed).
 * - `self`: "My profile" in Settings — the signed-in user edits their own account and
 *   must type their current password to set a new one.
 * Username, email, role and PEC / company code are shown but not editable.
 */
export function UserEditPage({
  id = "",
  kind = "Member",
  self = false,
  children,
}: {
  id?: string;
  kind?: "Member" | "Customer";
  self?: boolean;
  /** Extra sections at the end of the card (e.g. preferences on My profile). */
  children?: React.ReactNode;
}) {
  const listPath = self ? "/dashboard" : kind === "Member" ? "/users/pec_user_list" : "/users/customer_list";
  const listLabel = self ? "Dashboard" : kind === "Member" ? "PEC Members" : "Customer Users";
  const canEdit = self || getCurrentUserRole() === "Admin";

  const oneQuery = useGetUserById(self ? "" : id);
  const meQuery = useGetMyProfile();
  const query = self ? meQuery : oneQuery;
  const user = query.data as UserProfileRow | undefined;
  const adminMutation = useUpdateUserProfile();
  const selfMutation = useUpdateMyProfile();
  const saving = self ? selfMutation.isPending : adminMutation.isPending;

  const form = useForm<UserForm>({ resolver: zodResolver(self ? selfSchema : schema), defaultValues: EMPTY });
  React.useEffect(() => {
    if (!user) return;
    form.reset({
      ...EMPTY,
      user_name: user.user_name ?? "",
      user_mobile: user.user_mobile ?? "",
      user_tel: user.user_tel ?? "",
    });
  }, [user, form]);

  const onSave = async (values: UserForm) => {
    const data = {
      user_name: values.user_name,
      user_mobile: values.user_mobile,
      user_tel: values.user_tel,
      ...(values.new_password ? { new_password: values.new_password } : {}),
    };
    try {
      if (self) {
        await selfMutation.mutateAsync({
          ...data,
          ...(values.new_password ? { current_password: values.current_password } : {}),
        });
      } else {
        await adminMutation.mutateAsync({ id, data });
      }
    } catch (error) {
      const msg = apiErrorText(error, "Couldn't save the changes.");
      if (self && /current password/i.test(msg)) form.setError("current_password", { message: "Not correct" });
      toast.error(msg);
      throw error;
    }
    toast.success(values.new_password ? "Saved. The new password works from now on." : "Changes saved");
    // EditPage marks the saved values as clean; don't keep passwords in the form.
    setTimeout(() => form.reset({ ...values, current_password: "", new_password: "", confirm_password: "" }), 0);
  };

  const c = form.control;
  const who = user?.user_name || user?.user_username || "User";

  return (
    <EditPage
      form={form}
      isNew={false}
      readOnly={!canEdit}
      title={self ? "My profile" : "Edit user"}
      subtitle={self ? "Your name, phone numbers and password." : !canEdit ? "Only an Admin can change users." : undefined}
      listPath={listPath}
      listLabel={listLabel}
      loaders={[{ label: "User", query }]}
      labels={LABELS}
      saving={saving}
      saveLabel="Save changes"
      meta={lastUpdated(user?.updated_by ?? undefined, user?.updated_at ?? undefined)}
      onSave={onSave}
    >
      {/* Who this is (read only) */}
      <div className="px-5 pb-4 pt-5 md:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground">
            {initials(who)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-lg font-bold">{who}</span>
              {user && <UserStatusBadge active={user.is_active} />}
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-x-7 gap-y-2 sm:flex sm:flex-wrap">
              <Fact label="Username">{user?.user_username}</Fact>
              <Fact label="Email">{user?.user_email}</Fact>
              <Fact label="Role">{user?.user_role && <UserRoleBadge role={user.user_role} />}</Fact>
              {user?.user_pec_code ? <Fact label="PEC code">{user.user_pec_code}</Fact> : null}
              <Fact label="Company">{user?.user_company_code}</Fact>
            </div>
          </div>
        </div>
        <p className="mt-4 flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2.5 text-[12.5px] text-muted-foreground">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          {self
            ? "Username, email, role and company can only be changed by an Admin."
            : `Username, email, role and ${kind === "Member" ? "PEC code" : "company"} can’t be changed here. Status is changed from the list.`}
        </p>
      </div>

      <FormSection title="Contact" number={1} control={c} fields={["user_name", "user_mobile", "user_tel"]} required={["user_name"]}>
        <TextField control={c} name="user_name" label="Name (EN)" required readOnly={!canEdit} />
        <TextField control={c} name="user_mobile" label="Mobile" optional type="tel" placeholder="e.g. 081-234-5678" readOnly={!canEdit} />
        <TextField control={c} name="user_tel" label="Telephone" optional type="tel" readOnly={!canEdit} />
      </FormSection>

      {canEdit && (
        <FormSection
          title={self ? "Change password" : "Reset password"}
          number={2}
          description={
            self
              ? "Leave empty to keep your current password."
              : "Only if they forgot it. Leave empty to keep the current password."
          }
        >
          {self && (
            <TextField
              control={c}
              name="current_password"
              label="Current password"
              type="password"
              autoComplete="current-password"
            />
          )}
          <TextField
            control={c}
            name="new_password"
            label="New password"
            optional
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
          <TextField control={c} name="confirm_password" label="Confirm new password" optional type="password" autoComplete="new-password" />
          {!self && (
            <p className="flex items-start gap-1.5 self-center text-[12.5px] leading-5 text-muted-foreground">
              <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Give the new password to the user yourself — no email is sent.
            </p>
          )}
        </FormSection>
      )}
      {children}
    </EditPage>
  );
}
