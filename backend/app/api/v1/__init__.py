from fastapi import APIRouter

from app.api.v1.devices    import router as devices_router
from app.api.v1.dashboard  import router as dashboard_router
from app.api.v1.monitoring import router as monitoring_router
from app.api.v1.reports    import router as reports_router
from app.api.v1.map        import router as map_router
from app.api.v1.detection  import router as detection_router
from app.api.v1.accidents  import router as accidents_router
from app.api.v1.chat       import router as chat_router

router = APIRouter(prefix="/api/v1")
router.include_router(devices_router)
router.include_router(dashboard_router)
router.include_router(monitoring_router)
router.include_router(reports_router)
router.include_router(map_router)
router.include_router(detection_router)
router.include_router(accidents_router)
router.include_router(chat_router)
