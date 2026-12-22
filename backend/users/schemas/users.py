from pydantic import EmailStr, Field
from typing import Optional
from datetime import datetime
from ninja import Schema
from uuid import UUID

class UserProfileData(Schema):
    user_username: str = Field(max_length=50)
    user_email: EmailStr
    user_mobile: str = Field(max_length=30)
    user_tel: str = Field(max_length=30)
    user_name: Optional[str] = Field(max_length=50, default=None)
    user_pec_code: Optional[str] = Field(max_length=50, default=None)
    user_company_code: Optional[str] = Field(max_length=50, default=None)
    created_at: Optional[datetime] = Field(None)
    created_by: Optional[str] = Field(max_length=50, default=None)
    updated_at: Optional[datetime] = Field(None)
    updated_by: Optional[str] = Field(max_length=50, default=None)
    
class CustomerPumpData(Schema):
    owned_pumps: int

class CustomerData(Schema):
    id: int
    username: str
    email: EmailStr
    phone: str
    pump_data: CustomerPumpData

class UserCreateWithProfileSchema(Schema):
    user_email : EmailStr
    user_username : str
    user_password : str
    user_role: str
    profile: Optional[UserProfileData] = None
    
class UserOnlyOut(Schema):
    id : Optional[UUID] = None
    user_username : Optional[str] = None
    user_email : Optional[str] = None
    user_role : Optional[str] = None
    is_active : Optional[bool] = None
    is_staff : Optional[bool] = None

class UserProfileUpdateSchema(Schema):
    """PATCH /users/profile/{id}: only the fields sent are changed."""
    user_name: Optional[str] = Field(max_length=50, default=None)
    user_mobile: Optional[str] = Field(max_length=30, default=None)
    user_tel: Optional[str] = Field(max_length=30, default=None)
    new_password: Optional[str] = Field(max_length=128, default=None)


class UserStatusSchema(Schema):
    is_active: bool


class MyProfileUpdateSchema(Schema):
    """PATCH /users/me: the signed-in user's own name / phones, and optionally a new password."""
    user_name: Optional[str] = Field(max_length=50, default=None)
    user_mobile: Optional[str] = Field(max_length=30, default=None)
    user_tel: Optional[str] = Field(max_length=30, default=None)
    current_password: Optional[str] = Field(max_length=128, default=None)
    new_password: Optional[str] = Field(max_length=128, default=None)
