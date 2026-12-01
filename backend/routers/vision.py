from __future__ import annotations

import logging

from core.concurrency import BoundedWorkers, WorkerBusyError
from core.config import settings
from core.errors import ApiError, ErrorCode
from core.rate_limit import upload_rate_limit
from fastapi import APIRouter, Depends, File, Query, UploadFile
from pydantic import BaseModel
from schemas.common import ErrorResponse
from services.clip_classifier import get_classifier
from services.image_safety import InvalidImageError
from services.upload_service import UploadTooLargeError, read_upload_limited
from services.vision_taxonomy import SMART_LABELS

router = APIRouter(prefix="/backend/ml", tags=["ml"], dependencies=[Depends(upload_rate_limit)])
logger = logging.getLogger(__name__)
SMART_CLASSIFY_LABELS = SMART_LABELS[:250]
MAX_MANUAL_LABELS = 50
MAX_LABEL_LENGTH = 64
BUSY_RETRY_AFTER_S = 10

ml_workers = BoundedWorkers(settings.ml_max_concurrency, settings.ml_queue_timeout_s)


def _parse_labels(raw: str) -> list[str]:
    return [x.strip() for x in (raw or "").split(",") if x.strip()]


def _classify(data: bytes, labels: list[str], top_k: int, min_score: float) -> dict[str, object]:
    """Load the classifier if needed and classify; runs in a worker thread."""

    return get_classifier().classify_bytes(data, labels=labels, top_k=top_k, min_score=min_score)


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


@router.get(
    "/info",
    response_model=MlInfoResponse,
    summary="Get ML model metadata",
    description="Returns basic runtime information about the CLIP classifier and the smart taxonomy size.",
)
def ml_info() -> dict[str, object]:
    """Return runtime metadata for the configured CLIP classifier."""

    return {
        "model_name": settings.clip_model,
        "device": settings.clip_device,
        "smart_labels_count": len(SMART_CLASSIFY_LABELS),
    }


@router.get(
    "/taxonomy",
    response_model=MlTaxonomyResponse,
    summary="Get smart taxonomy",
    description="Returns the backend-managed label pool used by smart ML classification mode.",
)
def ml_taxonomy() -> dict[str, object]:
    """Return the backend-managed smart classification labels."""

    return {"labels": SMART_CLASSIFY_LABELS, "count": len(SMART_CLASSIFY_LABELS)}


@router.get(
    "/examples",
    response_model=MlExamplesResponse,
    summary="Get example presets",
    description="Returns curated label presets that can be used from the frontend or during API exploration.",
)
def ml_examples() -> dict[str, object]:
    """Return curated classification presets for API clients."""

    return {
        "presets": [
            {
                "id": "smart",
                "name": f"Smart ({len(SMART_CLASSIFY_LABELS)} labels)",
                "labels": SMART_CLASSIFY_LABELS,
            },
            {
                "id": "travel",
                "name": "Travel / City",
                "labels": [
                    "city",
                    "street",
                    "bridge",
                    "harbor",
                    "museum",
                    "monument",
                    "statue",
                    "building",
                    "restaurant",
                    "park",
                    "night",
                    "sunset",
                    "hotel",
                    "tower",
                    "church",
                    "beach",
                    "mountain",
                    "market",
                ],
            },
            {
                "id": "pets",
                "name": "Pets",
                "labels": [
                    "cat",
                    "dog",
                    "rabbit",
                    "bird",
                    "hamster",
                    "parrot",
                    "kitten",
                    "puppy",
                    "pet",
                    "animal",
                ],
            },
            {
                "id": "food",
                "name": "Food / Drink",
                "labels": [
                    "food",
                    "meal",
                    "dessert",
                    "coffee",
                    "tea",
                    "pizza",
                    "burger",
                    "salad",
                    "cake",
                    "fruit",
                ],
            },
            {
                "id": "nature",
                "name": "Nature / Landscape",
                "labels": [
                    "forest",
                    "mountain",
                    "river",
                    "waterfall",
                    "ocean",
                    "beach",
                    "lake",
                    "sunset",
                    "snow",
                    "landscape",
                ],
            },
        ]
    }


@router.post(
    "/classify",
    response_model=ClassificationResponse,
    summary="Classify an uploaded image",
    description="Runs CLIP-based classification using either the backend smart taxonomy or custom user-provided labels.",
    responses={
        400: {"model": ErrorResponse, "description": "Empty file or unreadable image."},
        413: {
            "model": ErrorResponse,
            "description": "Uploaded file exceeds the configured size limit.",
        },
        415: {"model": ErrorResponse, "description": "Unsupported file type."},
        422: {
            "model": ErrorResponse,
            "description": "Validation error, missing manual labels, or too many labels.",
        },
        429: {"model": ErrorResponse, "description": "Upload rate limit exceeded."},
        500: {"model": ErrorResponse, "description": "Classification pipeline failed."},
        503: {"model": ErrorResponse, "description": "All classification workers are busy."},
    },
)
async def classify_image(
    file: UploadFile | None = File(default=None),
    image: UploadFile | None = File(default=None),
    smart: bool = Query(
        True, description="Use the backend smart taxonomy instead of manual labels."
    ),
    labels: str = Query(
        "",
        max_length=4000,
        description=(
            "Comma-separated labels used only when smart=false "
            f"(at most {MAX_MANUAL_LABELS} labels of up to {MAX_LABEL_LENGTH} characters)."
        ),
    ),
    top_k: int = Query(3, ge=1, le=3, description="Number of top predictions to return."),
    min_score: float = Query(
        0.15,
        ge=0.0,
        le=1.0,
        description="Confidence threshold below which the result is marked as unknown.",
    ),
) -> dict[str, object]:
    """Classify a size-limited image using smart or custom labels."""

    up = file or image
    if up is None:
        raise ApiError(
            status_code=422,
            error_code=ErrorCode.MISSING_FILE,
            detail="Missing file field.",
        )

    if up.content_type not in settings.allowed_mime:
        raise ApiError(
            status_code=415,
            error_code=ErrorCode.UNSUPPORTED_FILE_TYPE,
            detail="Unsupported file type.",
        )

    try:
        data = await read_upload_limited(up, settings.max_upload_mb * 1024 * 1024)
    except UploadTooLargeError as exc:
        raise ApiError(
            status_code=413,
            error_code=ErrorCode.FILE_TOO_LARGE,
            detail="File too large.",
        ) from exc

    if not data:
        raise ApiError(
            status_code=400,
            error_code=ErrorCode.EMPTY_FILE,
            detail="Empty file.",
        )

    if smart:
        lbls = SMART_CLASSIFY_LABELS
    else:
        lbls = _parse_labels(labels)
        if not lbls:
            raise ApiError(
                status_code=422,
                error_code=ErrorCode.LABELS_REQUIRED,
                detail="Labels are required in manual mode.",
            )
        if len(lbls) > MAX_MANUAL_LABELS or any(len(lbl) > MAX_LABEL_LENGTH for lbl in lbls):
            raise ApiError(
                status_code=422,
                error_code=ErrorCode.LABELS_LIMIT_EXCEEDED,
                detail=(
                    f"Use at most {MAX_MANUAL_LABELS} labels "
                    f"of up to {MAX_LABEL_LENGTH} characters."
                ),
            )

    try:
        result = await ml_workers.run(_classify, data, lbls, top_k, min_score)
        return {
            "predictions": result["predictions"],
            "unknown": result["unknown"],
            "top_k": top_k,
            "min_score": float(min_score),
            "smart": smart,
            "labels_count": len(lbls),
        }
    except WorkerBusyError as exc:
        raise ApiError(
            status_code=503,
            error_code=ErrorCode.SERVER_BUSY,
            detail="Classification is busy. Please try again shortly.",
            headers={"Retry-After": str(BUSY_RETRY_AFTER_S)},
        ) from exc
    except InvalidImageError as exc:
        raise ApiError(
            status_code=400,
            error_code=ErrorCode.INVALID_IMAGE,
            detail="Invalid image.",
        ) from exc
    except (OSError, RuntimeError, ValueError) as exc:
        logger.exception("CLIP classification failed.")
        raise ApiError(
            status_code=500,
            error_code=ErrorCode.IMAGE_CLASSIFICATION_FAILED,
            detail="Image classification failed.",
        ) from exc
