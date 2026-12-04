PYTHON = .local/env/bin/python
TWIN_PORT ?= 18080
export TWIN_PORT

.PHONY: ingest setup update evaluate optimize benchmark admin report test export-public
setup:
	uv venv --allow-existing --python 3.12 .local/env
	uv pip install --python $(PYTHON) -r requirements.txt
ingest:
	$(PYTHON) knowledge.py
export-public:
	$(PYTHON) export_public.py
update: ingest
	$(PYTHON) -c "from evaluate import evaluate; print(evaluate(False))"
test:
	$(PYTHON) -m unittest
evaluate:
	$(PYTHON) evaluate.py
	$(PYTHON) compare_sizes.py
	$(PYTHON) check_answers.py
benchmark:
	$(PYTHON) questions.py
	$(PYTHON) natural_eval.py
	$(PYTHON) simulation.py
optimize:
	$(PYTHON) natural_eval.py
admin:
	$(PYTHON) admin.py
report:
	$(PYTHON) report.py
