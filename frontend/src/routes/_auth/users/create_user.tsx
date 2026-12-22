import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Building2, Loader2, Search, UserRound, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EditPage } from "@/components/form/EditPage";
import { FormSection } from "@/components/form/FormSection";
import { SelectField, TextField } from "@/components/form/fields";
import { controlBox } from "@/components/form/utils";
import { UserOutSchema } from "@/validators/user";
import { useCreateUser, useGetPECPersonByCode } from "@/hook/users/users";
import { useGetCompanyDetailByCode } from "@/hook/users/company";
import { CreateUserOut, PECPersonResponse } from "@/types/users/users";
import { CompaniesResponse } from "@/types/users/company";
import { UserRole } from "@/types";

type UserForm = z.infer<typeof UserOutSchema>;

const ROLES = [
  { value: "Engineer", label: "Engineer" },
  { value: "Service", label: "Service" },
  { value: "Sales", label: "Sales" },
  { value: "Customer", label: "Customer" },
];

/** Field labels in page order (used by the error summary). */
const LABELS: Record<string, string> = {
  user_role: "Role",
  user_name: "PEC code / display name",
  user_company_code: "Company",
  user_username: "Username",
  user_email: "Email",
  user_password: "Password",
  user_password_re: "Confirm password",
};

const PERSON_FIELDS = ["user_name", "show_name_th", "show_name_en", "show_department", "show_position", "user_mobile", "user_tel"] as const;
const COMPANY_FIELDS = [
  "user_company_code",
  "show_company_name_en",
  "show_company_name_th",
  "show_address_en",
  "show_address_th",
  "show_province",
  "show_sales_area",
] as const;

function emptyValues(email?: string): UserForm {
  return {
    user_email: "",
    user_username: "",
    user_password: "",
    user_password_re: "",
    user_name: "",
    user_company_code: "",
    user_role: "",
    show_name_th: "",
    show_name_en: "",
    show_department: "",
    show_position: "",
    user_mobile: "",
    user_tel: "",
    show_company_name_en: "",
    show_company_name_th: "",
    show_address_en: "",
    show_address_th: "",
    show_province: "",
    show_sales_area: "",
    created_by: email ?? "",
    updated_by: email ?? "",
  };
}

/** Inline "code + Find" lookup used for PEC members and customer companies. */
function Lookup({
  id,
  label,
  placeholder,
  value,
  onChange,
  onFind,
  onClear,
  busy,
  showClear,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  onFind: () => void;
  onClear: () => void;
  busy: boolean;
  showClear: boolean;
}) {
  return (
    <div className="flex max-w-xl flex-wrap items-end gap-2 md:col-span-2 xl:col-span-3">
      <div className="min-w-[220px] flex-1 space-y-1.5">
        <label htmlFor={id} className="text-[13px] font-medium leading-[18px]">
          {label}
        </label>
        <div className={controlBox({})}>
          <input
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onFind();
              }
            }}
            placeholder={placeholder}
            autoComplete="off"
            className="h-full w-full min-w-0 flex-1 border-0 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground/55"
          />
        </div>
      </div>
      <Button type="button" variant="outline" className="h-10 gap-1.5 bg-card xl:h-9" disabled={!value.trim() || busy} onClick={onFind}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
        Find
      </Button>
      {showClear && (
        <Button type="button" variant="ghost" className="h-10 gap-1.5 text-muted-foreground xl:h-9" onClick={onClear}>
          <X className="h-4 w-4" /> Clear
        </Button>
      )}
    </div>
  );
}

