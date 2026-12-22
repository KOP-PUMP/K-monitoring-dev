import * as React from "react";
import { createFileRoute, useSearch } from "@tanstack/react-router";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Building2, Loader2, Mail, Phone, Search, Smartphone, UserRound, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EditPage } from "@/components/form/EditPage";
import { FormSection } from "@/components/form/FormSection";
import { SelectField, TextField } from "@/components/form/fields";
import { controlBox, lastUpdated } from "@/components/form/utils";
import { CompanyOutSchema } from "@/validators/user";
import { useGetAllProvince } from "@/hook/dropdown";
import {
  useCreateCompany,
  useGetCompanyDetailByCode,
  useGetPECCompanyDetail,
  useGetPECContactDetail,
} from "@/hook/users/company";
import { CompaniesResponse, ContactPersonResponse } from "@/types/users/company";

type CompanyForm = z.infer<typeof CompanyOutSchema>;

const GEOGRAPHY: Record<string, { th: string; en: string }> = {
  "1": { th: "ภาคเหนือ", en: "Northern" },
  "2": { th: "ภาคกลาง", en: "Central" },
  "3": { th: "ภาคตะวันออกเฉียงเหนือ", en: "Northeastern" },
  "4": { th: "ภาคตะวันตก", en: "Western" },
  "5": { th: "ภาคตะวันออก", en: "Eastern" },
  "6": { th: "ภาคใต้", en: "Southern" },
};

const LABELS: Record<string, string> = {
  customer_code: "Company code",
  company_name_en: "Company name (EN)",
  company_name_th: "Company name (TH)",
  address_en: "Address (EN)",
  address_th: "Address (TH)",
  province: "Province",
  sales_area: "Sales area",
};

const EMPTY: CompanyForm = {
  customer_code: "",
  company_name_en: "",
  company_name_th: "",
  address_en: "",
  address_th: "",
  province: "",
  sales_area: "",
};

const PEC_FIELDS = ["customer_code", "company_name_en", "company_name_th", "address_en", "address_th"] as const;

