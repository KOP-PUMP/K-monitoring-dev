import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPECPersonByCode, createUser, getUserProfile, getUserById, updateUserProfile, setUserStatus, deleteUser, getMyProfile, updateMyProfile } from "@/api/user/users";
import toast from "react-hot-toast";

export const useGetPECPersonByCode = (code: string) => {
    return useQuery({
        queryKey: ["pec_person", code],
        queryFn: () => getPECPersonByCode(code),
        enabled: !!code,
        retry: false,
    });
};

export const useGetUserProfile = (role: 'Customer' | 'Member') => {
    return useQuery({
        queryKey: ["user_profile", role],
        queryFn: () => getUserProfile(role),
        enabled: !!role,
    })
}

export const useCreateUser = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createUser,
        onSuccess: () => {
            toast.success("User created successfully");
            queryClient.invalidateQueries({ queryKey: ["user_profile"] });
        },
        onError: (error) => {
            toast.error("Error creating user");
            console.log("Create User Error :", error);
        }
    })
}

export const useGetUserById = (id: string) => {
    return useQuery({
        queryKey: ["user_profile", "one", id],
        queryFn: () => getUserById(id),
        enabled: !!id,
    });
};

/** Saves name / phones and, if given, a new password. The page shows its own toast. */
export const useUpdateUserProfile = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateUserProfile,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["user_profile"] }),
    });
};

/** Active / Inactive. The table shows its own toast (with Undo). */
export const useSetUserStatus = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: setUserStatus,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["user_profile"] }),
    });
};

/** Permanent. The table shows its own toast. */
export const useDeleteUser = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: deleteUser,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["user_profile"] }),
    });
};

export const useGetMyProfile = () => {
    return useQuery({
        queryKey: ["user_profile", "me"],
        queryFn: getMyProfile,
    });
};

/** The signed-in user's own profile. The page shows its own toast. */
export const useUpdateMyProfile = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateMyProfile,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["user_profile"] }),
    });
};
