SHELL := /bin/bash

COMPOSE_FULL := docker compose -f compose.yaml
COMPOSE_LITE := docker compose -f compose.lite.yaml
COMPOSE_DEV := docker compose -f compose.yaml -f compose.dev.yaml
COMPOSE_GPU := docker compose -f compose.yaml -f compose.gpu.yaml

-include .env
APP_PORT ?= 3000

.DEFAULT_GOAL := help
.PHONY: help init up up-lite up-gpu dev down down-lite logs ps health pull-model migrate seed backup-db bench-llm test lint typecheck build check docker-test

help: ## Show available commands
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

init: ## Create .env with a generated APP_SECRET when missing
	@if [ ! -f .env ]; then \
		cp .env.example .env; \
		secret=$$(node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"); \
		sed -i "s|^APP_SECRET=.*|APP_SECRET=$$secret|" .env; \
		chmod 600 .env; \
		echo "Created .env with a generated APP_SECRET."; \
	fi

up: init ## Build and start app + SQLite + Ollama (full stack)
	$(COMPOSE_FULL) up -d --build

up-lite: init ## Build and start app + SQLite only (no model)
	$(COMPOSE_LITE) up -d --build

up-gpu: init ## Start the full stack with an NVIDIA GPU reservation
	$(COMPOSE_GPU) up -d --build

dev: init ## Run the full stack with source bind mounts and hot reload
	$(COMPOSE_DEV) up --build

down: ## Stop the full stack, preserving volumes
	$(COMPOSE_FULL) down

down-lite: ## Stop the lite stack, preserving volumes
	$(COMPOSE_LITE) down

logs: ## Follow web and Ollama logs
	$(COMPOSE_FULL) logs -f --tail=100 web ollama

ps: ## Show compose service status
	$(COMPOSE_FULL) ps

health: ## Check the local health endpoint
	curl -fsS http://127.0.0.1:$(APP_PORT)/api/health

pull-model: init ## Retry the Ollama model pull
	$(COMPOSE_FULL) up -d ollama
	$(COMPOSE_FULL) run --rm ollama-init

migrate: init ## Apply migrations and seed inside the compose stack
	$(COMPOSE_FULL) run --rm db-migrate

seed: init ## Re-run the deterministic demo seed inside the compose stack
	$(COMPOSE_FULL) run --rm db-migrate

backup-db: ## Write a consistent SQLite snapshot into ./backups
	@mkdir -p backups
	@path=$$($(COMPOSE_FULL) exec -T web node scripts/backup-db.mjs); \
	$(COMPOSE_FULL) cp "web:$$path" ./backups/; \
	echo "Backup written to ./backups/$${path##*/}"

bench-llm: ## Measure local model TTFT and tokens/sec inside the web container
	$(COMPOSE_FULL) exec -T web node scripts/benchmark-llm.mjs

test: ## Run Vitest
	pnpm test

lint: ## Run ESLint
	pnpm lint

typecheck: ## Run TypeScript
	pnpm typecheck

build: ## Build the Next.js app on the host
	pnpm build

check: ## Run the full host verification suite
	pnpm check

docker-test: up-lite ## Build, start, and health-check the lite stack
	@for i in $$(seq 1 30); do \
		if curl -fsS http://127.0.0.1:$(APP_PORT)/api/health >/dev/null; then \
			echo "health: ok"; \
			exit 0; \
		fi; \
		sleep 2; \
	done; \
	echo "health: failed"; \
	$(COMPOSE_LITE) logs --tail=100 web db-migrate; \
	exit 1
