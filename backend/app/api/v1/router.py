from fastapi import APIRouter

from app.modules.auth.router import router as auth_router
from app.modules.contracts.router import router as contracts_router
from app.modules.health.router import router as health_router
from app.modules.orders.router import router as orders_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(contracts_router)
api_router.include_router(orders_router)
