import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getAllUnitLOV,
  getLOVById,
  createLOV,
  updateLOV,
  deleteLOV,
  getAllPumpLOV,
  getPumpDetailLOV,
  createPumpDetailLOV,
  deletePumpDetailLOV,
  updatePumpDetailLOV,
  getShaftSealDetailLOV,
  createShaftSealLOV,
  updateShaftSeaLOV,
  deleteShaftSeaLOV,
  getMaterialDetailLOV,
  createMaterialLOV,
  updateMaterialLOV,
  deleteMaterialLOV,
  getMotorDetailLOV,
  createMotorLOV,
  updateMotorLOV,
  deleteMotorLOV,
  getMediaLOV,
  createMediaLOV,
  deleteMediaLOV,
  updateMediaLOV,
  createPumpDetail,
  getPumpDetail,
  updatePumpDetail,
  deletePumpDetail,
  getDashboardStats,
  uploadPumpImage,
} from "@/api/pump/pump";
import { LOVData } from "@/types/table";
import {
  PumpDetailLOVResponse,
  MotorDetailLOVResponse,
  PumpMatLOVResponse,
  PumpShaftSealLOVResponse,
  MediaLOVResponse,
} from "@/types/pump/pumps";
import toast from "react-hot-toast";

export const useCreatePumpDetail = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPumpDetail,
    onSuccess: () => {
      toast.success("Pump Detail created successfully");
      // Drafts from the old step-by-step form.
      for (let n = 1; n <= 5; n++) window.localStorage.removeItem(`formData${n}`);
      queryClient.invalidateQueries({ queryKey: ["pump"] });
    },
    onError: () => {
      toast.error("Error creating pump detail");
    },
  });
};

export const useUploadPumpImage = () => {
  return useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      uploadPumpImage(id, file),
    onError: () => {
      toast.error("Error uploading pump image");
    },
  });
};

export const useGetPumpDetail = (id: string | null) => {
  return useQuery({
    queryKey: ["pump", "pump_detail", id],
    queryFn: () => getPumpDetail(id),
  });
};

export const useGetDashboardStats = () => {
  return useQuery({
    queryKey: ["pump", "dashboard_stats"],
    queryFn: getDashboardStats,
  });
};

export const useGetAllUnitLOVData = () => {
  return useQuery<LOVData[]>({
    queryKey: ["pump", "unit_lov"],
    queryFn: getAllUnitLOV,
  });
};

export const useGetAllPumpLOVData = () => {
  return useQuery<LOVData[]>({
    queryKey: ["pump", "lov_list"],
    queryFn: getAllPumpLOV,
  });
};

export const useGetLOVById = (id: string | null) => {
  return useQuery<LOVData>({
    queryKey: ["pump", "lov", id],
    queryFn: () => getLOVById(id as string),
    enabled: !!id,
  });
};

/* export const useDeleteLOVById = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteLOV(id),
    onSuccess: (isUnit : boolean) => {
      if(isUnit){
        queryClient.invalidateQueries({ queryKey: ["pump", "unit_lov"] });
      }else{
        queryClient.invalidateQueries({ queryKey: ["pump", "lov_list"] });
      }
      toast.success("LOV deleted successfully");
    },
    onError: () => {
      toast.error("Error deleting LOV");
    },
  });
}; */

export const useDeleteLOVById = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isUnit }: { id: string; isUnit: boolean }) => 
      deleteLOV(id).then((response) => {
        if (isUnit) {
          queryClient.invalidateQueries({ queryKey: ["pump", "unit_lov"] });
        } else {
          queryClient.invalidateQueries({ queryKey: ["pump", "lov_list"] });
        }

        toast.success("LOV deleted successfully");
        return response;
      }),
    onError: () => {
      toast.error("Error deleting LOV");
    },
  });
};