function CompanyEdit() {
  const { code } = useSearch({ from: "/_auth/users/company_edit" });
  const isNew = !code;
  const userEmail = React.useMemo(() => {
    const raw = window.localStorage.getItem("user");
    return raw ? JSON.parse(raw)?.user?.user_email : undefined;
  }, []);

  const form = useForm<CompanyForm>({
    resolver: zodResolver(CompanyOutSchema),
    defaultValues: EMPTY,
  });

  // Existing company (view mode)
  const companyQuery = useGetCompanyDetailByCode(code || "");
  const company = code ? (companyQuery.data as CompaniesResponse | undefined) : undefined;
  React.useEffect(() => {
    if (!code || !company) return;
    form.reset({
      ...EMPTY,
      ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, (company as unknown as Record<string, unknown>)[k] ?? ""])),
    } as CompanyForm);
  }, [code, company, form]);

  // Province list → options, and the sales area that goes with each province
  const provinceQuery = useGetAllProvince();
  const provinceOptions = React.useMemo(
    () =>
      (provinceQuery.data ?? []).map((p: { name_th: string; name_en: string }) => {
        const v = `${p.name_th} - ${p.name_en}`;
        return { value: v, label: v };
      }),
    [provinceQuery.data],
  );
  const province = form.watch("province");
  React.useEffect(() => {
    if (!isNew || !province) return;
    const match = (provinceQuery.data ?? []).find(
      (p: { name_th: string }) => p.name_th === province.split("-")[0].trim(),
    ) as { geography_id?: number | string } | undefined;
    const geo = match ? GEOGRAPHY[String(match.geography_id)] : undefined;
    form.setValue("sales_area", geo ? `${geo.th} - ${geo.en}` : "", { shouldDirty: true, shouldValidate: form.formState.submitCount > 0 });
  }, [isNew, province, provinceQuery.data, form]);

  // PEC lookup (add mode)
  const [codeInput, setCodeInput] = React.useState("");
  const [searchCode, setSearchCode] = React.useState("");
  const pecQuery = useGetPECCompanyDetail(searchCode);
  const pec = pecQuery.data as CompaniesResponse | undefined;
  const pickedCode = form.watch("customer_code");

  const applyPecCompany = () => {
    if (!pec?.customer_code) return;
    const opts = { shouldDirty: true, shouldValidate: form.formState.submitCount > 0 };
    PEC_FIELDS.forEach((k) => form.setValue(k, (pec[k] as string) ?? "", opts));
  };
  const clearAll = () => {
    form.reset(EMPTY);
    setCodeInput("");
    setSearchCode("");
  };

  // Contact persons from PEC (read only)
  const contactQuery = useGetPECContactDetail(code || pickedCode || "");
  const contacts = (Array.isArray(contactQuery.data) ? contactQuery.data : []) as ContactPersonResponse[];

  const createMutation = useCreateCompany();
  const c = form.control;

  const onSave = (values: CompanyForm) => {
    const now = new Date().toISOString();
    return createMutation.mutateAsync({
      ...values,
      customer_industry_id: "",
      customer_industry_group: "",
      map: "",
      created_by: userEmail,
      created_at: now,
      updated_by: userEmail,
      updated_at: now,
    });
  };

  return (
    <EditPage
      form={form}
      isNew={isNew}
      readOnly={!isNew}
      title={isNew ? "Add company" : company?.company_name_en || "Company"}
      subtitle={isNew ? "Import a customer company from PEC by its code." : `Companies · ${code}`}
      listPath="/users/company_list"
      listLabel="Companies"
      loaders={[
        { label: "Company data", query: companyQuery },
        { label: "Province list", query: provinceQuery },
      ]}
      labels={LABELS}
      saving={createMutation.isPending}
      saveLabel="Add company"
      meta={!isNew ? lastUpdated(company?.updated_by, company?.updated_at) : undefined}
      onSave={onSave}
    >
      {isNew && (
        <section className="px-5 pb-6 pt-5 text-foreground md:px-6">
          <div className="mb-[18px] flex items-start gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              1
            </span>
            <div>
              <h3 className="text-base font-semibold leading-6">Find in PEC</h3>
              <p className="mt-0.5 text-[13px] text-muted-foreground/80">
                Enter the PEC customer code, check the result, then use it.
              </p>
            </div>
          </div>

          <div className="flex max-w-xl flex-wrap items-end gap-2">
            <div className="min-w-[220px] flex-1 space-y-1.5">
              <label htmlFor="pec-code" className="text-[13px] font-medium leading-[18px]">
                PEC customer code
              </label>
              <div className={controlBox({})}>
                <input
                  id="pec-code"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setSearchCode(codeInput.trim());
                    }
                  }}
                  placeholder="e.g. C-0123"
                  autoComplete="off"
                  className="h-full w-full min-w-0 flex-1 border-0 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground/55"
                />
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-10 gap-1.5 bg-card xl:h-9"
              disabled={!codeInput.trim() || pecQuery.isFetching}
              onClick={() => setSearchCode(codeInput.trim())}
            >
              {pecQuery.isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Find
            </Button>
            {(pickedCode || searchCode) && (
              <Button type="button" variant="ghost" className="h-10 gap-1.5 text-muted-foreground xl:h-9" onClick={clearAll}>
                <X className="h-4 w-4" /> Clear
              </Button>
            )}
          </div>

          {/* Lookup result */}
          <div aria-live="polite" className="mt-4 max-w-xl">
            {searchCode && !pecQuery.isFetching && pecQuery.isError && (
              <p className="flex items-center gap-1.5 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" /> Couldn’t reach PEC. Try again.
              </p>
            )}
            {searchCode && !pecQuery.isFetching && !pecQuery.isError && !pec?.customer_code && (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <AlertCircle className="h-4 w-4" /> No company with code “{searchCode}”.
              </p>
            )}
            {pec?.customer_code && !pecQuery.isFetching && (
              <div className="flex flex-wrap items-start gap-3 rounded-lg border border-border/70 bg-muted/20 p-4">
                <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="font-semibold">{pec.company_name_en}</div>
                  <div className="text-muted-foreground">{pec.company_name_th}</div>
                  <div className="mt-1.5 text-xs text-muted-foreground">{pec.address_en}</div>
                </div>
                {pickedCode === pec.customer_code ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700">In use</span>
                ) : (
                  <Button type="button" size="sm" onClick={applyPecCompany}>
                    Use this company
                  </Button>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      <FormSection
        first={!isNew}
        number={isNew ? 2 : undefined}
        title="Company"
        description={isNew ? "Filled from PEC. Choose the province; the sales area follows it." : undefined}
        control={isNew ? c : undefined}
        fields={Object.keys(LABELS)}
        required={Object.keys(LABELS)}
      >
        <TextField control={c} name="customer_code" label="Company code" required readOnly placeholder="From PEC" />
        <TextField control={c} name="company_name_en" label="Company name (EN)" required readOnly placeholder="From PEC" className="xl:col-span-2" />
        <TextField control={c} name="company_name_th" label="Company name (TH)" required readOnly placeholder="From PEC" className="md:col-span-2 xl:col-span-3" />
        <TextField control={c} name="address_en" label="Address (EN)" required readOnly placeholder="From PEC" className="md:col-span-2 xl:col-span-3" />
        <TextField control={c} name="address_th" label="Address (TH)" required readOnly placeholder="From PEC" className="md:col-span-2 xl:col-span-3" />
        {isNew ? (
          <SelectField control={c} name="province" label="Province" required options={provinceOptions} placeholder="Select province" emptyText="Province list didn’t load" />
        ) : (
          <TextField control={c} name="province" label="Province" readOnly />
        )}
        <TextField control={c} name="sales_area" label="Sales area" required readOnly placeholder="Follows the province" />
      </FormSection>

      <section className="border-t border-border/40 px-5 pb-6 pt-5 text-foreground md:px-6">
        <div className="mb-4 flex items-start gap-2.5">
          {isNew && (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              3
            </span>
          )}
          <div>
            <h3 className="text-base font-semibold leading-6">Contact persons</h3>
            <p className="mt-0.5 text-[13px] text-muted-foreground/80">From PEC, read only.</p>
          </div>
        </div>
        {contactQuery.isFetching ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading contacts…
          </p>
        ) : contacts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {isNew && !pickedCode ? "Pick a company first." : "No contact persons in PEC for this company."}
          </p>
        ) : (
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(16.5rem,1fr))]">
            {contacts.map((p, i) => (
              <div key={p.contact_person_id ?? i} className="rounded-lg border border-border/70 bg-card p-4 text-sm">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <UserRound className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{p.name_surname_en || "(no name)"}</div>
                    {p.name_surname_th && <div className="truncate text-muted-foreground">{p.name_surname_th}</div>}
                    {(p.position_en || p.position_th) && (
                      <div className="mt-0.5 truncate text-xs text-muted-foreground">{p.position_en || p.position_th}</div>
                    )}
                  </div>
                </div>
                <dl className="mt-3 space-y-1.5 text-[13px]">
                  {p.tel && (
                    <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-muted-foreground" /><dt className="sr-only">Telephone</dt><dd>{p.tel}</dd></div>
                  )}
                  {p.mobile && (
                    <div className="flex items-center gap-2"><Smartphone className="h-3.5 w-3.5 text-muted-foreground" /><dt className="sr-only">Mobile</dt><dd>{p.mobile}</dd></div>
                  )}
                  {p.email && (
                    <div className="flex min-w-0 items-center gap-2"><Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /><dt className="sr-only">Email</dt><dd className="truncate">{p.email}</dd></div>
                  )}
                </dl>
              </div>
            ))}
          </div>
        )}
      </section>
    </EditPage>
  );
}

export const Route = createFileRoute("/_auth/users/company_edit")({
  component: CompanyEdit,
  validateSearch: (search: { code: string }) => {
    return { code: search.code || null };
  },
});
