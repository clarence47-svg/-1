COMPOSE := docker compose -f compose.yaml -f compose.dev.yaml

.PHONY: up down build logs ps shell test migrate migration bootstrap-users clean

up:
	$(COMPOSE) up -d --build

down:
	$(COMPOSE) down --remove-orphans

build:
	$(COMPOSE) build

logs:
	$(COMPOSE) logs -f backend db migrate

ps:
	$(COMPOSE) ps -a

shell:
	$(COMPOSE) exec backend /bin/sh

test:
	$(COMPOSE) run --rm backend pytest

migrate:
	$(COMPOSE) run --rm migrate alembic upgrade head

migration:
	@test -n "$(name)" || (echo 'Usage: make migration name="message"' && exit 1)
	$(COMPOSE) run --rm migrate alembic revision --autogenerate -m "$(name)"

bootstrap-users:
	$(COMPOSE) run --rm backend python -m app.scripts.bootstrap_users

clean:
	$(COMPOSE) down --remove-orphans --rmi local
