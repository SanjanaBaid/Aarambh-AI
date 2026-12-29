from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class DocumentItem(BaseModel):
    kind: Literal["research", "finance", "plan"]
    id: int
    title: str
    created_at: datetime