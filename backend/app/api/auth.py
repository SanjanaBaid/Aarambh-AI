from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import FounderProfile, User
from app.schemas.auth import (
    LoginRequest,
    ProfileIn,
    ProfileOut,
    SignupRequest,
    TokenOut,
    UserOut,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

@router.post("/signup", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def signup(req: SignupRequest, db: Session = Depends(get_db)):
    email = req.email.lower() if req.email else None

    conditions = []
    if email:
        conditions.append(User.email == email)
    if req.phone:
        conditions.append(User.phone == req.phone)
    if db.scalar(select(User).where(or_(*conditions))):
        raise HTTPException(status_code=409, detail="This email or phone is already registered")

    user = User(
        full_name=req.full_name.strip(),
        email=email,
        phone=req.phone,
        password_hash=hash_password(req.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return TokenOut(access_token=create_access_token(user.id), user=user)

@router.post("/login", response_model=TokenOut)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    ident = req.identifier.strip()
    user = db.scalar(
        select(User).where(or_(User.email == ident.lower(), User.phone == ident))
    )
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect login details")
    return TokenOut(access_token=create_access_token(user.id), user=user)

@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user

@router.put("/profile", response_model=ProfileOut)
def save_profile(
    data: ProfileIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = user.profile or FounderProfile(user_id=user.id)
    for field, value in data.model_dump().items():
        setattr(profile, field, value)
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile