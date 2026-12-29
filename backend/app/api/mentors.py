from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.mentors.matcher import match_mentors
from app.models.user import User
from app.schemas.mentors import MentorMatch, MentorRequest

router = APIRouter(prefix="/api/mentors", tags=["mentors"])


@router.post("/match", response_model=list[MentorMatch])
def match(req: MentorRequest, user: User = Depends(get_current_user)):
    return match_mentors(req)
