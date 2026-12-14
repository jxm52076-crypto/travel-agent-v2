.PHONY: help durable dev-api dev-web test test-node

PYTHON ?= python
HOST ?= 127.0.0.1

help:
	@echo "商旅助手开发入口"
	@echo "  make durable   构建并启动可选的 pi-durable 服务 (8788)"
	@echo "  make dev-api   启动 FastAPI (8000)；pi-durable 不可用时自动降级本地路径"
	@echo "  make dev-web   启动 web-next (3000)"
	@echo "  make test      Python 单测（pytest）"
	@echo "  make test-node Node 单测（pi-durable 任务模型）"

durable:
	cd services/pi-durable && npm ci && npm run build && npm start

dev-api:
	$(PYTHON) -m uvicorn server:app --host $(HOST) --port 8000

dev-web:
	cd web-next && npm run dev -- --hostname $(HOST)

test:
	$(PYTHON) -m pytest tests/eval/run_eval.py -q

test-node:
	cd services/pi-durable && npm test