export const useCreateLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createLOV,

    onSuccess: () => {
      toast.success("LOV created successfully");
      queryClient.invalidateQueries({ queryKey: ["pump", "unit_lov"] });
      queryClient.invalidateQueries({ queryKey: ["pump", "lov_list"] });
      queryClient.invalidateQueries({ queryKey: ["pump", "lov"] });
    },
    onError: () => {
      toast.error("Error creating LOV");
    },
  });
};

export const useUpdateLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => {
      if (!id) {
        return Promise.reject(new Error("Id is required"));
      }
      return updateLOV({ id, data });
    },
    onSuccess: () => {
      toast.success("LOV updated successfully");
      queryClient.invalidateQueries({ queryKey: ["pump", "unit_lov"] });
      queryClient.invalidateQueries({ queryKey: ["pump", "lov_list"] });
      queryClient.invalidateQueries({ queryKey: ["pump", "lov"] });
    },
    onError: (error) => {
      toast.error("Error updating LOV");
      console.error("Update Error:", error);
    },
  });
};

/* Pump detail LOV Hook */

export const useGetPumpDetailLOV = (id: string | null) => {
  return useQuery<PumpDetailLOVResponse[]>({
    queryKey: ["pump", "pump-detail-lov", id],
    queryFn: () => getPumpDetailLOV(id),
  });
};

export const useCreatePumpDetailLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPumpDetailLOV,

    onSuccess: () => {
      toast.success("Pump detail LOV created successfully");
      queryClient.invalidateQueries({ queryKey: ["pump", "pump-detail-lov"] });
    },
    onError: (error) => {
      toast.error("Error updating LOV");
      console.error("Update Error:", error);
    },
  });
};

export const useDeletePumpDetailLOVById = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePumpDetailLOV(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pump", "pump-detail-lov"] });
      toast.success("Pump detail LOV deleted successfully");
    },
    onError: () => toast.error("Error deleting pump detail LOV"),
  });
};

export const useUpdatePumpDetailLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: PumpDetailLOVResponse }) =>
      updatePumpDetailLOV({ id, data }),
    onSuccess: () => {
      toast.success("Pump detail LOV updated successfully");
      queryClient.invalidateQueries({ queryKey: ["pump", "pump-detail-lov"] });
    },
    onError: (error) => {
      toast.error("Error updating pump detail LOV");
      console.error("Update Error:", error);
    },
  });
};

/* Motor detail LOV Hook */

export const useGetMotorDetailLOV = (id: string | null) => {
  return useQuery<MotorDetailLOVResponse[] | MotorDetailLOVResponse>({
    queryKey: ["motor", "motor_lov", id],
    queryFn: () => getMotorDetailLOV(id),
  });
};

export const useCreateMotorLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createMotorLOV,
    onSuccess: () => {
      toast.success("Motor LOV created successfully");
      queryClient.invalidateQueries({ queryKey: ["motor", "motor_lov"] });
    },
    onError: () => {
      toast.error("Error creating motor LOV");
    },
  });
};

export const useDeleteMotorLOVById = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteMotorLOV(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["motor", "motor_lov"] });
      toast.success("Motor LOV deleted successfully");
    },
    onError: () => toast.error("Error deleting motor LOV"),
  });
};

export const useUpdateMotorLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: MotorDetailLOVResponse }) =>
      updateMotorLOV({ id, data }),
    onSuccess: () => {
      toast.success("Motor LOV updated successfully");
      queryClient.invalidateQueries({ queryKey: ["motor", "motor_lov"] });
    },
    onError: (error) => {
      toast.error("Error updating motor LOV");
      console.error("Update Error:", error);
    },
  });
};

/* Material detail LOV API */

export const useGetMaterialDetailLOV = (id: string | null) => {
  return useQuery<PumpMatLOVResponse[] | PumpMatLOVResponse>({
    queryKey: ["material", "material_lov", id],
    queryFn: () => getMaterialDetailLOV(id),
  });
};

export const useCreateMaterialLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createMaterialLOV,
    onSuccess: () => {
      toast.success("Material LOV created successfully");
      queryClient.invalidateQueries({ queryKey: ["material", "material_lov"] });
    },
    onError: () => {
      toast.error("Error creating material LOV");
    },
  });
};

