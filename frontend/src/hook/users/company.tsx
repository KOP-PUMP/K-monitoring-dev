import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CompaniesResponse,
} from "@/types/users/company";
import {
  getAllCompaniesDetail,
  deleteCompany,
  getPECCompanyDetail,
  getPECContactDetail,
  createCompany,
  updateCompany,
  getCompanyDetailByCode,
} from "@/api/user/company";
import toast from "react-hot-toast";

export const useGetAllCompaniesDetail = () => {
  return useQuery<CompaniesResponse[]>({
    queryKey: ["users", "company_list"],
    queryFn: getAllCompaniesDetail,
  });
};

export const useGetCompanyDetailByCode = (code?: string) => {
  const query = useQuery<CompaniesResponse>({
    queryKey: code ? ["company", code] : ["company"],
    queryFn: () => getCompanyDetailByCode(code),
    enabled: !!code,
    retry : false,
  });
  if (query.error) {
    toast.error(query.error.message, {
      style: { backgroundColor: "white", color: "black" },
    });
  }
  return query;
};

export const useDeleteCompany = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ code }: { code: string }) => deleteCompany(code),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users", "company_list"] });
      toast.success("Company deleted successfully");
    },
    onError: () => {
      toast.error("Error deleting company");
    },
  });
};

export const useCreateCompany = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createCompany,
    onSuccess: () => {
      toast.success("Company created successfully");
      queryClient.invalidateQueries({ queryKey: ["users", "company_list"] });
      queryClient.invalidateQueries({ queryKey: ["company"] });
    },
    onError: (error) => {
      toast.error(`${error}`);
    },
  });
};

export const useUpdateCompany = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ code, data }: { code: string; data: any }) => {
      if (!code) {
        return Promise.reject(new Error("Customer code is required"));
      }
      return updateCompany({ code, data });
    },
    onSuccess: () => {
      toast.success("Company detail updated successfully");
      queryClient.invalidateQueries({ queryKey: ["users", "company_list"] });
      queryClient.invalidateQueries({ queryKey: ["company"] });
    },
    onError: (error) => {
      toast.error("Error update company detail");
      console.error("Update Error", error);
    },
  });
};

export const useGetPECContactDetail = (code: string) => {
  return useQuery({
    queryKey: ["pec_contact", code],
    queryFn: () => getPECContactDetail(code),
    enabled: !!code,
  });
};

export const useGetPECCompanyDetail = (code ?: string) => {
  // Errors are shown by the page (and the API call already toasts once).
  return useQuery({
    queryKey: code ? ["pec_company", code] : ["pec_company"],
    queryFn: () => getPECCompanyDetail(code),
    enabled: !!code,
    retry: false,
  });
};
