import { axiosInstanceProvince } from "./utils";
import { ThaiProvincesResponse } from "@/types/dropdown";

export const getProvince = async () : Promise<ThaiProvincesResponse[]> => {
  try {
    const result = await axiosInstanceProvince.get(`/province.json`);
    // The public data set moved from flat name_th/name_en to name: { th, en }.
    // Accept both so the dropdown keeps working either way.
    return (result.data ?? []).map((p: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
      ...p,
      name_th: p.name_th ?? p.name?.th ?? "",
      name_en: p.name_en ?? p.name?.en ?? "",
    }));
  } catch (error) {
    console.error("Error cannot get province data from API", error);
    throw new Error("Error cannot get province data from API:");
  }
};