export const useDeleteMaterialLOVById = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteMaterialLOV(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["material", "material_lov"] });
      toast.success("Material LOV deleted successfully");
    },
    onError: () => toast.error("Error deleting material LOV"),
  });
};

export const useUpdateMaterialLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: PumpMatLOVResponse }) =>
      updateMaterialLOV({ id, data }),
    onSuccess: () => {
      toast.success("Material LOV updated successfully");
      queryClient.invalidateQueries({ queryKey: ["material", "material_lov"] });
    },
    onError: (error) => {
      toast.error("Error updating material LOV");
      console.error("Update Error:", error);
    },
  });
};

/* Shaft/Seal detail LOV API */

export const useGetShaftSealDetailLOV = (id: string | null) => {
  return useQuery<PumpShaftSealLOVResponse[] | PumpShaftSealLOVResponse>({
    queryKey: ["shaft_seal", "shaft_seal_lov", id],
    queryFn: () => getShaftSealDetailLOV(id),
  });
};

export const useCreateShaftSealLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createShaftSealLOV,
    onSuccess: () => {
      toast.success("Shaft/Seal LOV created successfully");
      queryClient.invalidateQueries({ queryKey: ["shaft_seal", "shaft_seal_lov"] });
    },
    onError: () => {
      toast.error("Error creating motor LOV");
    },
  });
};

export const useDeleteShaftSealLOVById = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteShaftSeaLOV(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["shaft_seal", "shaft_seal_lov"],
      });
      toast.success("Shaft/Seal LOV deleted successfully");
    },
    onError: () => toast.error("Error deleting shaft/seal LOV"),
  });
};

export const useUpdateShaftSealLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: PumpShaftSealLOVResponse;
    }) => updateShaftSeaLOV({ id, data }),
    onSuccess: () => {
      toast.success("Shaft/Seal LOV updated successfully");
      queryClient.invalidateQueries({ queryKey: ["shaft_seal", "shaft_seal_lov"] });
    },
    onError: (error) => {
      toast.error("Error updating shaft/seal LOV");
      console.error("Update Error:", error);
    },
  });
};

/* Media detail LOV API */

export const useGetMediaLOVData = (id: string | null) => {
  return useQuery<MediaLOVResponse[] | MediaLOVResponse>({
    queryKey: ["pump", "media_list", id],
    queryFn: () => getMediaLOV(id),
  });
};

export const useCreateMediaLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createMediaLOV,

    onSuccess: () => {
      toast.success("Media created");
      queryClient.invalidateQueries({ queryKey: ["pump", "media_list"] });
    },
    onError: (error) => {
      toast.error("Error creating media LOV");
      console.error("Update Error:", error);
    },
  });
};

export const useDeleteMediaLOVById = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteMediaLOV(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pump", "media_list"] });
      toast.success("LOV deleted successfully");
    },
    onError: () => toast.error("Error deleting LOV"),
  });
};

export const useUpdateMediaLOV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: PumpMatLOVResponse }) =>
      updateMediaLOV({ id, data }),
    onSuccess: () => {
      toast.success("Media saved");
      queryClient.invalidateQueries({ queryKey: ["pump", "media_list"] });
    },
    onError: (error) => {
      toast.error("Error updating media LOV");
      console.error("Update Error:", error);
    },
  });
};

export const useUpdatePumpDetail = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      updatePumpDetail({ id, data }),
    onSuccess: () => {
      toast.success("Pump detail updated successfully");
      queryClient.invalidateQueries({ queryKey: ["pump", "pump_detail"] });
    },
    onError: () => {
      toast.error("Error updating pump detail");
    },
  });
};

export const useDeletePump = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePumpDetail(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pump", "pump_detail"] });
      toast.success("Pump detail deleted successfully");
    },
    onError: () => toast.error("Error deleting pump detail"),
  });
};
