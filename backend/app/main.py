from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import auth, charts, measurements, recommendations
from app.core.config import settings

app = FastAPI(title="FitMatch API")

# Lets the React dev server (a different origin) call this API from the browser.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,  # we use an Authorization header, not cookies
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(measurements.router)
app.include_router(charts.router)
app.include_router(recommendations.router)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok"}
