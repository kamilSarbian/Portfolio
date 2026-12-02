from __future__ import annotations

from pydantic import BaseModel


class MlInfoResponse(BaseModel):
    model_name: str
    device: str
    smart_labels_count: int


class MlTaxonomyResponse(BaseModel):
    labels: list[str]
    count: int


class MlPreset(BaseModel):
    id: str
    name: str
    labels: list[str]


class MlExamplesResponse(BaseModel):
    presets: list[MlPreset]


class PredictionOut(BaseModel):
    label: str
    score: float


class ClassificationResponse(BaseModel):
    predictions: list[PredictionOut]
    unknown: bool
    top_k: int
    min_score: float
    smart: bool
    labels_count: int
