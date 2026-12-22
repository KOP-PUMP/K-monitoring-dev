import logging
from typing import List

from django.contrib.auth.models import Group
from django.shortcuts import get_object_or_404
from django.http import JsonResponse

from ninja_extra import api_controller, http_get, http_post, http_put, http_patch, http_delete
from ninja_jwt.authentication import JWTAuth
from ninja.errors import HttpError
from django.utils import timezone

from users.models import CustomUser
from .schemas.users import CustomerPumpData, UserProfileData, CustomerData, UserCreateWithProfileSchema, UserProfileUpdateSchema, UserStatusSchema, MyProfileUpdateSchema
from users.schemas.companies import Companies_Schema
from users.schemas.users import UserOnlyOut
from users.models import CompaniesDetail, UserProfile, CustomUser
from django.forms.models import model_to_dict
from django.core.exceptions import ValidationError


logger = logging.getLogger(__name__)


def _current_user(request):
    return getattr(request, "auth", None) or request.user


def _require_role(request, roles):
    """403 unless the signed-in user has one of `roles` (superusers always pass)."""
    user = _current_user(request)
    if not (getattr(user, "is_superuser", False) or getattr(user, "user_role", None) in roles):
        raise HttpError(403, "You don't have permission to manage users.")
    return user


def _profile_row(user):
    profile = getattr(user, "profile", None)
    return {
        'id': str(user.id),
        'user_username': user.user_username,
        'user_email': user.user_email,
        'user_role': user.user_role,
        'is_active': user.is_active,
        'user_mobile': getattr(profile, 'user_mobile', None),
        'user_tel': getattr(profile, 'user_tel', None),
        'user_name': getattr(profile, 'user_name', None),
        'user_pec_code': getattr(profile, 'user_pec_code', None),
        'user_company_code': getattr(profile, 'user_company_code', None),
        'created_by': getattr(profile, 'created_by', None),
        'created_at': getattr(profile, 'created_at', None),
        'updated_by': getattr(profile, 'updated_by', None),
        'updated_at': getattr(profile, 'updated_at', None),
    }


# Viewing / creating users: Admin and Developer (same as the "Admin" menu).
# Editing a user and changing Active / Inactive: Admin only.
USER_MANAGERS = ('Admin', 'Developer')
USER_EDITORS = ('Admin',)


@api_controller('/users', tags=['User'], auth=JWTAuth())
class UserProfileController:
    @http_get('/profile')
    def get_user_profile(self, request, user_role: str):
        _require_role(request, USER_MANAGERS)
        users = CustomUser.objects.select_related('profile').order_by('user_username')

        if user_role == 'Customer':
            users = users.filter(user_role='Customer')
        elif user_role == 'Member':
            # PEC staff: every role except Customer (Admin, Developer, Sales, Engineer, Service).
            users = users.exclude(user_role='Customer')
        else:
            raise HttpError(400, "Invalid user role")

        return [_profile_row(user) for user in users]

    # ---- The signed-in user's own profile (any role) ----
    @http_get('/me')
    def get_my_profile(self, request):
        return _profile_row(_current_user(request))

    @http_patch('/me')
    def update_my_profile(self, request, payload: MyProfileUpdateSchema):
        user = _current_user(request)
        profile, _ = UserProfile.objects.get_or_create(user=user)
        data = payload.dict(exclude_unset=True)

        new_password = data.get('new_password')
        if new_password:
            if not user.check_password(data.get('current_password') or ''):
                raise HttpError(400, "Your current password is not correct.")
            if len(new_password) < 8:
                raise HttpError(400, "Password must be at least 8 characters.")

        for key in ('user_name', 'user_mobile', 'user_tel'):
            if key in data:
                setattr(profile, key, (data[key] or '').strip() or None)
        profile.updated_by = user.user_email
        profile.updated_at = timezone.now()
        profile.save()

        if new_password:
            user.set_password(new_password)
            user.save(update_fields=['password'])
        return _profile_row(user)

    @http_get('/profile/{user_id}')
    def get_one_user_profile(self, request, user_id: str):
        _require_role(request, USER_MANAGERS)
        return _profile_row(get_object_or_404(CustomUser, id=user_id))

    @http_patch('/profile/{user_id}')
    def update_user_profile(self, request, user_id: str, payload: UserProfileUpdateSchema):
        editor = _require_role(request, USER_EDITORS)
        user = get_object_or_404(CustomUser, id=user_id)
        profile, _ = UserProfile.objects.get_or_create(user=user)

        data = payload.dict(exclude_unset=True)
        for key in ('user_name', 'user_mobile', 'user_tel'):
            if key in data:
                setattr(profile, key, (data[key] or '').strip() or None)
        profile.updated_by = editor.user_email
        profile.updated_at = timezone.now()
        profile.save()

        new_password = data.get('new_password')
        if new_password:
            if len(new_password) < 8:
                raise HttpError(400, "Password must be at least 8 characters.")
            user.set_password(new_password)
            user.save(update_fields=['password'])

        return _profile_row(user)

    @http_patch('/profile/{user_id}/status')
    def set_user_status(self, request, user_id: str, payload: UserStatusSchema):
        editor = _require_role(request, USER_EDITORS)
        user = get_object_or_404(CustomUser, id=user_id)
        if user.pk == editor.pk and not payload.is_active:
            raise HttpError(400, "You can't deactivate your own account.")
        user.is_active = payload.is_active
        user.save(update_fields=['is_active'])
        profile, _ = UserProfile.objects.get_or_create(user=user)
        profile.updated_by = editor.user_email
        profile.updated_at = timezone.now()
        profile.save()
        return _profile_row(user)

    @http_delete('/profile/{user_id}')
    def delete_user(self, request, user_id: str):
        """Admin only. Deletes the account and its profile; reports keep existing (their engineer link becomes empty)."""
        editor = _require_role(request, USER_EDITORS)
        user = get_object_or_404(CustomUser, id=user_id)
        if user.pk == editor.pk:
            raise HttpError(400, "You can't delete your own account.")
        logger.info("User %s deleted by %s", user.user_username, editor.user_email)
        user.delete()
        return {"success": True}

    @http_post('/profile')
    def create_user_with_profile(self, request, payload: UserCreateWithProfileSchema):
        _require_role(request, USER_MANAGERS)
        try:
            
            user = CustomUser.objects.create_user(
                user_username=payload.user_username,
                user_email=payload.user_email,
                user_password=payload.user_password,
                user_role=payload.user_role
            )

            profile, created = UserProfile.objects.get_or_create(user=user)

            if payload.profile:
                profile = user.profile     
                profile.user_mobile = payload.profile.user_mobile
                profile.user_tel = payload.profile.user_tel
                profile.user_name = payload.profile.user_name
                profile.user_pec_code = payload.profile.user_pec_code
                profile.user_company_code = payload.profile.user_company_code
                profile.created_by = payload.profile.created_by
                profile.updated_by = payload.profile.updated_by
                profile.save()

            return JsonResponse({"success": True, "message": "User created successfully"}, status=200)
        except Exception as e:
            logger.error(f'Error creating user: {e}')
            raise ValidationError(
                    {'error': f'Error creating user: {e}'}
                )
    
