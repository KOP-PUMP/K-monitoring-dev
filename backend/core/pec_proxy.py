"""PEC system proxy.

The browser can't call https://www.pecsystem.net from k-monitor.com (PEC sends no CORS
header for our domain), so the frontend calls these endpoints instead and the backend
asks PEC. Only the PEC files below are allowed. The big model list and each factory
curve are cached for 10 minutes so many users don't trip PEC's rate limit.
"""
import logging
import os

import requests
from django.core.cache import cache
from django.http import HttpResponse
from ninja.errors import HttpError
from ninja_extra import api_controller, http_get, http_post
from ninja_jwt.authentication import JWTAuth

logger = logging.getLogger(__name__)

PEC_API_URL = os.getenv("PEC_API_URL", "https://www.pecsystem.net").rstrip("/")
GET_FILES = {"factory_model_api.php", "pec_person_api.php", "customer_api.php", "contact_api.php"}
POST_FILES = {"factory_curve_api.php"}
CACHE_SECONDS = 600
TIMEOUT = 20


def _reply(resp):
    return HttpResponse(resp.content, status=resp.status_code,
                        content_type=resp.headers.get("Content-Type", "application/json"))


def _cached(key, fetch):
    hit = cache.get(key)
    if hit is not None:
        content, status, ctype = hit
        return HttpResponse(content, status=status, content_type=ctype)
    resp = fetch()
    # Only cache real JSON answers, never "Too many requests" or errors.
    if resp.status_code == 200 and resp.content[:1] in (b"[", b"{"):
        cache.set(key, (resp.content, 200, resp.headers.get("Content-Type", "application/json")), CACHE_SECONDS)
    return _reply(resp)


@api_controller('/pec', tags=['PEC proxy'], auth=JWTAuth())
class PECProxyController:
    @http_get('/{name}')
    def pec_get(self, request, name: str):
        if name not in GET_FILES:
            raise HttpError(404, "Unknown PEC endpoint")
        params = request.GET.dict()
        try:
            fetch = lambda: requests.get(f"{PEC_API_URL}/{name}", params=params, timeout=TIMEOUT)
            if name == "factory_model_api.php" and not params:
                return _cached("pec:factory_models", fetch)
            return _reply(fetch())
        except requests.RequestException as e:
            logger.warning("PEC %s failed: %s", name, e)
            raise HttpError(502, "Couldn't reach PEC")

    @http_post('/{name}')
    def pec_post(self, request, name: str):
        if name not in POST_FILES:
            raise HttpError(404, "Unknown PEC endpoint")
        data = request.POST.dict()
        if not data and request.body:
            try:
                import json
                data = json.loads(request.body)
            except ValueError:
                data = {}
        try:
            fetch = lambda: requests.post(f"{PEC_API_URL}/{name}", data=data, timeout=TIMEOUT)
            fac = str(data.get("fac_number") or "")
            if fac and set(data) == {"fac_number"}:
                return _cached(f"pec:curve:{fac}", fetch)
            return _reply(fetch())
        except requests.RequestException as e:
            logger.warning("PEC %s failed: %s", name, e)
            raise HttpError(502, "Couldn't reach PEC")
