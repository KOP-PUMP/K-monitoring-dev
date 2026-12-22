import { z } from "zod";

/* ---- shared field rules (string values, as the API stores them) ---- */
const toText = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const isNumber = (v: string) => v.trim() !== "" && !Number.isNaN(Number(v.replace(/,/g, "")));
const asNumber = (v: string) => Number(v.replace(/,/g, ""));

export const requiredText = (msg = "Required") =>
  z.preprocess(toText, z.string().trim().min(1, msg));
export const optionalText = () => z.preprocess(toText, z.string()).optional();
export const requiredNumber = (rule?: { min?: number; max?: number; moreThan?: number; msg?: string }) =>
  z.preprocess(
    toText,
    z
      .string()
      .trim()
      .min(1, "Required")
      .refine(isNumber, "Enter a number")
      .refine(
        (v) =>
          !isNumber(v) ||
          ((rule?.min === undefined || asNumber(v) >= rule.min) &&
            (rule?.max === undefined || asNumber(v) <= rule.max) &&
            (rule?.moreThan === undefined || asNumber(v) > rule.moreThan)),
        rule?.msg ?? "Out of range",
      ),
  );
export const optionalNumber = (rule?: { min?: number; max?: number; msg?: string }) =>
  z
    .preprocess(
      toText,
      z
        .string()
        .trim()
        .refine((v) => v === "" || isNumber(v), "Enter a number")
        .refine(
          (v) =>
            v === "" ||
            !isNumber(v) ||
            ((rule?.min === undefined || asNumber(v) >= rule.min) &&
              (rule?.max === undefined || asNumber(v) <= rule.max)),
          rule?.msg ?? "Out of range",
        ),
    )
    .optional();


export const PumpDetailFormSchema = z.object({
  company_id : z.string().optional(),
  company_code : z.string().optional(),
  customer_industry_group : z.string().optional(),
  company_name_en : z.string().optional(),
  address_en : z.string().optional(),
  company_name_th : z.string().optional(),
  address_th : z.string().optional(),
  map : z.string().optional(),
  province : z.string().optional(),
  sales_area : z.string().optional(),
  doc_customer : z.string().optional(),
  doc_no : z.string().optional(),
  doc_date : z.string().optional(),
  tag_no : z.string().optional(),
  serial_no : z.string().optional(),
/* Pump detail LOV */
  pump_lov_id : z.string().optional(),
  pump_code_name : z.string().optional(),
  pump_brand : z.string().optional(),
  pump_model : z.string().optional(),
  pump_model_size : z.string().optional(),
  pump_design : z.string().optional(),
  pump_standard : z.string().optional(),
  pump_standard_no : z.string().optional(),
  pump_flange_con_std : z.string().optional(),
  pump_type_name : z.string().optional(),
  pump_stage : z.string().optional(),
  pump_seal_chamber : z.string().optional(),
  pump_oil_seal : z.string().optional(),
  pump_max_temp : z.string().optional(),
  pump_suction_size_id : z.string().optional(),
  pump_suction_size : z.string().optional(),
  pump_suction_rating : z.string().optional(),
  pump_discharge_size_id : z.string().optional(),
  pump_discharge_size : z.string().optional(),
  pump_discharge_rating : z.string().optional(),
  pump_impeller_max_size : z.string().optional(),
  pump_impeller_type : z.string().optional(),
  base_plate_id : z.string().optional(),
  base_plate : z.string().optional(),
  location : z.string().optional(),
  pump_status : z.string().optional(),

/* Pump Technical details */
  design_impeller_dia : z.string().optional(),
  max_temp : z.string().optional(),
  pump_speed : z.string().optional(),
  pump_speed_unit : z.string().optional(),
  min_flow : z.string().optional(),
  min_flow_unit : z.string().optional(),
  design_flow : z.string().optional(),
  design_flow_unit : z.string().optional(),
  max_flow : z.string().optional(),
  max_flow_unit : z.string().optional(),
  bep_flow : z.string().optional(),
  bep_flow_unit : z.string().optional(),
  shut_off_head : z.string().optional(),
  shut_off_head_unit : z.string().optional(),
  min_head : z.string().optional(),
  min_head_unit : z.string().optional(),
  design_head : z.string().optional(),
  design_head_unit : z.string().optional(),
  max_head : z.string().optional(),
  max_head_unit : z.string().optional(),
  bep_head : z.string().optional(),
  bep_head_unit : z.string().optional(),
  npshr : z.string().optional(),
  npshr_unit : z.string().optional(),
  pump_efficiency : z.string().optional(),
  pump_efficiency_unit : z.string().optional(),
  hyd_power : z.string().optional(),
  hyd_power_unit : z.string().optional(),
  power_min_flow : z.string().optional(),
  power_min_flow_unit : z.string().optional(),
  power_required_cal : z.string().optional(),
  power_required_cal_unit : z.string().optional(),
  power_max_flow : z.string().optional(),
  power_max_flow_unit : z.string().optional(),
  power_bep_flow : z.string().optional(),
  power_bep_flow_unit : z.string().optional(),

/* Pump Application Data */
  media_lov_id : z.string().optional(),
  media_name : z.string().optional(),
  media_density : z.string().optional(),
  media_density_unit : z.string().optional(),
  media_viscosity : z.string().optional(),
  media_viscosity_unit : z.string().optional(),
  media_concentration_percentage : z.string().optional(),
  operating_temperature : z.string().optional(),
  vapor_pressure : z.string().optional(),
  vapor_pressure_unit : z.string().optional(),
  solid_type : z.string().optional(),
  solid_diameter : z.string().optional(),
  solid_percentage : z.string().optional(),
})

