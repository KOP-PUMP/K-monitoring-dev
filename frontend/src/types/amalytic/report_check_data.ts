export interface ReportCheckCalResponse {
    range_30_110_result : string
    range_30_110_suggest : string
    npshr_npsha_result : string
    npshr_npsha_suggest : string
    pump_standard_result : string
    pump_standard_suggest : string
    power_result : string
    power_suggest : string
    fluid_temp_result : string
    fluid_temp_suggest : string
    bearing_temp_result : string
    bearing_temp_suggest : string
    calc_head_ope ?: number | string
    calc_flow_ope ?: number | string
    calc_shaft_power ?: number | string
    calc_hyd_power ?: number | string
    calc_head_shut ?: number | string
    calc_head_shut_unit ?: string
    calc_head_max ?: number | string
    calc_head_max_unit ?: string
    calc_npsha ?: number | string
    calc_suction_velo ?: number | string
    calc_discharge_velo ?: number | string
    // Unit of each calc_* value (sent only when the value was calculated)
    calc_head_ope_unit ?: string
    calc_flow_ope_unit ?: string
    calc_shaft_power_unit ?: string
    calc_hyd_power_unit ?: string
    calc_npsha_unit ?: string
    calc_suction_velo_unit ?: string
    calc_discharge_velo_unit ?: string
}

export interface ReportCheckFileCreateOut {
    report_detail ?: string | undefined
    remark ?: string | undefined
}

export interface MarsEquipmentDataOut {
    node_code : string
    node_id : string
    data_index : number
    start_time : string
    end_time : string
}

export interface MARSVibrationDataOut {
    node_code : string
    node_id : string
    data_index : number
    start_time : string
    end_time : string
    page_index : number
    page_size : number
}

export interface AnalysisDataOut {
    node_code : string
    node_id : string
    data_index : number
    time : string
}

export interface EngineerReportCheckVibe {
    check_id : string
    pump_nde_x_date ?: string
    pump_nde_y_date ?: string
    pump_nde_z_date ?: string
    pump_de_x_date ?: string
    pump_de_y_date ?: string
    pump_de_z_date ?: string
    motor_nde_x_date ?: string
    motor_nde_y_date ?: string
    motor_nde_z_date ?: string
    motor_de_x_date ?: string
    motor_de_y_date ?: string
    motor_de_z_date ?: string

    v_pump_de_h ?: string 
    v_pump_de_v ?: string 
    v_pump_de_a ?: string 
    
    v_pump_nde_h ?: string 
    v_pump_nde_v ?: string 
    v_pump_nde_a ?: string 

    v_motor_de_h ?: string 
    v_motor_de_v ?: string 
    v_motor_de_a ?: string 

    v_motor_nde_h ?: string 
    v_motor_nde_v ?: string 
    v_motor_nde_a ?: string 

    a_pump_de_h ?: string 
    a_pump_de_v ?: string 
    a_pump_de_a ?: string 

    a_pump_nde_h ?: string 
    a_pump_nde_v ?: string 
    a_pump_nde_a ?: string 

    
    a_motor_de_h ?: string 
    a_motor_de_v ?: string 
    a_motor_de_a ?: string 

    a_motor_nde_h ?: string 
    a_motor_nde_v ?: string 
    a_motor_nde_a ?: string 

    d_pump_de_h ?: string 
    d_pump_de_v ?: string 
    d_pump_de_a ?: string 

    d_pump_nde_h ?: string 
    d_pump_nde_v ?: string 
    d_pump_nde_a ?: string 

    d_motor_de_h ?: string 
    d_motor_de_v ?: string 
    d_motor_de_a ?: string 

    d_motor_nde_h ?: string 
    d_motor_nde_v ?: string 
    d_motor_nde_a ?: string 

    temp_pump_nde ?: string 
    temp_pump_de ?: string 
    temp_motor_nde ?: string 
    temp_motor_de ?: string 
    env_vibration ?: string 
    // Sensor placement per point: axial axis 'x' | 'y', angle 0 | 90 | 180 | 270
    pump_nde_axial_axis ?: string | null
    pump_nde_sensor_angle ?: number | null
    pump_de_axial_axis ?: string | null
    pump_de_sensor_angle ?: number | null
    motor_nde_axial_axis ?: string | null
    motor_nde_sensor_angle ?: number | null
    motor_de_axial_axis ?: string | null
    motor_de_sensor_angle ?: number | null

}

