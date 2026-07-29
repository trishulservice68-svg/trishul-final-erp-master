from fastapi import APIRouter
from app.api.v1.endpoints import (
    companies,
    clients,
    sites,
    guards,
    deployments,
    attendance,
    advances,
    uniforms,
    payroll,
    invoices,
    payments,
    expenses,
    dashboard,
    exports,
    auth,
    mobile,
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(companies.router, prefix="/companies", tags=["Companies"])
api_router.include_router(clients.router, prefix="/clients", tags=["Clients"])
api_router.include_router(sites.router, prefix="/sites", tags=["Sites"])
api_router.include_router(guards.router, prefix="/guards", tags=["Guards"])
api_router.include_router(deployments.router, prefix="/deployments", tags=["Deployments"])
api_router.include_router(attendance.router, prefix="/attendance", tags=["Attendance"])
api_router.include_router(advances.router, prefix="/advances", tags=["Advances"])
api_router.include_router(uniforms.router, prefix="/uniforms", tags=["Uniforms"])
api_router.include_router(payroll.router, prefix="/payroll", tags=["Payroll"])
api_router.include_router(invoices.router, prefix="/invoices", tags=["Invoices"])
api_router.include_router(payments.router, prefix="/payments", tags=["Payments"])
api_router.include_router(expenses.router, prefix="/expenses", tags=["Expenses"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
api_router.include_router(exports.router, prefix="/exports", tags=["Exports"])
api_router.include_router(mobile.router, prefix="/mobile", tags=["Mobile"])
