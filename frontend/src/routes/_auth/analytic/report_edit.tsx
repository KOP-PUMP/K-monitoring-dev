import { NumberField } from "@/components/form/fields";
import { FormSection } from "@/components/form/FormSection";
import { FormLoader } from "@/components/common/FormLoader";
import { ReportCard, ReportSection, ReportSectionFooter, ReportSectionNav } from "@/components/report/ReportSections";
import { ReportSummarySection } from "@/components/report/ReportSummarySection";
import { fieldGridClass } from "@/components/form/utils";
import { ArrowLeft } from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  ReportCheckCalResponse,
  EngineerReportCheckVibe,
  EngineerVibrationAnalysisPositionData,
} from "@/types/amalytic/report_check_data";
import { VibrationCheckSection } from "@/components/VibrationCheckSection";
import {
  sensorConfigToSavedFields,
  type Position as VibrationPosition,
  type VibrationSensorConfig,
} from "@/components/vibration/sensorConfig";
import {
  useCreateEngineerReportCalCheck,
  useCreateEngineerReportVibeCheck,
  useCreateEngineerReportVisualCheck,
  useCreateEngineerReportResultCheck,
  useGetEngineerReportCheckData,
  useUpdateEngineerReportCalCheck,
  useUpdateEngineerReportVibeCheck,
  useUpdateEngineerReportResultCheck,
  useUpdateEngineerReportVisualCheck,
} from "@/hook/engineer/engineer";
import {
  EngineerReportCheckCalSchema,
  EngineerReportCheckVibrationSchema,
  EngineerReportCheckVisualSchema,
  EngineerReportCheckResultSchema,
} from "@/validators/engineer";
import { useSearch } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  MeasurementField,
  MeasurementGrid,
  AutoAwareInput,
} from "@/components/common/MeasurementField";
import { CheckField, StackedTextField } from "@/components/common/CheckField";
import { ComboboxItemProps } from "@/components/common/ComboBox";

