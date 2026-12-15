from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.api.v1.auth import router as auth_router
from app.api.v1.devices    import router as devices_router
from app.api.v1.dashboard  import router as dashboard_router
from app.api.v1.monitoring import router as monitoring_router
from app.api.v1.reports    import router as reports_router
from app.api.v1.detection  import router as detection_router
from app.api.v1.accidents  import router as accidents_router
from app.api.v1.evaluation import router as evaluation_router

router = APIRouter(prefix="/api/v1")
router.include_router(auth_router)

_protected = [Depends(get_current_user)]
router.include_router(devices_router,    dependencies=_protected)
router.include_router(dashboard_router,  dependencies=_protected)
router.include_router(monitoring_router, dependencies=_protected)
router.include_router(reports_router,    dependencies=_protected)
router.include_router(detection_router,  dependencies=_protected)
router.include_router(accidents_router,  dependencies=_protected)
router.include_router(evaluation_router, dependencies=_protected)
