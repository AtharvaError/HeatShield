.PHONY: help setup seed demo test lint build-frontend

help:
	@echo "HeatShield commands:"
	@echo "  make setup          - Install backend and frontend dependencies locally"
	@echo "  make seed           - Seed database with Nagpur pilot zones, SAMPLE data & demo users"
	@echo "  make demo           - Start full stack (db, backend, worker, frontend) via Docker Compose"
	@echo "  make test           - Run backend unit and API tests"
	@echo "  make build-frontend - Typecheck and build frontend"

setup:
	cd backend && pip install -r requirements.txt
	cd frontend && npm install

seed:
	python scripts/seed_db.py

demo:
	docker compose up --build -d
	@echo "Waiting for backend..."
	@sleep 5
	docker compose exec backend python /app/scripts/seed_db.py
	@echo "HeatShield ready:"
	@echo "  Citizen / App : http://localhost:5173"
	@echo "  Pitch Mode    : http://localhost:5173/pitch"
	@echo "  Authority     : http://localhost:5173/authority"
	@echo "  API Docs      : http://localhost:8000/docs"

test:
	cd backend && pytest -v

build-frontend:
	cd frontend && npm run build