export interface EngineerReportCheckVisual {
    check_visual_id : string
    check_id : string

    axial_hand_check : string
    axial_hand_remark : string
    electricity_check : string
    electricity_remark : string
    service_check : string
    service_remark : string
    leakage_check : string
    leakage_remark : string


    oil_grease_run_check : string
    oil_grease_run_remark : string
    mechanical_run_check : string
    mechanical_run_remark : string
    corrosion_run_check : string
    corrosion_run_remark : string
    suction_valve_run_check : string
    suction_valve_run_remark : string
    discharge_valve_run_check : string
    discharge_valve_run_remark : string
    painting_run_check : string
    painting_run_remark : string
    electric_connectivity_run_check : string
    electric_connectivity_run_remark : string
    service_piping_run_check : string
    service_piping_run_remark : string
    bolt_nut_run_check : string
    bolt_nut_run_remark : string
    barrier_fluid_run_pres_check : string
    barrier_fluid_run_pres_remark : string
    remarks_check : string

    bolt_check : string
    bolt_remark : string
    electrical_check : string
    electrical_remark : string
    corrosion_check : string
    corrosion_remark : string
    oil_grease_check : string
    oil_grease_remark : string
    oil_check : string
    oil_remark : string
    painting_check : string
    painting_remark : string
    cleanness_check : string
    cleanness_remark : string
    chemical_clogging_check : string
    chemical_clogging_remark : string
    suction_valve_check : string
    suction_valve_remark : string
    discharge_valve_check : string
    discharge_valve_remark : string
    hydraulic_air_check : string
    hydraulic_air_remark : string
    air_supply_check : string
    air_supply_remark : string
    air_filter_check : string
    air_filter_remark : string
    air_filter_condense_check : string
    air_filter_condense_remark : string
    mechanical_check : string
    mechanical_remark : string
    coupling_check : string
    coupling_remark : string
    gap_check : string
    gap_remark : string
    seal_check : string
    seal_remark : string
    alignment_check : string
    alignment_remark : string
    rotate_hand_check : string
    rotate_hand_remark : string
    rotating_check : string
    rotating_remark : string
    noise_check : string
    noise_remark : string
    impeller_stutter_check : string
    impeller_stutter_remark : string
    other_leakage_check : string
    other_leakage_remark : string
    non_re_valve_check : string
    non_re_valve_remark : string


    noise_run_check : string
    noise_run_remark : string
    oil_run_check : string
    oil_run_remark : string
    leakage_run_check : string
    leakage_run_remark : string
    cavitation_run_check : string
    cavitation_run_remark : string
}

export interface EngineerVibrationAnalysisDataResponse {
    pump_nde : EngineerVibrationAnalysisPositionData
    pump_de : EngineerVibrationAnalysisPositionData
    motor_nde : EngineerVibrationAnalysisPositionData
    motor_de : EngineerVibrationAnalysisPositionData
}

export interface EngineerVibrationAnalysisPositionData{
    x: EngineerVibrationAnalysisAxisData
    y: EngineerVibrationAnalysisAxisData
    z: EngineerVibrationAnalysisAxisData
}

export interface EngineerVibrationAnalysisAxisData {
    speed: number
    coltime: string
    length: number
    rate: number
    xinterval: number
    xunit: string
    acceleration: EngineerVibrationAnalysisAccelerationData
    velocity: EngineerVibrationAnalysisVelocityData
    displacement: EngineerVibrationAnalysisDisplacementData
}

export interface EngineerVibrationAnalysisAccelerationData {
    rms : number
    yunit : string
    length : number
    xinterval : number
    unit : string
    data : number[]
    spectrum : EngineerVibrationAnalysisSpectrumData
}

export interface EngineerVibrationAnalysisVelocityData {
    rms : number
    yunit : string
    length : number
    xinterval : number
    unit : string
    data : number[]
    spectrum : EngineerVibrationAnalysisSpectrumData
}

export interface EngineerVibrationAnalysisDisplacementData {
    rms : number
    yunit : string
    length : number
    xinterval : number
    unit : string
    data : number[]
    spectrum : EngineerVibrationAnalysisSpectrumData
}

export interface EngineerVibrationAnalysisSpectrumData {
    length : number
    xinterval : number
    xunit : string
    yunit : string
    data : number[]
}