export const MaterialDetailFormSchema = z.object({
  /* Material and Impeller Details */
  mat_lov_id : z.string().optional(),
  mat_code_name : z.string().optional(),
  pump_type_mat : z.string().optional(),
  pump_mat_code : z.string().optional(),
  casing_mat : z.string().optional(),
  casing_cover_mat : z.string().optional(),
  impeller_mat : z.string().optional(),
  liner_mat : z.string().optional(),
  pump_base_mat : z.string().optional(),
  pump_head_mat : z.string().optional(),
  pump_head_cover_mat : z.string().optional(),
  stage_casing_diffuser_mat : z.string().optional(),
})

export const MotorAndCouplingDetailFormSchema = z.object({
  motor_lov_id : z.string().optional(),
  motor_code_name : z.string().optional(),
  motor_model : z.string().optional(),
  motor_brand : z.string().optional(),
  motor_drive : z.string().optional(),
  motor_standard : z.string().optional(),
  motor_ie : z.string().optional(),
  motor_speed : z.string().optional(),
  motor_speed_unit : z.string().optional(),
  motor_rated : z.string().optional(),
  motor_rated_unit : z.string().optional(),
  motor_factor : z.string().optional(),
  motor_connection : z.string().optional(),
  motor_phase : z.string().optional(),
  motor_efficiency : z.string().optional(),
  motor_efficiency_unit : z.string().optional(),
  motor_rated_current : z.string().optional(),
  motor_rated_current_unit : z.string().optional(),
  /* Added */
  motor_serial_no : z.string().optional(),
  voltage : z.string().optional(),
  voltage_unit : z.string().optional(),
  suggest_motor : z.string().optional(),
  coup_type : z.string().optional(),
})

export const MechanicalSealDetailFormSchema = z.object({
  /* Mechanical Seal Details */
  shaft_seal_lov_id : z.string().optional(),
  shaft_seal_code_name : z.string().optional(), 
  shaft_seal_design : z.string().optional(),
  shaft_seal_brand : z.string().optional(),
  shaft_seal_model : z.string().optional(),
  shaft_seal_material : z.string().optional(),
  mech_size : z.string().optional(),
  mech_size_unit : z.string().optional(),
  seal_cham : z.string().optional(),
  mechanical_seal_api_plan : z.string().optional(),
  mech_main_pre : z.string().optional(),
  mech_main_pre_unit : z.string().optional(),
  mech_main_temp : z.string().optional(),
})

export const FlangeAndBearingDetailFormSchema = z.object({
  /* Bearing Detail */
  bearing_nde_one : z.string().optional(),
  bearing_nde_two : z.string().optional(),
  bearing_de_one : z.string().optional(),
  bearing_de_two : z.string().optional(),
  bearing_lubric_type : z.string().optional(),
  bearing_lubric_brand : z.string().optional(),
  bearing_lubric_no : z.string().optional(),
  oil_seal : z.string().optional(),
  rotation_de : z.string().optional(),
  bearing_last_chg_dt : z.string().optional(),

  tank_position : z.string().optional(),
  tank_design : z.string().optional(),
  tank_pressure : z.string().optional(),

  /* Flange Details */
  flang_con_std : z.string().optional(),
  pump_suction_rating: z.string().optional(),
  pump_suction_size: z.string().optional(),
  suction_pipe_id : z.string().optional(),
  suction_pipe_id_unit : z.string().optional(),
  suction_pipe_sch : z.string().optional(),
  suction_pipe_size : z.string().optional(),
  suction_pipe_length : z.string().optional(),
  suction_pipe_length_unit : z.string().optional(),
  suction_elbow : z.string().optional(),
  suction_tee : z.string().optional(),
  suction_reducer : z.string().optional(),
  suction_valve : z.string().optional(),
  suction_y_strainer : z.string().optional(),
  suction_other : z.string().optional(),
  suction_equi_length : z.string().optional(),
  suction_head : z.string().optional(),
  suction_head_unit : z.string().optional(),
  suction_velo : z.string().optional(),
  suction_velo_unit : z.string().optional(),
  pump_discharge_rating : z.string().optional(),
  pump_discharge_size: z.string().optional(),
  discharge_pipe_sch : z.string().optional(),
  discharge_pipe_size : z.string().optional(),
  discharge_pipe_id : z.string().optional(),
  discharge_pipe_id_unit : z.string().optional(),
  discharge_pipe_length_h : z.string().optional(),
  discharge_pipe_length_h_unit : z.string().optional(),
  discharge_pipe_length_v : z.string().optional(),
  discharge_pipe_length_v_unit : z.string().optional(),
  discharge_elbow : z.string().optional(),
  discharge_tee : z.string().optional(),
  discharge_reducer : z.string().optional(),
  discharge_valve : z.string().optional(),
  discharge_y_strainer : z.string().optional(),
  discharge_other : z.string().optional(),
  discharge_equi_length : z.string().optional(),
  discharge_head : z.string().optional(),
  discharge_velo : z.string().optional(),
  discharge_velo_unit : z.string().optional(),
})

export const PumpDetailLOVSchema = z.object({
  pump_lov_id : z.string().optional().nullable(),
  pump_code_name : requiredText("Pick a model with Find"),
  pump_brand : optionalText(),
  pump_model : optionalText(),
  pump_model_size : optionalText(),
  pump_design : optionalText(),
  pump_standard : optionalText(),
  pump_standard_no : optionalText(),
  pump_impeller_type : optionalText(),
  pump_impeller_max_size : optionalText(),
  pump_flange_con_std : optionalText(),
  pump_type_name : optionalText(),
  pump_stage : optionalText(),
  pump_seal_chamber : optionalText(),
  pump_oil_seal : optionalText(),
  pump_max_temp : optionalNumber(),
  pump_suction_size_id : optionalNumber(),
  pump_suction_size : optionalText(),
  pump_suction_rating : optionalText(),
  pump_discharge_size_id : optionalNumber(),
  pump_discharge_size : optionalText(),
  pump_discharge_rating : optionalText(),
  created_at : z.string().optional(),
  created_by : z.string().optional(),
  updated_at : z.string().optional(),
  updated_by : z.string().optional(),
});

