import os
from flask import Flask, jsonify, request, send_from_directory
from config import Config
from extensions import db, migrate, socketio, cors
from routes.auth import auth_bp
from routes.plans import plans_bp
from routes.chat import chat_bp
from routes.wallet import wallet_bp
from routes.venues import venues_bp
from routes.partner import partner_bp
from routes.safety import safety_bp
from routes.admin import admin_bp
from seed import seed_initial_data

FRONTEND_DIST_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")
)


def create_app(config_class=Config, seed_on_empty=True):
    has_dist = os.path.isdir(FRONTEND_DIST_DIR)
    app = Flask(
        __name__,
        static_folder=FRONTEND_DIST_DIR if has_dist else None,
        static_url_path="",
    )
    app.config.from_object(config_class)

    db.init_app(app)
    migrate.init_app(app, db)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config.get("CORS_ORIGINS", "*")}},
        supports_credentials=True,
    )
    socketio.init_app(app, cors_allowed_origins=app.config.get("CORS_ORIGINS", "*"))

    app.register_blueprint(auth_bp)
    app.register_blueprint(plans_bp)
    app.register_blueprint(chat_bp)
    app.register_blueprint(wallet_bp)
    app.register_blueprint(venues_bp)
    app.register_blueprint(partner_bp)
    app.register_blueprint(safety_bp)
    app.register_blueprint(admin_bp)

    @app.after_request
    def apply_security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)")
        return response

    @app.route("/api/health", methods=["GET"])
    def health():
        has_smtp = bool(
            app.config.get("SMTP_HOST")
            and app.config.get("SMTP_USER")
            and app.config.get("SMTP_PASS")
        )
        has_rzp = bool(
            app.config.get("RAZORPAY_KEY_ID")
            and app.config.get("RAZORPAY_KEY_SECRET")
        )
        db_uri = app.config.get("SQLALCHEMY_DATABASE_URI", "")
        if db_uri.startswith("mysql"):
            db_kind = "tidb"
        elif db_uri.startswith("postgresql"):
            db_kind = "postgresql"
        else:
            db_kind = "sqlite"
        return jsonify({
            "status": "ok",
            "service": "nightgo-api",
            "pilot": "Delhi NCR",
            "readiness": {
                "database": db_kind,
                "email_otp": "smtp_live" if has_smtp else "sandbox_dev",
                "payments": "razorpay_configured" if has_rzp else "sandbox_test",
                "kyc": app.config.get("KYC_PROVIDER", "sandbox"),
            },
        })

    if has_dist:
        @app.route("/", defaults={"path": ""})
        @app.route("/<path:path>")
        def serve_spa(path):
            if path.startswith("api/") or path.startswith("socket.io/"):
                return jsonify({"error": "Resource not found."}), 404
            candidate = os.path.join(FRONTEND_DIST_DIR, path)
            if path and os.path.isfile(candidate):
                return send_from_directory(FRONTEND_DIST_DIR, path)
            return send_from_directory(FRONTEND_DIST_DIR, "index.html")

    @app.errorhandler(404)
    def handle_404(err):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Resource not found."}), 404
        if has_dist:
            return send_from_directory(FRONTEND_DIST_DIR, "index.html")
        return jsonify({"error": "Resource not found."}), 404

    @app.errorhandler(500)
    def handle_500(err):
        return jsonify({"error": "Internal server error."}), 500

    with app.app_context():
        db.create_all()
        _ensure_schema_columns()
        if seed_on_empty and not app.config.get("TESTING"):
            seed_initial_data()

    return app


def _ensure_schema_columns():
    """Safely add new NIGHT GO columns to existing tables when running without Alembic migration."""
    from sqlalchemy import inspect, text

    inspector = inspect(db.engine)
    dialect = db.engine.dialect.name
    is_mysql = dialect == "mysql"
    json_type = "JSONB" if dialect == "postgresql" else ("JSON" if is_mysql else "TEXT")

    migrations = {
        "users": [
            ("username", "VARCHAR(64) NULL"),
            ("nightlife_preferences", "JSON NULL" if is_mysql else f"{json_type} DEFAULT '{{}}'"),
            ("notification_settings", "JSON NULL" if is_mysql else f"{json_type} DEFAULT '{{}}'"),
            ("signup_ip", "VARCHAR(64) DEFAULT ''"),
            ("last_login_ip", "VARCHAR(64) DEFAULT ''"),
            ("last_login_at", "DATETIME NULL" if is_mysql else "TIMESTAMP NULL"),
        ],
        "plans": [
            ("venue_id", "INTEGER"),
            ("cover_image_url", "MEDIUMTEXT NULL" if is_mysql else "TEXT DEFAULT ''"),
            ("budget_per_person_inr", "INTEGER DEFAULT 1500 NOT NULL"),
            ("music_preferences", "JSON NULL" if is_mysql else f"{json_type} DEFAULT '[]'"),
            ("group_rules", "TEXT NULL" if is_mysql else "TEXT DEFAULT ''"),
            ("access_preference", "VARCHAR(32) DEFAULT 'mixed' NOT NULL"),
            ("is_closed", "BOOLEAN DEFAULT FALSE NOT NULL"),
        ],
        "venues": [
            ("category", "VARCHAR(64) DEFAULT 'Lounges' NOT NULL"),
            ("music_genres", "JSON NULL" if is_mysql else f"{json_type} DEFAULT '[]'"),
            ("age_restriction", "VARCHAR(64) DEFAULT '21+'"),
            ("dress_code", "VARCHAR(120) DEFAULT 'Smart Casual'"),
            ("map_lat", "FLOAT"),
            ("map_lng", "FLOAT"),
            ("map_url", "VARCHAR(400) DEFAULT ''"),
        ],
        "verifications": [
            ("submitted_dob", "DATE NULL"),
            ("document_filename", "VARCHAR(255) NULL"),
            ("document_mime_type", "VARCHAR(120) NULL"),
            ("document_data", "MEDIUMTEXT NULL" if is_mysql else "TEXT NULL"),
            ("face_photo_filename", "VARCHAR(255) NULL"),
            ("face_photo_mime_type", "VARCHAR(120) NULL"),
            ("face_photo_data", "MEDIUMTEXT NULL" if is_mysql else "TEXT NULL"),
            ("face_photo_hash", "VARCHAR(64) NULL"),
            ("face_descriptor", "JSON NULL" if is_mysql else f"{json_type} NULL"),
            ("team_email_sent", "BOOLEAN DEFAULT FALSE NOT NULL"),
            ("team_email_sent_at", "DATETIME NULL" if is_mysql else "TIMESTAMP NULL"),
            ("team_email_recipient", "VARCHAR(180) NULL"),
        ],
        "users": [
            ("deleted_at", "DATETIME NULL" if is_mysql else "TIMESTAMP NULL"),
        ],
    }

    for table, cols in migrations.items():
        if not inspector.has_table(table):
            continue
        existing = {c["name"] for c in inspector.get_columns(table)}
        for col_name, col_def in cols:
            if col_name not in existing:
                try:
                    db.session.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}"))
                    db.session.commit()
                except Exception:
                    db.session.rollback()


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    debug_mode = os.environ.get("FLASK_ENV", "development") == "development"
    socketio.run(app, host="0.0.0.0", port=port, debug=debug_mode, allow_unsafe_werkzeug=True)
