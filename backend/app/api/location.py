from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.location.planner import plan_expansion, towns
from app.models.user import User
from app.schemas.location import ExpansionRequest, ExpansionResult, Town

router = APIRouter(prefix="/api/location", tags=["location"])


@router.get("/towns", response_model=list[Town])
def list_towns(user: User = Depends(get_current_user)):
    return towns()


@router.post("/expansion", response_model=ExpansionResult)
def expansion(req: ExpansionRequest, user: User = Depends(get_current_user)):
    return plan_expansion(req)
