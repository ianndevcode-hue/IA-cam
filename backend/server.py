from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import base64
import asyncio
from pathlib import Path
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, timezone
import fal_client

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="IACam Edge AI")
api_router = APIRouter(prefix="/api")

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger("iacam")

# ---------------------------------------------------------------------------
# Real upscaling models exposed by fal-ai/esrgan (Real-ESRGAN family).
# These are genuine ESRGAN weights (the same family Upscayl ships) — faithful
# super-resolution, NOT generative reconstruction, so text/numbers are kept.
# ---------------------------------------------------------------------------
UPSCALE_MODELS = [
    {"id": "real-esrgan-4x", "fal_model": "RealESRGAN_x4plus", "name": "Real-ESRGAN 4×",
     "desc": "Uso geral — fotos e paisagens", "scale": 4, "size_mb": 67, "recommended": True},
    {"id": "real-esrgan-2x", "fal_model": "RealESRGAN_x2plus", "name": "Real-ESRGAN 2×",
     "desc": "Ampliação 2× mais rápida", "scale": 2, "size_mb": 67, "recommended": False},
    {"id": "realesrnet-4x", "fal_model": "RealESRNet_x4plus", "name": "RealESRNet 4×",
     "desc": "Suave, menos artefatos", "scale": 4, "size_mb": 67, "recommended": False},
    {"id": "general-v3-4x", "fal_model": "realesr-general-x4v3", "name": "Geral v3 4×",
     "desc": "Equilibrado, detalhes naturais", "scale": 4, "size_mb": 17, "recommended": False},
    {"id": "anime-art-4x", "fal_model": "RealESRGAN_x4plus_anime_6B", "name": "Arte / Ilustração 4×",
     "desc": "Desenhos e arte digital", "scale": 4, "size_mb": 18, "recommended": False},
]
MODELS_BY_ID = {m["id"]: m for m in UPSCALE_MODELS}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------------------------- Models --------------------------------------
class JobCreate(BaseModel):
    name: str
    image_base64: str
    model_id: str
    scale: int = 4
    face: bool = False
    source_width: Optional[int] = None
    source_height: Optional[int] = None


class Job(BaseModel):
    id: str
    name: str
    model_id: str
    model_name: str
    scale: int
    face: bool
    status: str  # queued | processing | done | failed
    progress: int = 0
    result_url: Optional[str] = None
    result_width: Optional[int] = None
    result_height: Optional[int] = None
    source_url: Optional[str] = None
    source_width: Optional[int] = None
    source_height: Optional[int] = None
    error: Optional[str] = None
    created_at: str
    updated_at: str


async def _update(job_id: str, **fields):
    fields["updated_at"] = now_iso()
    await db.jobs.update_one({"id": job_id}, {"$set": fields})


async def _to_fal_url(image_base64: str) -> str:
    """Upload bytes to fal and return a hosted URL (reusable for retry)."""
    raw = base64.b64decode(image_base64)
    if hasattr(fal_client, "upload_async"):
        try:
            return await fal_client.upload_async(raw, "image/jpeg")
        except Exception as e:  # fallback to inline data URI
            logger.warning("fal upload failed, using data URI: %s", e)
    return "data:image/jpeg;base64," + image_base64


async def process_job(job_id: str, fal_model: str, scale: int, face: bool,
                      image_base64: Optional[str] = None, source_url: Optional[str] = None):
    try:
        await _update(job_id, status="processing", progress=10, error=None)
        if not source_url:
            source_url = await _to_fal_url(image_base64)
            await _update(job_id, source_url=source_url, progress=35)
        else:
            await _update(job_id, progress=35)

        handler = await fal_client.submit_async("fal-ai/esrgan", arguments={
            "image_url": source_url,
            "scale": scale,
            "model": fal_model,
            "output_format": "jpeg",
            "face": face,
        })
        result = await handler.get()
        img = (result or {}).get("image") or {}
        if not img.get("url"):
            raise RuntimeError("A IA não retornou imagem.")
        await _update(job_id, status="done", progress=100,
                      result_url=img.get("url"),
                      result_width=img.get("width"),
                      result_height=img.get("height"))
        logger.info("job %s done", job_id)
    except Exception as e:
        logger.exception("job %s failed", job_id)
        await _update(job_id, status="failed", progress=0, error=str(e)[:300])


# ---------------------------- Routes --------------------------------------
@api_router.get("/")
async def root():
    return {"app": "IACam Edge AI", "status": "ok", "fal_configured": bool(os.environ.get("FAL_KEY"))}


@api_router.get("/models")
async def get_models():
    return UPSCALE_MODELS


@api_router.post("/jobs", response_model=Job)
async def create_job(payload: JobCreate):
    model = MODELS_BY_ID.get(payload.model_id)
    if not model:
        raise HTTPException(status_code=400, detail="Modelo de IA inválido")
    if not os.environ.get("FAL_KEY"):
        raise HTTPException(status_code=503, detail="FAL_KEY não configurada no servidor")

    job_id = str(uuid.uuid4())
    doc = {
        "id": job_id,
        "name": payload.name,
        "model_id": model["id"],
        "model_name": model["name"],
        "scale": payload.scale,
        "face": payload.face,
        "status": "queued",
        "progress": 0,
        "result_url": None,
        "result_width": None,
        "result_height": None,
        "source_url": None,
        "source_width": payload.source_width,
        "source_height": payload.source_height,
        "error": None,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.jobs.insert_one(dict(doc))
    asyncio.create_task(process_job(job_id, model["fal_model"], payload.scale,
                                    payload.face, image_base64=payload.image_base64))
    doc.pop("_id", None)
    return Job(**doc)


@api_router.get("/jobs", response_model=List[Job])
async def list_jobs():
    docs = await db.jobs.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return [Job(**d) for d in docs]


@api_router.get("/jobs/{job_id}", response_model=Job)
async def get_job(job_id: str):
    d = await db.jobs.find_one({"id": job_id}, {"_id": 0})
    if not d:
        raise HTTPException(status_code=404, detail="Trabalho não encontrado")
    return Job(**d)


@api_router.post("/jobs/{job_id}/retry", response_model=Job)
async def retry_job(job_id: str):
    d = await db.jobs.find_one({"id": job_id}, {"_id": 0})
    if not d:
        raise HTTPException(status_code=404, detail="Trabalho não encontrado")
    if not d.get("source_url"):
        raise HTTPException(status_code=400, detail="Sem imagem de origem — recapture e reenvie")
    model = MODELS_BY_ID.get(d["model_id"], UPSCALE_MODELS[0])
    await _update(job_id, status="queued", progress=0, error=None, result_url=None)
    asyncio.create_task(process_job(job_id, model["fal_model"], d["scale"],
                                    d["face"], source_url=d["source_url"]))
    d.update({"status": "queued", "progress": 0, "error": None, "result_url": None})
    return Job(**d)


@api_router.delete("/jobs/{job_id}")
async def delete_job(job_id: str):
    res = await db.jobs.delete_one({"id": job_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Trabalho não encontrado")
    return {"deleted": True, "id": job_id}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