function ResultCard({
  icon,
  title,
  lines,
  inUse,
  onUse,
  useLabel,
}: {
  icon: React.ReactNode;
  title?: string;
  lines: (string | undefined)[];
  inUse: boolean;
  onUse: () => void;
  useLabel: string;
}) {
  return (
    <div className="flex max-w-xl flex-wrap items-start gap-3 rounded-lg border border-border/70 bg-muted/20 p-4 md:col-span-2 xl:col-span-3">
      <span className="mt-0.5 text-primary">{icon}</span>
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-semibold">{title}</div>
        {lines.filter(Boolean).map((l, i) => (
          <div key={i} className={i === 0 ? "text-muted-foreground" : "mt-1 text-xs text-muted-foreground"}>
            {l}
          </div>
        ))}
      </div>
      {inUse ? (
        <span className="text-xs font-semibold text-green-700">In use</span>
      ) : (
        <Button type="button" size="sm" onClick={onUse}>
          {useLabel}
        </Button>
      )}
    </div>
  );
}

function NotFound({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-1.5 text-sm text-muted-foreground md:col-span-2 xl:col-span-3">
      <AlertCircle className="h-4 w-4" /> {text}
    </p>
  );
}

function CreateUser() {
  const myEmail = React.useMemo(() => {
    const raw = window.localStorage.getItem("user");
    return raw ? JSON.parse(raw)?.user?.user_email : undefined;
  }, []);

  const form = useForm<UserForm>({
    resolver: zodResolver(UserOutSchema),
    defaultValues: emptyValues(myEmail),
  });
  const c = form.control;
  const role = form.watch("user_role");
  const isCustomer = role === "Customer";
  const isMember = !!role && !isCustomer;
  const opts = { shouldDirty: true, shouldValidate: form.formState.submitCount > 0 };

  /* ---------- PEC member lookup ---------- */
  const [personInput, setPersonInput] = React.useState("");
  const [personCode, setPersonCode] = React.useState("");
  const personQuery = useGetPECPersonByCode(personCode);
  const person = (Array.isArray(personQuery.data) ? personQuery.data[0] : undefined) as PECPersonResponse | undefined;
  const pickedPerson = form.watch("user_name");

  /* ---------- Company lookup (customer) or the PEC company (members) ---------- */
  const [companyInput, setCompanyInput] = React.useState("");
  const [companyCode, setCompanyCode] = React.useState("");
  const companyQuery = useGetCompanyDetailByCode(isMember ? (pickedPerson ? "PEC" : "") : companyCode);
  const company = companyQuery.data as CompaniesResponse | undefined;
  const pickedCompany = form.watch("user_company_code");

  const applyCompany = React.useCallback(
    (co: CompaniesResponse) => {
      form.setValue("user_company_code", co.customer_code ?? "", opts);
      form.setValue("show_company_name_en", co.company_name_en ?? "", opts);
      form.setValue("show_company_name_th", co.company_name_th ?? "", opts);
      form.setValue("show_address_en", co.address_en ?? "", opts);
      form.setValue("show_address_th", co.address_th ?? "", opts);
      form.setValue("show_province", co.province ?? "", opts);
      form.setValue("show_sales_area", co.sales_area ?? "", opts);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [form],
  );

  // PEC members always belong to the "PEC" company: fill it once the member is picked.
  React.useEffect(() => {
    if (isMember && pickedPerson && company?.customer_code && pickedCompany !== company.customer_code) {
      applyCompany(company);
    }
  }, [isMember, pickedPerson, company, pickedCompany, applyCompany]);

  const applyPerson = () => {
    if (!person?.pec_code) return;
    form.setValue("user_name", person.pec_code, opts);
    form.setValue("show_name_en", person.name_surname_en ?? "", opts);
    form.setValue("show_name_th", person.name_surname_th ?? "", opts);
    form.setValue("show_department", person.department ?? "", opts);
    form.setValue("show_position", person.position ?? "", opts);
    form.setValue("user_mobile", person.mobile ?? "", opts);
    form.setValue("user_tel", person.tel ?? "", opts);
    if (!form.getValues("user_email")) form.setValue("user_email", person.email ?? "", opts);
  };
  const clearPerson = () => {
    PERSON_FIELDS.forEach((k) => form.setValue(k, "", { shouldDirty: true }));
    COMPANY_FIELDS.forEach((k) => form.setValue(k, "", { shouldDirty: true }));
    setPersonInput("");
    setPersonCode("");
  };
  const clearCompany = () => {
    COMPANY_FIELDS.forEach((k) => form.setValue(k, "", { shouldDirty: true }));
    setCompanyInput("");
    setCompanyCode("");
  };

  // Changing between a PEC member role and Customer clears the person and company.
  const group = isCustomer ? "customer" : isMember ? "member" : "";
  const lastGroup = React.useRef(group);
  React.useEffect(() => {
    if (lastGroup.current && lastGroup.current !== group) {
      [...PERSON_FIELDS, ...COMPANY_FIELDS].forEach((k) => form.setValue(k, "", { shouldDirty: true }));
      setPersonInput("");
      setPersonCode("");
      setCompanyInput("");
      setCompanyCode("");
    }
    lastGroup.current = group;
  }, [group, form]);

  const createMutation = useCreateUser();

  const onSave = (values: UserForm) => {
    const now = new Date().toISOString();
    const data: CreateUserOut = {
      user_email: values.user_email,
      user_username: values.user_username,
      user_password: values.user_password,
      user_role: values.user_role as UserRole,
      profile: {
        user_username: values.user_username,
        user_email: values.user_email,
        user_mobile: values.user_mobile || "",
        user_tel: values.user_tel || "",
        // PEC staff: the form's "user_name" box holds the PEC code; save the real name as the name.
        user_name: isMember ? values.show_name_en || values.user_name : values.user_name,
        user_pec_code: isMember ? values.user_name : values.user_company_code,
        user_company_code: values.user_company_code,
        created_at: now,
        created_by: myEmail,
        updated_at: now,
        updated_by: myEmail,
      },
    };
    return createMutation.mutateAsync(data);
  };

  return (
    <EditPage
      form={form}
      isNew
      title="Create user"
      subtitle="PEC staff sign in with their PEC member code; customers belong to a company."
      listPath={isCustomer ? "/users/customer_list" : "/users/pec_user_list"}
      listLabel={isCustomer ? "Customer Users" : "PEC Members"}
      labels={LABELS}
      saving={createMutation.isPending}
      saveLabel="Create user"
      onSave={onSave}
    >
      <FormSection first number={1} title="Role" control={c} fields={["user_role"]} required={["user_role"]}>
        <SelectField
          control={c}
          name="user_role"
          label="Role"
          required
          options={ROLES}
          placeholder="Choose a role"
          help="Engineer, Service and Sales are PEC staff."
        />
      </FormSection>

      {isMember && (
        <FormSection
          number={2}
          title="PEC member"
          description="Find the person by PEC member code. Their details come from PEC."
          control={c}
          fields={["user_name"]}
          required={["user_name"]}
        >
          <Lookup
            id="pec-person"
            label="PEC member code"
            placeholder="e.g. P-0123"
            value={personInput}
            onChange={setPersonInput}
            onFind={() => setPersonCode(personInput.trim())}
            onClear={clearPerson}
            busy={personQuery.isFetching}
            showClear={!!(pickedPerson || personCode)}
          />
          {personCode && !personQuery.isFetching && !person?.pec_code && (
            <NotFound text={personQuery.isError ? "Couldn’t reach PEC. Try again." : `No PEC member with code “${personCode}”.`} />
          )}
          {person?.pec_code && !personQuery.isFetching && (
            <ResultCard
              icon={<UserRound className="h-5 w-5" />}
              title={person.name_surname_en}
              lines={[person.name_surname_th, [person.position, person.department].filter(Boolean).join(" · "), person.email]}
              inUse={pickedPerson === person.pec_code}
              onUse={applyPerson}
              useLabel="Use this person"
            />
          )}
          <TextField control={c} name="user_name" label="PEC code" required readOnly placeholder="From PEC" />
          <TextField control={c} name="show_name_en" label="Name (EN)" readOnly placeholder="From PEC" />
          <TextField control={c} name="show_name_th" label="Name (TH)" readOnly placeholder="From PEC" />
          <TextField control={c} name="show_department" label="Department" readOnly placeholder="From PEC" />
          <TextField control={c} name="show_position" label="Position" readOnly placeholder="From PEC" />
          <TextField control={c} name="user_mobile" label="Mobile" optional type="tel" placeholder="e.g. 081-234-5678" />
          <TextField control={c} name="user_tel" label="Telephone" optional type="tel" />
        </FormSection>
      )}

      {isCustomer && (
        <FormSection
          number={2}
          title="Customer"
          control={c}
          fields={["user_name", "user_company_code"]}
          required={["user_name", "user_company_code"]}
        >
          <TextField
            control={c}
            name="user_name"
            label="Display name"
            required
            placeholder="e.g. Somchai (Maintenance)"
            help="Shown in the app for this customer user"
          />
          <TextField control={c} name="user_mobile" label="Mobile" optional type="tel" />
          <TextField control={c} name="user_tel" label="Telephone" optional type="tel" />
          <Lookup
            id="customer-company"
            label="Company code"
            placeholder="e.g. A-0009"
            value={companyInput}
            onChange={setCompanyInput}
            onFind={() => setCompanyCode(companyInput.trim())}
            onClear={clearCompany}
            busy={companyQuery.isFetching}
            showClear={!!(pickedCompany || companyCode)}
          />
          {companyCode && !companyQuery.isFetching && !company?.customer_code && (
            <NotFound text={`No company with code “${companyCode}”. Add it under Companies first.`} />
          )}
          {company?.customer_code && !companyQuery.isFetching && (
            <ResultCard
              icon={<Building2 className="h-5 w-5" />}
              title={company.company_name_en}
              lines={[company.company_name_th, company.address_en]}
              inUse={pickedCompany === company.customer_code}
              onUse={() => applyCompany(company)}
              useLabel="Use this company"
            />
          )}
        </FormSection>
      )}

      {role && (
        <FormSection
          number={3}
          title="Company"
          description={isMember ? "PEC staff belong to PEC." : "Filled from the company you pick."}
        >
          <TextField control={c} name="user_company_code" label="Company code" required readOnly placeholder={isMember ? "Filled after picking the person" : "Pick a company above"} />
          <TextField control={c} name="show_company_name_en" label="Company name (EN)" readOnly className="xl:col-span-2" />
          <TextField control={c} name="show_company_name_th" label="Company name (TH)" readOnly className="md:col-span-2 xl:col-span-3" />
          <TextField control={c} name="show_address_en" label="Address (EN)" readOnly className="md:col-span-2 xl:col-span-3" />
          <TextField control={c} name="show_province" label="Province" readOnly />
          <TextField control={c} name="show_sales_area" label="Sales area" readOnly />
        </FormSection>
      )}

      {role && (
        <FormSection
          number={4}
          title="Sign-in"
          control={c}
          fields={["user_username", "user_email", "user_password", "user_password_re"]}
          required={["user_username", "user_email", "user_password", "user_password_re"]}
        >
          <TextField control={c} name="user_username" label="Username" required autoComplete="off" />
          <TextField control={c} name="user_email" label="Email" required type="email" autoComplete="off" placeholder="name@company.com" />
          <div className="hidden xl:block" />
          <TextField
            control={c}
            name="user_password"
            label="Password"
            required
            type="password"
            autoComplete="new-password"
            help="At least 8 characters"
          />
          <TextField control={c} name="user_password_re" label="Confirm password" required type="password" autoComplete="new-password" />
        </FormSection>
      )}
    </EditPage>
  );
}

export const Route = createFileRoute("/_auth/users/create_user")({
  component: CreateUser,
});