export const MotorDetailLOVSchema = z.object({
  motor_code_name : requiredText(),
  motor_model : optionalText(),
  motor_serial_no : optionalText(),
  motor_brand : optionalText(),
  motor_drive : optionalText(),
  motor_standard : optionalText(),
  motor_ie : optionalText(),
  motor_speed : optionalNumber(),
  motor_speed_unit : optionalText(),
  motor_rated : optionalNumber(),
  motor_rated_unit : optionalText(),
  motor_factor : optionalNumber(),
  motor_connection : optionalText(),
  motor_phase : optionalText(),
  motor_efficiency : optionalNumber(),
  motor_efficiency_unit : optionalText(),
  motor_rated_current : optionalNumber(),
  motor_rated_current_unit : optionalText(),
  coup_type : optionalText(),
  created_at : z.string().optional(),
  created_by : z.string().optional(),
  updated_at : z.string().optional(),
  updated_by : z.string().optional(),
});

export const ShaftSealLOVSchema = z.object({
  shaft_seal_code_name : requiredText(),
  shaft_seal_design : optionalText(),
  shaft_seal_brand : optionalText(),
  shaft_seal_model : optionalText(),
  shaft_seal_material : optionalText(),
  mechanical_seal_api_plan : optionalText(),
  created_at : z.string().optional(),
  created_by : z.string().optional(),
  updated_at : z.string().optional(),
  updated_by : z.string().optional(),
});

export const PumpMatLOVSchema = z.object({
  mat_lov_id : z.string().optional(),
  mat_code_name : requiredText(),
  pump_type_mat : optionalText(),
  pump_mat_code : optionalText(),
  casing_mat : optionalText(),
  casing_cover_mat : optionalText(),
  impeller_mat : optionalText(),
  liner_mat : optionalText(),
  pump_base_mat : optionalText(),
  pump_head_mat : optionalText(),
  pump_head_cover_mat : optionalText(),
  stage_casing_diffuser_mat : optionalText(),
  created_at : z.string().optional(),
  created_by : z.string().optional(),
  updated_at : z.string().optional(),
  updated_by : z.string().optional(),
});

export const AddingUnitLOVSchema = z.object({
  unit_type: z.string().optional(),
  unit_name: requiredText(),
  unit_value: requiredText(),
  additional_1: optionalText(),
  additional_2: optionalText(),
  additional_3: optionalText(),
});

export const AddingPumpLOVSchema = z.object({
  data_type: requiredText(),
  data_name: requiredText(),
  data_value: requiredText(),
  additional_1: optionalText(),
  additional_2: optionalText(),
  additional_3: optionalText(),
})

export const AddingMediaLOVSchema = z.object({
  media_lov_id : z.string().optional(),
  media_name : requiredText(),
  media_density : requiredNumber({ moreThan: 0, msg: "Must be more than 0" }),
  media_density_unit : requiredText("Choose a unit"),
  media_viscosity : requiredNumber({ moreThan: 0, msg: "Must be more than 0" }),
  media_viscosity_unit : requiredText("Choose a unit"),
  media_concentration_percentage : optionalNumber({ min: 0, max: 100, msg: "Must be between 0 and 100" }),
  operating_temperature : requiredNumber(),
  vapor_pressure : requiredNumber({ min: 0, msg: "Can’t be negative" }),
  vapor_pressure_unit : requiredText("Choose a unit"),
  created_at : z.string().optional(),
  created_by : z.string().optional(),
  updated_at : z.string().optional(),
  updated_by : z.string().optional(),
})

export const PumpDetailSchema = z.object({
  /* Related tables */
  PumpDetailFormSchema,
  MaterialDetailFormSchema,
  MotorAndCouplingDetailFormSchema,
  MechanicalSealDetailFormSchema,
  FlangeAndBearingDetailFormSchema,
  created_at : z.string().optional(),
  created_by : z.string().optional(),
  updated_at : z.string().optional(),
  updated_by : z.string().optional(),
});