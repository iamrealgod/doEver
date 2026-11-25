PYTHON = .local/env/bin/python
TWIN_PORT ?= 18080
export TWIN_PORT

.PHONY: ingest setup
setup:
	uv venv --allow-existing --python 3.12 .local/env
	uv pip install --python $(PYTHON) -r requirements.txt
ingest:
	$(PYTHON) knowledge.py