import toast from "react-hot-toast";
import { Form, FormField } from "@/components/ui/form";
import { useGetAllUnitLOVData, useGetAllPumpLOVData } from "@/hook/pump/pump";
import { useGetCalPumpData } from "@/hook/factory_curve/factory_curve";
import { HeadFlowGraph } from "@/components/chart/HeadFlowGraph";
import { useEffect, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";


function ReportEdit() {
  /* const { data: pumpDetail } = useGetPumpDetail(null); */
  /* const localstorage = window.localStorage.getItem("user"); */
  /* const userData = localstorage !== null ? JSON.parse(localstorage) : null; */
  /* const createMutation = useCreateEngineerReport(); */
  const createCheckCalMutation = useCreateEngineerReportCalCheck();
  const createEngineerReportVibeCheck = useCreateEngineerReportVibeCheck();
  const createEngineerReportVisualCheck = useCreateEngineerReportVisualCheck();
  const createEngineerReportResultCheck = useCreateEngineerReportResultCheck();
  /* const createEngineerReportCheck = useCreateEngineerReportCheck(); */
  const updateEngineerReportCalCheck = useUpdateEngineerReportCalCheck();
  const updateEngineerReportVibeCheck = useUpdateEngineerReportVibeCheck();
  const updateEngineerReportResultCheck = useUpdateEngineerReportResultCheck();
  const updateEngineerReportVisualCheck = useUpdateEngineerReportVisualCheck();
  /* Form initialized */

  /* const engineerReportCheckForm = useForm<
    z.infer<typeof EngineerReportCheckSchema>
  >({
    resolver: zodResolver(EngineerReportCheckSchema),
  }); */
  const engineerReportCheckCalForm = useForm<
    z.infer<typeof EngineerReportCheckCalSchema>
  >({
    resolver: zodResolver(EngineerReportCheckCalSchema),
  });
  const engineerReportCheckVibrationForm = useForm<
    z.infer<typeof EngineerReportCheckVibrationSchema>
  >({
    resolver: zodResolver(EngineerReportCheckVibrationSchema),
  });
  const engineerReportCheckVisualForm = useForm<
    z.infer<typeof EngineerReportCheckVisualSchema>
  >({
    resolver: zodResolver(EngineerReportCheckVisualSchema),
  });
  const engineerReportCheckResultForm = useForm<
    z.infer<typeof EngineerReportCheckResultSchema>
  >({
    resolver: zodResolver(EngineerReportCheckResultSchema),
  });

  /* const [filteredPump, setFilteredPump] = useState("");
  const [selectedPump, setSelectedPump] = useState<PumpDetailResponse>(); */
  /* const [searchKey, setSearchKey] = useState({
    pump_code_name: "",
  }); */
  /* const [isDialogOpen, setIsDialogOpen] = useState(false); */
  const { id } = useSearch({ from: "/_auth/analytic/report_edit" });
  const [pumpLOVData, setPumpLOVData] = useState<ComboboxItemProps[]>([]);
  const [pumpUnitLOVData, setPumpUnitLOVData] = useState<ComboboxItemProps[]>();
  const [vibrationSensorConfigs, setVibrationSensorConfigs] = useState<
    Partial<Record<VibrationPosition, VibrationSensorConfig>>
  >({});
  const [vibrationAnalysisData, setVibrationAnalysisData] = useState<
    Record<string, EngineerVibrationAnalysisPositionData | null>
  >({
    pump_nde: null,
    pump_de: null,
    motor_nde: null,
    motor_de: null,
  });

  const pumpLOVResponseQuery = useGetAllPumpLOVData();
  const { data: pumpLOVResponse } = pumpLOVResponseQuery;
  const pumpUnitLOVResponseQuery = useGetAllUnitLOVData();
  const { data: pumpUnitLOVResponse } = pumpUnitLOVResponseQuery;
  const reportCheckDataQuery = useGetEngineerReportCheckData(id);
  const { data: reportCheckData } = reportCheckDataQuery;

  // Same factory-curve chart as the generated PDF report (pump_detail.tsx
  // uses the same /factory-curve/cal call) — shown at the top of the
  // Result group so the engineer can see the curve while writing remarks.
  const getCalPumpData = useGetCalPumpData();
  const [curveData, setCurveData] = useState<any>();
  const [curveError, setCurveError] = useState<string | null>(null);
  // The chart's "Operation" point comes only from this report: measured flow
  // (m3/h) and measured head (m, from the pressures). Until the operating
  // condition is saved there is nothing to plot, so no graph is calculated.
  // Set right after a save; otherwise read from the saved data_cal.
  const [measuredFlowM3h, setMeasuredFlowM3h] = useState<string | undefined>();
  const [measuredHeadM, setMeasuredHeadM] = useState<string | undefined>();
  const savedCal = reportCheckData?.data_cal;
  const has = (v: unknown) => v !== undefined && v !== null && String(v).trim() !== "";
  const opFlow = measuredFlowM3h ?? (has(savedCal?.flow_ope) ? String(savedCal.flow_ope) : undefined);
  const opFlowUnit = measuredFlowM3h ? "m3/h" : savedCal?.flow_ope_unit || "m3/h";
  const opHead =
    measuredHeadM ??
    (has(savedCal?.head_ope) && (!savedCal?.head_ope_unit || savedCal.head_ope_unit === "m")
      ? String(savedCal.head_ope)
      : undefined);
  const hasOperatingPoint = !!(opFlow || opHead);

  useEffect(() => {
    const curvePumpData = reportCheckData?.pump_data;
    if (!curvePumpData || !hasOperatingPoint) {
      setCurveData(undefined);
      setCurveError(null);
      return;
    }
    getCalPumpData.mutate(
      {
        pump_lov_id: curvePumpData.pump_lov_id,
        design_impeller_dia: curvePumpData.design_impeller_dia,
        pump_model: curvePumpData.pump_model,
        pump_model_size: curvePumpData.pump_model_size,
        pump_speed: curvePumpData.pump_speed,
        pump_speed_unit: curvePumpData.pump_speed_unit,
        design_flow: curvePumpData.design_flow,
        design_flow_unit: curvePumpData.design_flow_unit,
        design_head: curvePumpData.design_head,
        design_head_unit: curvePumpData.design_head_unit,
        media_name: curvePumpData.media_name,
        media_density: curvePumpData.media_density,
        media_density_unit: curvePumpData.media_density_unit,
        report_mode: true,
        operation_flow: opFlow,
        operation_flow_unit: opFlowUnit,
        operation_head: opHead,
      },
      {
        onSuccess: (data: any) => {
          setCurveData(data?.error ? undefined : data);
          setCurveError(data?.error ?? null);
        },
        onError: () => {
          setCurveData(undefined);
          setCurveError("Failed to calculate the pump's operating curve.");
        },
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportCheckData?.pump_data, opFlow, opFlowUnit, opHead, hasOperatingPoint]);

  /** Unit list for a group, or a fixed fallback when the group isn't set up in Units. */
  const unitsOrDefault = (group: string, fallback: string[]) => {
    const list = handleLOVDataFilter(group, "pump_unit");
    return list && list.length
      ? list
      : fallback.map((v) => ({ product_name: group, value: v, label: v }));
  };

  const handleLOVDataFilter = (name: string, type: string) => {
    if (type === "pump_unit") {
      const filterData = pumpUnitLOVData?.filter((data) => {
        return data.product_name == name;
      });
      return filterData;
    } else {
      const filterData = pumpLOVData?.filter((data) => {
        return data.product_name === name;
      });
      return filterData;
    }
  };

  useEffect(() => {
    if (pumpLOVResponse && pumpUnitLOVResponse) {
      const newPumpLOVData = pumpLOVResponse.map((data) => {
        return {
          type_name: data.type_name,
          product_name: data.product_name,
          value: data.data_value,
          label: data.data_value,
        };
      });
      const newPumpUnitLOVData = pumpUnitLOVResponse.map((data) => {
        return {
          type_name: data.type_name,
          product_name: data.product_name,
          value: data.data_value,
          label: data.data_value,
        };
      });

      setPumpLOVData(newPumpLOVData);
      setPumpUnitLOVData(newPumpUnitLOVData);
    }
  }, [pumpLOVResponse, pumpUnitLOVResponse]);

  /* const handleDataSubmit = () => {
    const addData = {
      pump_detail: selectedPump?.pump_id,
      user_detail: userData.user.user_email,
      updated_at: new Date().toISOString(),
      updated_by: userData?.user.user_email,
      created_at: new Date().toISOString(),
      created_by: userData?.user.user_email,
    };
    createMutation.mutate(addData);
  }; */

  /* const handleResetPumpDetail = (data: PumpDetailLOVResponse) => {
    engineerReportCheckForm.reset({
      ...engineerReportCurrentValue,
      pump_lov_id: data.pump_lov_id,
      brand: data.pump_brand,
      pump_code_name: `${data.pump_brand} ${data.pump_model}`,
      model_short: data.pump_model?.split(" ")[0],
      model: data.pump_model,
      pump_model_size: data.model_size,
      pump_design: data.pump_design,
      pump_type_name: data.pump_type,
      stage: data.pump_stage,
      impeller_type: data.pump_impeller_type,
    });
  }; */

  const handleReportCalSubmit = async () => {
    if (reportCheckData.data_cal?.check_id) {
      let data: any = {};
      data["report_data"] = engineerReportCheckCalForm.getValues();
      data["pump_data"] = reportCheckData?.pump_data;

      const response: ReportCheckCalResponse =
        await updateEngineerReportCalCheck.mutateAsync({ data, id: id ?? "" });
      if (response) {
        if (response.calc_flow_ope != null && response.calc_flow_ope !== "") {
          setMeasuredFlowM3h(String(response.calc_flow_ope));
        }
        if (response.calc_head_ope != null && response.calc_head_ope !== "") {
          setMeasuredHeadM(String(response.calc_head_ope));
        }
        engineerReportCheckResultForm.reset({
          ...engineerReportCheckResultForm.getValues(),
          range_30_110_result: response.range_30_110_result,
          range_30_110_suggest: response.range_30_110_suggest,
          npshr_npsha_result: response.npshr_npsha_result,
          npshr_npsha_suggest: response.npshr_npsha_suggest,
          pump_standard_result: response.pump_standard_result,
          pump_standard_suggest: response.pump_standard_suggest,
          power_result: response.power_result,
          power_suggest: response.power_suggest,
          fluid_temp_result: response.fluid_temp_result,
          fluid_temp_suggest: response.fluid_temp_suggest,
          bearing_temp_result: response.bearing_temp_result,
          bearing_temp_suggest: response.bearing_temp_suggest,
        });
        // Operation Head / Shaft Power / Hydraulic Power are auto-generated from
        // the other Cal inputs, not typed in by hand — reflect what the backend
        // computed and saved instead of leaving the stale/empty values on screen.
        engineerReportCheckCalForm.reset({
          ...engineerReportCheckCalForm.getValues(),
          ...(response.calc_head_ope != null
            ? { head_ope: Number(response.calc_head_ope), head_ope_unit: "m" }
            : {}),
          ...(response.calc_shaft_power != null
            ? {
                shaft_ope: Number(response.calc_shaft_power),
                shaft_ope_unit: "kW",
              }
            : {}),
          ...(response.calc_hyd_power != null
            ? {
                hyd_power_measure: Number(response.calc_hyd_power),
                hyd_power_measure_unit: "kW",
              }
            : {}),
          ...(response.calc_head_shut != null
            ? {
                head_shut: Number(response.calc_head_shut),
                head_shut_unit: response.calc_head_shut_unit,
              }
            : {}),
          ...(response.calc_head_max != null
            ? {
                head_max: Number(response.calc_head_max),
                head_max_unit: response.calc_head_max_unit,
              }
            : {}),
          ...(response.calc_npsha != null
            ? { npsha: Number(response.calc_npsha) }
            : {}),
          ...(response.calc_suction_velo != null
            ? {
                suction_fluid_velo: Number(response.calc_suction_velo),
                suction_fluid_velo_unit: "m/s",
              }
            : {}),
          ...(response.calc_discharge_velo != null
            ? {
                discharge_fluid_velo: Number(response.calc_discharge_velo),
                discharge_fluid_velo_unit: "m/s",
              }
            : {}),
        });
      }
    } else {
      let data: any = {
        ...engineerReportCheckCalForm.getValues(),
        check_id: id,
      };
      const response = await createCheckCalMutation.mutateAsync(data);
      const checkResult = response?.data?.data;
      if (checkResult) {
        if (checkResult.calc_flow_ope != null && checkResult.calc_flow_ope !== "") {
          setMeasuredFlowM3h(String(checkResult.calc_flow_ope));
        }
        if (checkResult.calc_head_ope != null && checkResult.calc_head_ope !== "") {
          setMeasuredHeadM(String(checkResult.calc_head_ope));
        }
        engineerReportCheckCalForm.reset({
          ...engineerReportCheckCalForm.getValues(),
          ...(checkResult.calc_head_ope != null
            ? {
                head_ope: Number(checkResult.calc_head_ope),
                head_ope_unit: "m",
              }
            : {}),
          ...(checkResult.calc_shaft_power != null
            ? {
                shaft_ope: Number(checkResult.calc_shaft_power),
                shaft_ope_unit: "kW",
              }
            : {}),
          ...(checkResult.calc_hyd_power != null
            ? {
                hyd_power_measure: Number(checkResult.calc_hyd_power),
                hyd_power_measure_unit: "kW",
              }
            : {}),
          ...(checkResult.calc_head_shut != null
            ? {
                head_shut: Number(checkResult.calc_head_shut),
                head_shut_unit: checkResult.calc_head_shut_unit,
              }
            : {}),
          ...(checkResult.calc_head_max != null
            ? {
                head_max: Number(checkResult.calc_head_max),
                head_max_unit: checkResult.calc_head_max_unit,
              }
            : {}),
          ...(checkResult.calc_npsha != null
            ? { npsha: Number(checkResult.calc_npsha) }
            : {}),
          ...(checkResult.calc_suction_velo != null
            ? {
                suction_fluid_velo: Number(checkResult.calc_suction_velo),
                suction_fluid_velo_unit: "m/s",
              }
            : {}),
          ...(checkResult.calc_discharge_velo != null
            ? {
                discharge_fluid_velo: Number(checkResult.calc_discharge_velo),
                discharge_fluid_velo_unit: "m/s",
              }
            : {}),
        });
      } else {
        console.log("No response data");
      }
    }
  };

  const handleReportVibrationSubmit = () => {
    const formValues = engineerReportCheckVibrationForm.getValues();

    const data: EngineerReportCheckVibe = {
      check_id: id ?? "",

      // Sensor placement (axial axis + angle) per point, so a reopened report swaps axes the same way
      ...sensorConfigToSavedFields(vibrationSensorConfigs),

      //Measure timestamps from vibrationAnalysisData coltime (per plane, already swapped)
      pump_nde_x_date: vibrationAnalysisData.pump_nde?.x.coltime,
      pump_nde_y_date: vibrationAnalysisData.pump_nde?.y.coltime,
      pump_nde_z_date: vibrationAnalysisData.pump_nde?.z.coltime,
      pump_de_x_date: vibrationAnalysisData.pump_de?.x.coltime,
      pump_de_y_date: vibrationAnalysisData.pump_de?.y.coltime,
      pump_de_z_date: vibrationAnalysisData.pump_de?.z.coltime,
      motor_nde_x_date: vibrationAnalysisData.motor_nde?.x.coltime,
      motor_nde_y_date: vibrationAnalysisData.motor_nde?.y.coltime,
      motor_nde_z_date: vibrationAnalysisData.motor_nde?.z.coltime,
      motor_de_x_date: vibrationAnalysisData.motor_de?.x.coltime,
      motor_de_y_date: vibrationAnalysisData.motor_de?.y.coltime,
      motor_de_z_date: vibrationAnalysisData.motor_de?.z.coltime,

      // Velocity RMS
      v_pump_nde_h: vibrationAnalysisData.pump_nde?.x.velocity.rms?.toString(),
      v_pump_nde_v: vibrationAnalysisData.pump_nde?.z.velocity.rms?.toString(),
      v_pump_nde_a: vibrationAnalysisData.pump_nde?.y.velocity.rms?.toString(),
      v_pump_de_h: vibrationAnalysisData.pump_de?.x.velocity.rms?.toString(),
      v_pump_de_v: vibrationAnalysisData.pump_de?.z.velocity.rms?.toString(),
      v_pump_de_a: vibrationAnalysisData.pump_de?.y.velocity.rms?.toString(),
      v_motor_nde_h:
        vibrationAnalysisData.motor_nde?.x.velocity.rms?.toString(),
      v_motor_nde_v:
        vibrationAnalysisData.motor_nde?.z.velocity.rms?.toString(),
      v_motor_nde_a:
        vibrationAnalysisData.motor_nde?.y.velocity.rms?.toString(),
      v_motor_de_h: vibrationAnalysisData.motor_de?.x.velocity.rms?.toString(),
      v_motor_de_v: vibrationAnalysisData.motor_de?.z.velocity.rms?.toString(),
      v_motor_de_a: vibrationAnalysisData.motor_de?.y.velocity.rms?.toString(),

      // Acceleration RMS
      a_pump_nde_h:
        vibrationAnalysisData.pump_nde?.x.acceleration.rms?.toString(),
      a_pump_nde_v:
        vibrationAnalysisData.pump_nde?.z.acceleration.rms?.toString(),
      a_pump_nde_a:
        vibrationAnalysisData.pump_nde?.y.acceleration.rms?.toString(),
      a_pump_de_h:
        vibrationAnalysisData.pump_de?.x.acceleration.rms?.toString(),
      a_pump_de_v:
        vibrationAnalysisData.pump_de?.z.acceleration.rms?.toString(),
      a_pump_de_a:
        vibrationAnalysisData.pump_de?.y.acceleration.rms?.toString(),
      a_motor_nde_h:
        vibrationAnalysisData.motor_nde?.x.acceleration.rms?.toString(),
      a_motor_nde_v:
        vibrationAnalysisData.motor_nde?.z.acceleration.rms?.toString(),
      a_motor_nde_a:
        vibrationAnalysisData.motor_nde?.y.acceleration.rms?.toString(),
      a_motor_de_h:
        vibrationAnalysisData.motor_de?.x.acceleration.rms?.toString(),
      a_motor_de_v:
        vibrationAnalysisData.motor_de?.z.acceleration.rms?.toString(),
      a_motor_de_a:
        vibrationAnalysisData.motor_de?.y.acceleration.rms?.toString(),

      // Displacement RMS
      d_pump_nde_h:
        vibrationAnalysisData.pump_nde?.x.displacement.rms?.toString(),
      d_pump_nde_v:
        vibrationAnalysisData.pump_nde?.z.displacement.rms?.toString(),
      d_pump_nde_a:
        vibrationAnalysisData.pump_nde?.y.displacement.rms?.toString(),
      d_pump_de_h:
        vibrationAnalysisData.pump_de?.x.displacement.rms?.toString(),
      d_pump_de_v:
        vibrationAnalysisData.pump_de?.z.displacement.rms?.toString(),
      d_pump_de_a:
        vibrationAnalysisData.pump_de?.y.displacement.rms?.toString(),
      d_motor_nde_h:
        vibrationAnalysisData.motor_nde?.x.displacement.rms?.toString(),
      d_motor_nde_v:
        vibrationAnalysisData.motor_nde?.z.displacement.rms?.toString(),
      d_motor_nde_a:
        vibrationAnalysisData.motor_nde?.y.displacement.rms?.toString(),
      d_motor_de_h:
        vibrationAnalysisData.motor_de?.x.displacement.rms?.toString(),
      d_motor_de_v:
        vibrationAnalysisData.motor_de?.z.displacement.rms?.toString(),
      d_motor_de_a:
        vibrationAnalysisData.motor_de?.y.displacement.rms?.toString(),

      // Temp.
      temp_pump_nde: formValues.temp_pump_nde,
      temp_pump_de: formValues.temp_pump_de,
      temp_motor_nde: formValues.temp_motor_nde,
      temp_motor_de: formValues.temp_motor_de,
      env_vibration: formValues.env_vibration,
    };

    console.log("handleReportVibrationSubmit data:", data);

    if (reportCheckData.data_vibe?.check_id) {
      updateEngineerReportVibeCheck.mutate({ data, id: id ?? "" });
    } else {
      createEngineerReportVibeCheck.mutate(data);
    }
  };

  const handleReportVisualSubmit = () => {
    let data = engineerReportCheckVisualForm.getValues();
    if (reportCheckData.data_visual?.check_id) {
      updateEngineerReportVisualCheck.mutate({ data, id: id ?? "" });
    } else {
      data["check_id"] = id ?? "";
      createEngineerReportVisualCheck.mutate(data);
    }
  };

  const handleReportResultSubmit = () => {
    let report_result_data = engineerReportCheckResultForm.getValues();
    report_result_data["check_id"] = id ?? "";
    const check_result_id = reportCheckData.data_result?.check_result_id;
    if (check_result_id && check_result_id !== "") {
      updateEngineerReportResultCheck.mutate({
        data: report_result_data,
        id: check_result_id,
      });
    } else {
      createEngineerReportResultCheck.mutate(report_result_data);
    }
  };

  useEffect(() => {
    if (reportCheckData) {
      console.log("report check data", reportCheckData);
      // Fill from the saved data's keys (the schema), not form.getValues():
      // the forms have no defaultValues, so before the fields have mounted
      // getValues() is empty and nothing would be filled (a race with the
      // other loaders — the page sometimes opened with every field blank).
      const calCheckFormData = engineerReportCheckCalForm.getValues();
      const vibeCheckFormData = engineerReportCheckVibrationForm.getValues();
      const visualCheckFormData = engineerReportCheckVisualForm.getValues();
      const resultCheckFormData = engineerReportCheckResultForm.getValues();
      if (reportCheckData.data_cal.check_id) {
        for (const key of Object.keys(EngineerReportCheckCalSchema.shape)) {
          const formKey = key as keyof typeof calCheckFormData; // Force the type

          if (reportCheckData.data_cal[formKey]) {
            engineerReportCheckCalForm.setValue(
              formKey,
              reportCheckData.data_cal[formKey],
            );
          }
        }
      }
      if (reportCheckData.data_vibe.check_id) {
        for (const key of Object.keys(EngineerReportCheckVibrationSchema.shape)) {
          const formKey = key as keyof typeof vibeCheckFormData; // Force the type

          if (reportCheckData.data_vibe[formKey]) {
            engineerReportCheckVibrationForm.setValue(
              formKey,
              reportCheckData.data_vibe[formKey],
            );
          }
        }
      }
      if (reportCheckData.data_visual.check_id) {
        for (const key of Object.keys(EngineerReportCheckVisualSchema.shape)) {
          const formKey = key as keyof typeof visualCheckFormData; // Force the type

          if (reportCheckData.data_visual[formKey]) {
            engineerReportCheckVisualForm.setValue(
              formKey,
              reportCheckData.data_visual[formKey],
            );
          }
        }
      }
      if (reportCheckData.data_result.check_id) {
        for (const key of Object.keys(EngineerReportCheckResultSchema.shape)) {
          const formKey = key as keyof typeof resultCheckFormData; // Force the type

          if (reportCheckData.data_result[formKey]) {
            engineerReportCheckResultForm.setValue(
              formKey,
              reportCheckData.data_result[formKey],
            );
          }
        }
      }
    }
  }, [reportCheckData]);

  const [showAdvancedElectrical, setShowAdvancedElectrical] = useState(false);

  const handleVisualCheckListRender = (pump_type: string) => {
    const visual_check_list = [
      {
        check: "bolt_check",
        remark: "bolt_remark",
        label: "Bolt",
      },
      {
        check: "electrical_check",
        remark: "electrical_remark",
        label: "Electrical",
      },
      {
        check: "corrosion_check",
        remark: "corrosion_remark",
        label: "Corrosion",
      },
      {
        check: "oil_grease_check",
        remark: "oil_grease_remark",
        label: "Oil & Grease",
      },
      { check: "oil_check", remark: "oil_remark", label: "Oil" },
      {
        check: "painting_check",
        remark: "painting_remark",
        label: "Painting",
      },
      {
        check: "cleanness_check",
        remark: "cleanness_remark",
        label: "Cleanness",
      },
      {
        check: "chemical_clogging_check",
        remark: "chemical_clogging_remark",
        label: "Chemical Clogging",
      },
      {
        check: "suction_valve_check",
        remark: "suction_valve_remark",
        label: "Suction Valve",
      },
      {
        check: "discharge_valve_check",
        remark: "discharge_valve_remark",
        label: "Discharge Valve",
      },
      {
        check: "hydraulic_air_check",
        remark: "hydraulic_air_remark",
        label: "Hydraulic Air",
      },
      {
        check: "air_supply_check",
        remark: "air_supply_remark",
        label: "Air Supply",
      },
      {
        check: "air_filter_check",
        remark: "air_filter_remark",
        label: "Air Filter",
      },
      {
        check: "air_filter_condense_check",
        remark: "air_filter_condense_remark",
        label: "Air Filter Condense",
      },
      {
        check: "mechanical_check",
        remark: "mechanical_remark",
        label: "Mechanical",
      },
      {
        check: "coupling_check",
        remark: "coupling_remark",
        label: "Coupling",
      },
      {
        check: "gap_check",
        remark: "gap_remark",
        label: "Gap",
      },
      {
        check: "seal_check",
        remark: "seal_remark",
        label: "Seal",
      },
      {
        check: "alignment_check",
        remark: "alignment_remark",
        label: "Alignment",
      },
      {
        check: "rotate_hand_check",
        remark: "rotate_hand_remark",
        label: "Rotate by Hand",
      },
      {
        check: "rotating_check",
        remark: "rotating_remark",
        label: "Rotating",
      },
      {
        check: "noise_run_check",
        remark: "noise_run_remark",
        label: "Noise (Run)",
      },
      {
        check: "noise_check",
        remark: "noise_remark",
        label: "Noise",
      },
      {
        check: "oil_run_check",
        remark: "oil_run_remark",
        label: "Oil (Run)",
      },
      {
        check: "leakage_run_check",
        remark: "leakage_run_remark",
        label: "Leakage (Run)",
      },
      {
        check: "impeller_stutter_check",
        remark: "impeller_stutter_remark",
        label: "Impeller Stutter",
      },
      {
        check: "cavitation_run_check",
        remark: "cavitation_run_remark",
        label: "Cavitation (Run)",
      },
      {
        check: "other_leakage_check",
        remark: "other_leakage_remark",
        label: "Other Leakage",
      },
      {
        check: "non_re_valve_check",
        remark: "non_re_valve_remark",
        label: "Non-Return Valve",
      },
    ] as const;

    switch (pump_type) {
      case "Agitator":
        return visual_check_list.filter((item) =>
          [
            "bolt_check",
            "corrosion_check",
            "oil_grease_check",
            "painting_check",
            "cleanness_check",
            "chemical_clogging_check",
            "mechanical_check",
            "coupling_check",
            "seal_check",
            "impeller_stutter_check",
            "noise_run_check",
            "leakage_run_check",
          ].includes(item.check),
        );

      case "Centrifugal":
      case "Gear":
      case "Have": // Grouping similar types
        return visual_check_list.filter((item) =>
          [
            "bolt_check",
            "corrosion_check",
            "oil_grease_check",
            "painting_check",
            "cleanness_check",
            "mechanical_check",
            "coupling_check",
            "gap_check",
            "seal_check",
            "alignment_check",
            "rotate_hand_check",
            "noise_run_check",
            "leakage_run_check",
            "cavitation_run_check",
          ].includes(item.check),
        );

      case "Metering Hydraulic":
        return visual_check_list.filter((item) =>
          [
            "bolt_check",
            "corrosion_check",
            "painting_check",
            "cleanness_check",
            "chemical_clogging_check",
            "suction_valve_check",
            "discharge_valve_check",
            "hydraulic_air_check",
            "seal_check",
            "noise_run_check",
            "other_leakage_check",
          ].includes(item.check),
        );

      case "Metering Mechanical":
        return visual_check_list.filter((item) =>
          [
            "bolt_check",
            "corrosion_check",
            "painting_check",
            "cleanness_check",
            "chemical_clogging_check",
            "suction_valve_check",
            "discharge_valve_check",
            "air_supply_check",
            "air_filter_check",
            "air_filter_condense_check",
            "seal_check",
            "other_leakage_check",
            "noise_run_check",
          ].includes(item.check),
        );

      case "Submersible":
        return visual_check_list.filter((item) =>
          [
            "electrical_check",
            "corrosion_check",
            "cleanness_check",
            "mechanical_check",
          ].includes(item.check),
        );

      case "Vacuum":
        return visual_check_list.filter((item) =>
          [
            "bolt_check",
            "corrosion_check",
            "oil_grease_check",
            "painting_check",
            "cleanness_check",
            "air_filter_condense_check",
            "mechanical_check",
            "coupling_check",
            "gap_check",
            "seal_check",
            "rotate_hand_check",
            "other_leakage_check",
            "non_re_valve_check",
            "noise_run_check",
            "leakage_run_check",
            "cavitation_run_check",
          ].includes(item.check),
        );

      default:
        return [];
    }
  };

  return (
    <div className="flex-1 space-y-4 px-0 pb-10 pt-2 md:px-2 xl:px-6">
      <div className="space-y-2">
        <Link
          to="/analytic/report"
          search={{ id: reportCheckData?.pump_data?.pump_id ?? id }}
          className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground/80 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to reports
        </Link>
        <div>
          <h2 className="text-2xl font-bold tracking-tight xl:text-3xl">
            Report{reportCheckData?.pump_data?.pump_code_name ? ` — ${reportCheckData.pump_data.pump_code_name}` : ""}
          </h2>
          {reportCheckData?.pump_data?.tag_no && (
            <p className="mt-1 text-sm text-muted-foreground/80">Tag {reportCheckData.pump_data.tag_no}</p>
          )}
        </div>
      </div>
      <FormLoader items={[{ label: "Report data", query: reportCheckDataQuery }, { label: "Pump LOV list", query: pumpLOVResponseQuery }, { label: "Unit list", query: pumpUnitLOVResponseQuery }]} sections={3} rows={6}>
      <div className="space-y-5">
      <ReportSectionNav
        sections={[
          { id: "sec-operating", label: "Operating condition" },
          { id: "sec-vibration", label: "Vibration" },
          { id: "sec-temperature", label: "Temperature" },
          { id: "sec-visual", label: "Visual check" },
          { id: "sec-result", label: "Result" },
          { id: "sec-summary", label: "Summary" },
        ]}
      />
      <ReportCard id="sec-operating">
          <Form {...engineerReportCheckCalForm}>
            <form
              onSubmit={engineerReportCheckCalForm.handleSubmit(
                handleReportCalSubmit,
                (errors) => {
                  console.log("Validation Errors:", [
                    errors,
                    engineerReportCheckCalForm.getValues(),
                  ]);
                  toast.error("Validation Errors");
                },
              )}
            >
              <div className="flex flex-col">
                {/* Report data */}
                <div className="text-foreground dark:text-foreground grow flex-1">
                  <ReportSection number={1} title="Pump Operating Condition" description="Readings taken with the pump running at its normal duty point.">
                    <div className={fieldGridClass}>
                      <div className="contents">
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="test_speed"
                          unitName="test_speed_unit"
                          label="Speed"
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_speed", "pump_unit") || []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="suction_pres_ope"
                          unitName="suction_pres_ope_unit"
                          label="Suction Pressure"
                          type="float"
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_pressure", "pump_unit") ||
                            []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="discharge_pres_ope"
                          unitName="discharge_pres_ope_unit"
                          label="Discharge Pressure"
                          type="float"
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_pressure", "pump_unit") ||
                            []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="diff_pres_ope"
                          unitName="diff_pres_ope_unit"
                          label="Difference Pressure"
                          type="float"
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_pressure", "pump_unit") ||
                            []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="flow_ope"
                          unitName="flow_ope_unit"
                          label="Flow"
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_flow", "pump_unit") || []
                          }
                          optional
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="env_temp"
                          unitName="env_temp_unit"
                          label="Temperature"
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_temp", "pump_unit") || []
                          }
                        />
                      </div>
                      <div className="contents">
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="current_i1_ope"
                          unitName="current_i1_ope_unit"
                          label="Current I1"
                          className="flex-1 min-w-[260px]"
                          unitItems={unitsOrDefault("unit_current", ["A"])}
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="current_i2_ope"
                          unitName="current_i2_ope_unit"
                          label="Current I2"
                          className="flex-1 min-w-[260px]"
                          unitItems={unitsOrDefault("unit_current", ["A"])}
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="current_i3_ope"
                          unitName="current_i3_ope_unit"
                          label="Current I3"
                          className="flex-1 min-w-[260px]"
                          unitItems={unitsOrDefault("unit_current", ["A"])}
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="i_avg_ope"
                          unitName="i_avg_ope_unit"
                          label="Average Current"
                          className="flex-1 min-w-[260px]"
                          unitItems={unitsOrDefault("unit_current", ["A"])}
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="v_avg_ope"
                          unitName="v_avg_ope_unit"
                          label="Average Voltage"
                          className="flex-1 min-w-[260px]"
                          unitItems={unitsOrDefault("unit_voltage", ["V"])}
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="motor_power"
                          unitName="motor_power_unit"
                          label="Motor Power"
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_power", "pump_unit") || []
                          }
                        />
                      </div>
                    </div>
                    <div className={fieldGridClass}>
                      <div className="contents">
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="bearing_housing_temp"
                          unitName="bearing_housing_temp_unit"
                          label="Bearing Housing Temp."
                          placeholder="Bearing housing temperature"
                          type="float"
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_temp", "pump_unit") || []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="liquid_temp"
                          unitName="liquid_temp_unit"
                          label="Liquid Temperature"
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_temp", "pump_unit") || []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="head_ope"
                          unitName="head_ope_unit"
                          label="Head"
                          auto
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_head", "pump_unit") || []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="head_max"
                          unitName="head_max_unit"
                          label="Max Head"
                          auto
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_head", "pump_unit") || []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="head_shut"
                          unitName="head_shut_unit"
                          label="Shut Off Head"
                          auto
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_head", "pump_unit") || []
                          }
                        />
                      </div>
                      <div className="contents">
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="hyd_power_measure"
                          unitName="hyd_power_measure_unit"
                          label="Hydraulic Power"
                          auto
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_power", "pump_unit") || []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="shaft_ope"
                          unitName="shaft_ope_unit"
                          label="Shaft Power"
                          auto
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_power", "pump_unit") || []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="npsha_actual"
                          unitName="npsha_actual_unit"
                          label="Actual NPSHa"
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_npshr", "pump_unit") || []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="npsha"
                          unitName="npsha_unit"
                          label="NPSHa"
                          auto
                          className="flex-1 min-w-[260px]"
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="suction_fluid_velo"
                          unitName="suction_fluid_velo_unit"
                          label="Suction Fluid Velocity"
                          auto
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_velocity", "pump_unit") ||
                            []
                          }
                        />
                        <MeasurementField
                          control={engineerReportCheckCalForm.control}
                          name="discharge_fluid_velo"
                          unitName="discharge_fluid_velo_unit"
                          label="Discharge Fluid Velocity"
                          auto
                          className="flex-1 min-w-[260px]"
                          unitItems={
                            handleLOVDataFilter("unit_velocity", "pump_unit") ||
                            []
                          }
                        />
                      </div>
                    </div>

                    <MeasurementField
                      control={engineerReportCheckCalForm.control}
                      name="remarks"
                      label="Remarks"
                      type="text"
                    />

                    <Collapsible
                      open={showAdvancedElectrical}
                      onOpenChange={setShowAdvancedElectrical}
                    >
                      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-lg border border-dashed border-border/80 bg-muted/20 px-4 py-2.5 text-left text-sm font-medium hover:bg-muted/40 data-[state=open]:rounded-b-none data-[state=open]:border-b-0">
                        Advanced Electrical Readings (Voltage / Insulation /
                        Winding Current & Temp)
                      </CollapsibleTrigger>
                      <CollapsibleContent className="rounded-b-lg border border-t-0 border-dashed border-border/80 p-4">
                        <MeasurementGrid>
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="voltage_uv"
                            label="Voltage U-V"
                            placeholder="Line-to-line voltage between phase U and phase V"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="voltage_vw"
                            label="Voltage V-W"
                            placeholder="Line-to-line voltage between phase V and phase W"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="voltage_uw"
                            label="Voltage U-W"
                            placeholder="Line-to-line voltage between phase U and phase W"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="voltage_un"
                            label="Voltage U-N"
                            placeholder="Line-to-neutral voltage for phase U"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="voltage_vn"
                            label="Voltage V-N"
                            placeholder="Line-to-neutral voltage for phase V"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="voltage_wn"
                            label="Voltage W-N"
                            placeholder="Line-to-neutral voltage for phase W"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="insulation_uv"
                            label="Insulation U-V"
                            placeholder="Insulation resistance between the windings of phase U and phase V"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="insulation_winding_ux"
                            label="Insulation U1-U2"
                            placeholder="Insulation resistance between the windings of phase U1 and phase U2"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="insulation_vw"
                            label="Insulation V-W"
                            placeholder="Insulation resistance between the windings of phase V and phase W"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="insulation_winding_vy"
                            label="Insulation V1-V2"
                            placeholder="Insulation resistance between the windings of phase V1 and phase V2"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="insulation_uw"
                            label="Insulation U-W"
                            placeholder="Insulation resistance between the windings of phase U and phase W"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="insulation_winding_wz"
                            label="Insulation W1-W2"
                            placeholder="Insulation resistance between the windings of phase W1 and phase W2"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="insulation_un"
                            label="Insulation U-Ground"
                            placeholder="Insulation resistance between the winding of phase U and neutral (ground)"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="insulation_vn"
                            label="Insulation V-Ground"
                            placeholder="Insulation resistance between the winding of phase V and neutral (ground)"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="insulation_wn"
                            label="Insulation W-Ground"
                            placeholder="Insulation resistance between the winding of phase W and neutral (ground)"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="current_u1"
                            label="Current U1"
                            placeholder="Current drawn by the first winding of phase U"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="current_v1"
                            label="Current V1"
                            placeholder="Current drawn by the first winding of phase V"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="current_w1"
                            label="Current W1"
                            placeholder="Current drawn by the first winding of phase W"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="current_u2"
                            label="Current U2"
                            placeholder="Current drawn by the first winding of phase U"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="current_v2"
                            label="Current V2"
                            placeholder="Current drawn by the first winding of phase V"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="current_w2"
                            label="Current W2"
                            placeholder="Current drawn by the first winding of phase W"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="Temp_u1"
                            label="Temp U1"
                            placeholder="Temperature of the first winding of phase U"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="Temp_v1"
                            label="Temp V1"
                            placeholder="Temperature of the first winding of phase V"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="Temp_w1"
                            label="Temp W1"
                            placeholder="Temperature of the first winding of phase W"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="Temp_u2"
                            label="Temp U2"
                            placeholder="Temperature of the first winding of phase U"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="Temp_v2"
                            label="Temp V2"
                            placeholder="Temperature of the first winding of phase V"
                          />
                          <MeasurementField
                            control={engineerReportCheckCalForm.control}
                            name="Temp_w2"
                            label="Temp W2"
                            placeholder="Temperature of the first winding of phase W"
                          />
                        </MeasurementGrid>
                      </CollapsibleContent>
                    </Collapsible>
                  </ReportSection>
                </div>
                <ReportSectionFooter label="Save operating condition" />
              </div>
            </form>
          </Form>
      </ReportCard>
      <ReportCard id="sec-vibration">
          <Form {...engineerReportCheckVibrationForm}>
            <form
              onSubmit={engineerReportCheckVibrationForm.handleSubmit(
                handleReportVibrationSubmit,
                (errors) => {
                  console.log("Validation Errors:", [
                    errors,
                    engineerReportCheckVibrationForm.getValues(),
                  ]);
                  toast.error("Validation Errors");
                },
              )}
            >
              <div className="flex flex-col">
                {/* Report data */}
                <div className="text-foreground dark:text-foreground grow flex-1">
                  <VibrationCheckSection
                    onVibrationAnalysisDataChange={setVibrationAnalysisData}
                    savedVibeData={reportCheckData?.data_vibe}
                    onSensorConfigChange={setVibrationSensorConfigs}
                  />
                  <div id="sec-temperature" className="scroll-mt-28 border-t border-border/40">
                    <FormSection
                      number={3}
                      first
                      title="Temperature & Environment"
                      description="Bearing housing temperatures taken during the vibration run."
                      control={engineerReportCheckVibrationForm.control}
                      fields={["temp_pump_de", "temp_pump_nde", "env_vibration", "temp_motor_de", "temp_motor_nde"]}
                    >
                      <NumberField
                        control={engineerReportCheckVibrationForm.control}
                        name="temp_pump_de"
                        label="Pump DE"
                        unit="°C"
                        placeholder="e.g. 65"
                        help="Pump drive end bearing"
                      />
                      <NumberField
                        control={engineerReportCheckVibrationForm.control}
                        name="temp_pump_nde"
                        label="Pump NDE"
                        unit="°C"
                        placeholder="e.g. 65"
                        help="Pump non-drive end bearing"
                      />
                      <NumberField
                        control={engineerReportCheckVibrationForm.control}
                        name="env_vibration"
                        label="Environmental vibration"
                        unit="mm/s"
                        placeholder="e.g. 0.5"
                        help="Base / floor, pump off"
                      />
                      <NumberField
                        control={engineerReportCheckVibrationForm.control}
                        name="temp_motor_de"
                        label="Motor DE"
                        unit="°C"
                        placeholder="e.g. 70"
                        help="Motor drive end bearing"
                      />
                      <NumberField
                        control={engineerReportCheckVibrationForm.control}
                        name="temp_motor_nde"
                        label="Motor NDE"
                        unit="°C"
                        placeholder="e.g. 70"
                        help="Motor non-drive end bearing"
                      />
                    </FormSection>
                  </div>
                </div>
                <ReportSectionFooter label="Save vibration & temperature" />
              </div>
            </form>
          </Form>
      </ReportCard>
      <ReportCard id="sec-visual">
          <Form {...engineerReportCheckVisualForm}>
            <form
              onSubmit={engineerReportCheckVisualForm.handleSubmit(
                handleReportVisualSubmit,
                (errors) => {
                  console.log("Validation Errors:", [
                    errors,
                    engineerReportCheckVisualForm.getValues(),
                  ]);
                  toast.error("Validation Errors");
                },
              )}
            >
              <div className="flex flex-col">
                {/* Report data */}
                <div className="text-foreground dark:text-foreground grow flex-1">
                  <ReportSection number={4} title="Visual Check" description="Status and a remark for each item checked on site.">
                    <div className={fieldGridClass}>
                      <div className="contents">
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="axial_hand_check"
                          remarkName="axial_hand_remark"
                          label="Axial Hand"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="electricity_check"
                          remarkName="electricity_remark"
                          label="Electricity"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="service_check"
                          remarkName="service_remark"
                          label="Service"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="leakage_check"
                          remarkName="leakage_remark"
                          label="Leakage"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="oil_grease_run_check"
                          remarkName="oil_grease_run_remark"
                          label="Oil/Grease (Run)"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="mechanical_run_check"
                          remarkName="mechanical_run_remark"
                          label="Mechanical (Run)"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="corrosion_run_check"
                          remarkName="corrosion_run_remark"
                          label="Corrosion (Run)"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                      </div>
                      <div className="contents">
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="suction_valve_run_check"
                          remarkName="suction_valve_run_remark"
                          label="Suction Valve (Run)"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="discharge_valve_run_check"
                          remarkName="discharge_valve_run_remark"
                          label="Discharge Valve (Run)"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="painting_run_check"
                          remarkName="painting_run_remark"
                          label="Painting (Run)"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="electric_connectivity_run_check"
                          remarkName="electric_connectivity_run_remark"
                          label="Electric Connectivity (Run)"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="service_piping_run_check"
                          remarkName="service_piping_run_remark"
                          label="Service Piping (Run)"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="bolt_nut_run_check"
                          remarkName="bolt_nut_run_remark"
                          label="Bolt & Nut (Run)"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                        <CheckField
                          control={engineerReportCheckVisualForm.control}
                          name="barrier_fluid_run_pres_check"
                          remarkName="barrier_fluid_run_pres_remark"
                          label="Barrier Fluid (Run)"
                          statusItems={
                            handleLOVDataFilter("visual_check", "report_data") ||
                            []
                          }
                        />
                      </div>
                    </div>

                    {/* Varies check items by pump type can be added here following the same pattern */}

                    <MeasurementGrid>
                      {handleVisualCheckListRender(
                        reportCheckData?.pump_data.pump_type_name,
                      ).map((item) =>
                        item.check ? (
                          <CheckField
                            key={item.check}
                            control={engineerReportCheckVisualForm.control}
                            name={item.check}
                            remarkName={item.remark}
                            label={item.label}
                            statusItems={
                              handleLOVDataFilter(
                                "visual_check",
                                "report_data",
                              ) || []
                            }
                          />
                        ) : null,
                      )}
                    </MeasurementGrid>

                    <MeasurementField
                      control={engineerReportCheckVisualForm.control}
                      name="remarks_check"
                      label="Remark"
                      type="text"
                    />
                  </ReportSection>
                </div>
                <ReportSectionFooter label="Save visual check" />
              </div>
            </form>
          </Form>
      </ReportCard>
      <ReportCard id="sec-result">
          <Form {...engineerReportCheckResultForm}>
            <form
              onSubmit={engineerReportCheckResultForm.handleSubmit(
                handleReportResultSubmit,
                (errors) => {
                  console.log("Validation Errors:", [
                    errors,
                    engineerReportCheckResultForm.getValues(),
                  ]);
                  toast.error("Validation Errors");
                },
              )}
            >
              <div className="flex flex-col">
                {/* Report data */}
                <div className="text-foreground dark:text-foreground grow flex-1">
                  <ReportSection number={5} title="Result" description="Calculated suggestions — edit them where your judgement differs.">
                    {!hasOperatingPoint ? (
                      <div
                        role="status"
                        className="flex h-[340px] w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-muted/40 text-center"
                      >
                        <span className="text-sm font-semibold text-muted-foreground">
                          Operating point required to calculate
                        </span>
                        <span className="max-w-sm text-xs text-muted-foreground/80">
                          Fill in and save the Pump Operating Condition (section 1). The graph is drawn from this report’s
                          measured flow and head.
                        </span>
                      </div>
                    ) : curveError ? (
                      <div className="text-sm text-destructive">
                        {curveError}
                      </div>
                    ) : (
                      <HeadFlowGraph
                        format={curveData?.curve_format}
                        chartData={
                          curveData
                            ? [
                                ...(curveData.desire_imp_curve_data ?? []),
                                // min_imp_curve_data/max_imp_curve_data come
                                // back as bare {flow, head} points with no
                                // imp_dia — tag them so HeadFlowGraph groups
                                // each into its own curve line, the same
                                // min/max impeller envelope the PDF report
                                // draws around the desired-diameter curve.
                                ...(curveData.min_imp_curve_data ?? []).map(
                                  (p: any) => ({
                                    ...p,
                                    imp_dia: curveData.min_imp_dia,
                                  }),
                                ),
                                ...(curveData.max_imp_curve_data ?? []).map(
                                  (p: any) => ({
                                    ...p,
                                    imp_dia: curveData.max_imp_dia,
                                  }),
                                ),
                                ...(curveData.efficiency_curve_data ?? []),
                                curveData.min_flow_point,
                                curveData.max_flow_point,
                                curveData.operation_point,
                                curveData.bep_point,
                              ].filter(Boolean)
                            : []
                        }
                        scatter={false}
                        isLoading={getCalPumpData.isPending}
                        isError={getCalPumpData.isError}
                        recommendedRange={curveData?.recommended_range}
                      />
                    )}
                    <MeasurementGrid>
                      <MeasurementField
                        control={engineerReportCheckResultForm.control}
                        name="speed_suggest"
                        label="Speed Suggest"
                        type="text"
                        auto
                        editable
                      />
                      <MeasurementField
                        control={engineerReportCheckResultForm.control}
                        name="flow_suggest"
                        label="Flow Suggest"
                        type="text"
                        auto
                        editable
                      />
                      <MeasurementField
                        control={engineerReportCheckResultForm.control}
                        name="npshr_suggest"
                        label="NPSHr Suggest"
                        type="text"
                        auto
                        editable
                      />
                      <MeasurementField
                        control={engineerReportCheckResultForm.control}
                        name="velocity_suggest"
                        label="Velocity Suggest"
                        type="text"
                        auto
                        editable
                      />
                      <MeasurementField
                        control={engineerReportCheckResultForm.control}
                        name="boiling_point_suggest"
                        label="Boiling Point Suggest"
                        type="text"
                        auto
                        editable
                      />
                      <MeasurementField
                        control={engineerReportCheckResultForm.control}
                        name="current_suggest"
                        label="Current Suggest"
                        type="text"
                        auto
                        editable
                      />
                      <MeasurementField
                        control={engineerReportCheckResultForm.control}
                        name="api_suggest"
                        label="API Suggest"
                        type="text"
                        auto
                        editable
                      />
                      <MeasurementField
                        control={engineerReportCheckResultForm.control}
                        name="buffer_suggest"
                        label="Buffer Suggest"
                        type="text"
                        auto
                        editable
                      />
                      <MeasurementField
                        control={engineerReportCheckResultForm.control}
                        name="bearing_suggest"
                        label="Bearing Suggest"
                        type="text"
                        auto
                        editable
                      />
                      <MeasurementField
                        control={engineerReportCheckResultForm.control}
                        name="vibration_suggest"
                        label="Vibration Suggest"
                        type="text"
                        auto
                        editable
                      />
                      <MeasurementField
                        control={engineerReportCheckResultForm.control}
                        name="timestamp"
                        label="Bearing Temp. Suggest"
                        type="text"
                        auto
                        editable
                      />
                      <StackedTextField
                        control={engineerReportCheckResultForm.control}
                        label="Range 30-110"
                        fields={[
                          {
                            name: "range_30_110_result",
                            placeholder: "Result",
                            auto: true,
                          },
                          {
                            name: "range_30_110_suggest",
                            placeholder: "Suggest",
                            auto: true,
                          },
                          {
                            name: "range_30_110_remark",
                            placeholder: "Remark",
                          },
                        ]}
                      />
                      <StackedTextField
                        control={engineerReportCheckResultForm.control}
                        label="NPSHr / NPSHa"
                        fields={[
                          {
                            name: "npshr_npsha_result",
                            placeholder: "Result",
                            auto: true,
                          },
                          {
                            name: "npshr_npsha_suggest",
                            placeholder: "Suggest",
                            auto: true,
                          },
                          { name: "npshr_npsha_remark", placeholder: "Remark" },
                        ]}
                      />
                      <StackedTextField
                        control={engineerReportCheckResultForm.control}
                        label="Pump Standard"
                        fields={[
                          {
                            name: "pump_standard_result",
                            placeholder: "Result",
                            auto: true,
                          },
                          {
                            name: "pump_standard_suggest",
                            placeholder: "Suggest",
                            auto: true,
                          },
                          {
                            name: "pump_standard_remark",
                            placeholder: "Remark",
                          },
                        ]}
                      />
                      <StackedTextField
                        control={engineerReportCheckResultForm.control}
                        label="Power"
                        fields={[
                          {
                            name: "power_result",
                            placeholder: "Result",
                            auto: true,
                          },
                          {
                            name: "power_suggest",
                            placeholder: "Suggest",
                            auto: true,
                          },
                          { name: "power_remark", placeholder: "Remark" },
                        ]}
                      />
                      <StackedTextField
                        control={engineerReportCheckResultForm.control}
                        label="Fluid Temperature"
                        fields={[
                          {
                            name: "fluid_temp_result",
                            placeholder: "Result",
                            auto: true,
                          },
                          {
                            name: "fluid_temp_suggest",
                            placeholder: "Suggest",
                            auto: true,
                          },
                          { name: "fluid_temp_remark", placeholder: "Remark" },
                        ]}
                      />
                      <StackedTextField
                        control={engineerReportCheckResultForm.control}
                        label="Bearing Temperature"
                        fields={[
                          {
                            name: "bearing_temp_result",
                            placeholder: "Result",
                            auto: true,
                          },
                          {
                            name: "bearing_temp_suggest",
                            placeholder: "Suggest",
                            auto: true,
                          },
                          {
                            name: "bearing_temp_remark",
                            placeholder: "Remark",
                          },
                        ]}
                      />
                      <div className="col-span-full flex flex-col gap-4 py-2 lg:flex-row [&>div]:min-w-0 [&>div]:flex-1">
                      <Table className="border-r">
                        <TableHeader>
                          <TableRow className="border border-none hover:bg-transparent">
                            <TableHead colSpan={1} className="w-8"></TableHead>
                            <TableHead colSpan={1} className="w-[150px]"></TableHead>
                            <TableHead colSpan={2} className="text-center border">
                              Pump
                            </TableHead>
                          </TableRow>
                          <TableRow className="hover:bg-transparent">
                            <TableCell colSpan={1}></TableCell>
                            <TableHead colSpan={1}></TableHead>
                            <TableHead colSpan={1} className="text-center border-x">
                              NDE
                            </TableHead>
                            <TableHead colSpan={1} className="text-center">
                              DE
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody className="border">
                          <TableCell rowSpan={3} className="text-center align-middle border-r">
                            <div className="rotate-[-90deg] whitespace-nowrap">
                              Axial
                            </div>
                          </TableCell>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Acceleration
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_pump_nde_a_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_pump_de_a_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Velocity
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_pump_nde_a_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_pump_de_a_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                          <TableCell rowSpan={3} className="text-center align-middle border-r">
                            <div className="rotate-[-90deg] whitespace-nowrap">
                              Horizontal
                            </div>
                          </TableCell>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Acceleration
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_pump_nde_h_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_pump_de_h_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Velocity
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_pump_nde_h_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_pump_de_h_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                          <TableCell rowSpan={3} className="text-center align-middle border-r">
                            <div className="rotate-[-90deg] whitespace-nowrap">
                              Vertical
                            </div>
                          </TableCell>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Acceleration
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_pump_nde_v_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_pump_de_v_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Velocity
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_pump_nde_v_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_pump_de_v_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                      <Table className="border-r">
                        <TableHeader>
                          <TableRow className="border border-none hover:bg-transparent">
                            <TableHead colSpan={1} className="w-8"></TableHead>
                            <TableHead colSpan={1} className="w-[150px]"></TableHead>
                            <TableHead colSpan={2} className="text-center border">
                              Motor
                            </TableHead>
                          </TableRow>
                          <TableRow className="hover:bg-transparent">
                            <TableCell colSpan={1}></TableCell>
                            <TableHead colSpan={1}></TableHead>
                            <TableHead colSpan={1} className="text-center border-x">
                              NDE
                            </TableHead>
                            <TableHead colSpan={1} className="text-center">
                              DE
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody className="border">
                          <TableCell rowSpan={3} className="text-center align-middle border-r">
                            <div className="rotate-[-90deg] whitespace-nowrap">
                              Axial
                            </div>
                          </TableCell>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Acceleration
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_motor_nde_a_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_motor_de_a_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Velocity
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_motor_nde_a_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_motor_de_a_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                          <TableCell rowSpan={3} className="text-center align-middle border-r">
                            <div className="rotate-[-90deg] whitespace-nowrap">
                              Horizontal
                            </div>
                          </TableCell>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Acceleration
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_motor_nde_h_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_motor_de_h_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Velocity
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_motor_nde_h_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_motor_de_h_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                          <TableCell rowSpan={3} className="text-center align-middle border-r">
                            <div className="rotate-[-90deg] whitespace-nowrap">
                              Vertical
                            </div>
                          </TableCell>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Acceleration
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_motor_nde_v_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="a_motor_de_v_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="text-start align-middle border-r">
                              Velocity
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_motor_nde_v_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                            <TableCell className="p-1">
                              <FormField
                                control={engineerReportCheckResultForm.control}
                                name="v_motor_de_v_result"
                                render={({ field }) => (
                                  <AutoAwareInput
                                    badge="Auto"
                                    readOnly
                                    placeholder="Result"
                                    type="text"
                                    field={field}
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                      </div>
                      <div className="col-span-full grid gap-x-5 gap-y-[18px] md:grid-cols-2">
                      <StackedTextField
                        control={engineerReportCheckResultForm.control}
                        label="Pump Velocity Suggest"
                        fields={[
                          {
                            name: "v_pump_suggest",
                            placeholder: "Suggest",
                            auto: true,
                            editable: true,
                          },
                          { name: "v_pump_remark", placeholder: "Remark" },
                        ]}
                      />
                      <StackedTextField
                        control={engineerReportCheckResultForm.control}
                        label="Motor Velocity Suggest"
                        fields={[
                          {
                            name: "v_motor_suggest",
                            placeholder: "Suggest",
                            auto: true,
                            editable: true,
                          },
                          { name: "v_motor_remark", placeholder: "Remark" },
                        ]}
                      />
                      <StackedTextField
                        control={engineerReportCheckResultForm.control}
                        label="Pump Acceleration Suggest"
                        fields={[
                          {
                            name: "a_pump_suggest",
                            placeholder: "Suggest",
                            auto: true,
                            editable: true,
                          },
                          { name: "a_pump_remark", placeholder: "Remark" },
                        ]}
                      />
                      <StackedTextField
                        control={engineerReportCheckResultForm.control}
                        label="Motor Acceleration Suggest"
                        fields={[
                          {
                            name: "a_motor_suggest",
                            placeholder: "Suggest",
                            auto: true,
                            editable: true,
                          },
                          { name: "a_motor_remark", placeholder: "Remark" },
                        ]}
                      />
                      </div>
                    </MeasurementGrid>
                  </ReportSection>
                </div>
                <ReportSectionFooter label="Save result" />
              </div>
            </form>
          </Form>
      </ReportCard>
      <ReportCard id="sec-summary">
          <Form {...engineerReportCheckResultForm}>
            <form
              onSubmit={engineerReportCheckResultForm.handleSubmit(handleReportResultSubmit, () =>
                toast.error("Validation Errors"),
              )}
            >
              <ReportSummarySection form={engineerReportCheckResultForm} />
              <ReportSectionFooter label="Save summary" note="Saved together with section 5 Result." />
            </form>
          </Form>
      </ReportCard>
      </div>
      </FormLoader>
    </div>
  );
}

export const Route = createFileRoute("/_auth/analytic/report_edit")({
  component: ReportEdit,
  validateSearch: (search: { id: string }) => {
    return { id: search.id || null };
  },
});
