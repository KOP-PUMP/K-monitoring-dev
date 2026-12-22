import { AxiosInstance } from "axios";
import { axiosInstancePEC, axiosInstance } from "../utils";
import { CreateUserOut } from "@/types/users/users";

export const getAllUsers = async (axiosInstance: AxiosInstance) => {
    const response = await axiosInstance.get(`/users`);
    return response.data;
};

export const getPECPersonByCode = async (code: string) => {
    const response = await axiosInstancePEC.get(`/pec_person_api.php?code=${code}`);
    return response.data;
}

/* export const getUserByEmail = async (email: string) => {
    const response = await axiosInstance.get(`/users/${email}`);
} */

export const createUser = async (data: CreateUserOut) => {
    const response = await axiosInstance.post(`/users/profile`, data);
    return response.data;
}

export const getUserProfile = async (role: 'Customer' | 'Member') => {
    const response = await axiosInstance.get(`/users/profile?user_role=${role}`);
    return response.data;
}

export type UserProfileUpdate = {
    user_name?: string;
    user_mobile?: string;
    user_tel?: string;
    /** Leave out to keep the current password. */
    new_password?: string;
};

export const getUserById = async (id: string) => {
    const response = await axiosInstance.get(`/users/profile/${id}`);
    return response.data;
}

export const updateUserProfile = async ({ id, data }: { id: string; data: UserProfileUpdate }) => {
    const response = await axiosInstance.patch(`/users/profile/${id}`, data);
    return response.data;
}

export const setUserStatus = async ({ id, is_active }: { id: string; is_active: boolean }) => {
    const response = await axiosInstance.patch(`/users/profile/${id}/status`, { is_active });
    return response.data;
}

export const deleteUser = async (id: string) => {
    const response = await axiosInstance.delete(`/users/profile/${id}`);
    return response.data;
}

export type MyProfileUpdate = UserProfileUpdate & { current_password?: string };

export const getMyProfile = async () => {
    const response = await axiosInstance.get(`/users/me`);
    return response.data;
}

export const updateMyProfile = async (data: MyProfileUpdate) => {
    const response = await axiosInstance.patch(`/users/me`, data);
    return response.data;
}
