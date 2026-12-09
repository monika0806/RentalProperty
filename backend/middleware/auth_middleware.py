import os
from functools import wraps
from flask import request, jsonify, g
import jwt

JWT_SECRET = os.getenv("JWT_SECRET", "rentease_dev_jwt_secret_9a8f2e4c1b7d6035")


def _extract_token():
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header.split(" ", 1)[1].strip()
    return None


def token_required(f):
    """Verify JWT Bearer token and attach user claims to flask.g.user."""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = _extract_token()
        if not token:
            return jsonify({"error": "Authentication required. Missing Bearer token."}), 401
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
            g.user = payload
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Session expired. Please log in again."}), 401
        except jwt.InvalidTokenError:
            return jsonify({"error": "Invalid authentication token."}), 401
        return f(*args, **kwargs)
    return decorated


def landlord_required(f):
    """Restrict access strictly to landlord/administrator users."""
    @wraps(f)
    @token_required
    def decorated(*args, **kwargs):
        if g.user.get("role") != "landlord":
            return jsonify({"error": "Forbidden. Landlord administrator access required."}), 403
        return f(*args, **kwargs)
    return decorated


def tenant_or_landlord_required(f):
    """Allow authenticated landlords or tenants (routes must check tenant_id ownership)."""
    @wraps(f)
    @token_required
    def decorated(*args, **kwargs):
        if g.user.get("role") not in ("landlord", "tenant"):
            return jsonify({"error": "Forbidden. Invalid user role."}), 403
        return f(*args, **kwargs)
    return decorated
