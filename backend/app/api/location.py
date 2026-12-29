from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.location.planner import plan_expansion
from app.models.user import User
from app.schemas.location import ExpansionRequest, ExpansionResult

router = APIRouter(prefix="/api/location", tags=["location"])


@router.post("/expansion", response_model=ExpansionResult)
def expansion(req: ExpansionRequest, user: User = Depends(get_current_user)):
    return plan_expansion(req)