@api_controller('/companies', tags=['Companies'], auth=JWTAuth())
class CompaniesController:
    @http_get('/', response = list[Companies_Schema])
    def get_companies(self, request):
        return CompaniesDetail.objects.all()
    
    @http_get('/{code}', response = Companies_Schema)
    def get_company(self, request, code: str):
        company = get_object_or_404(CompaniesDetail.objects.values(), customer_code=code)
        return company
    
    @http_delete('/{code}', auth=JWTAuth())
    def delete_companies(self, request, code: str):
        contact_data = CompaniesDetail.objects.get(customer_code=code)
        contact_data.delete()
        return JsonResponse({"success": True, "message": "Company deleted successfully and related contacts deleted"}, status=200)
        
    @http_post('/', response=list[Companies_Schema])
    def create_companies(self, request, payload: Companies_Schema):
        lov = CompaniesDetail.objects.create(**payload.dict())
        return JsonResponse({"success": True, "message": "Company created successfully"}, status=200)

    @http_put('/{code}', response = list[Companies_Schema])
    def update_companies(self, request, code: str, payload: Companies_Schema):
        data = get_object_or_404(CompaniesDetail, customer_code=code)
        for attr, value in payload.dict(exclude={"company_id","pk"}).items():
            setattr(data, attr, value)
        data.save()
        return data
    
@api_controller('/customers', tags=['Customer'])
class CustomerController:
    @http_get('/')
    def get_customers(self, request):
        customers = UserProfile.objects.filter(user__user_role='Customer')
        
        def get_company_data(company_code):
            try:
                data = CompaniesDetail.objects.get(customer_code=company_code)
                data_dict = model_to_dict(data)
                response_data = {
                    'customer_code': data_dict['customer_code'],
                    'customer_industry_group': data_dict['customer_industry_group'],
                    'company_name_en': data_dict['company_name_en'],
                    'address_en': data_dict['address_en'],
                    'company_name_th': data_dict['company_name_th'],
                    'address_th': data_dict['address_th'],
                    'map': data_dict['map'],
                    'province': data_dict['province'],
                    'sales_area': data_dict['sales_area']
                }
                return response_data
            except CompaniesDetail.DoesNotExist:
                return {}
        
        response_data = []
        for profile in customers:
            user_data = profile.user
            response_data.append({
                'user_name': profile.user_name,
                'email': user_data.user_email,
                'mobile': profile.user_mobile,
                'tel': profile.user_tel,
                'company_data': get_company_data(profile.user_company_code),
                'is_active': user_data.is_active
                }
            )
        
        return response_data

      