from typing import Annotated, Literal, Optional

from pydantic import BaseModel, BeforeValidator, ConfigDict, EmailStr, Field, model_validator

RETIRED_LANGUAGES = {"bn", "ta", "te"}

Language = Annotated[
    Literal["en", "hi", "gu", "mr"],
    BeforeValidator(lambda value: "en" if value in RETIRED_LANGUAGES else value),
]
Stage = Literal["idea", "validating", "registered", "running"]

class SignupRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, pattern=r"^\+?[0-9]{10,13}$")
    password: str = Field(min_length=8, max_length=72)

    @model_validator(mode="after")
    def need_contact(self):
        if not self.email and not self.phone:
            raise ValueError("Provide an email or a phone number")
        return self

class LoginRequest(BaseModel):
    identifier: str  
    password: str

class ProfileIn(BaseModel):
    language: Language = "en"
    state: Optional[str] = Field(default=None, max_length=60)
    city: Optional[str] = Field(default=None, max_length=80)
    business_stage: Stage = "idea"
    business_idea: Optional[str] = Field(default=None, max_length=2000)

class ProfileOut(ProfileIn):
    model_config = ConfigDict(from_attributes=True)

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    profile: Optional[ProfileOut] = None

class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut