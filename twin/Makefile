PYTHON = .local/env/bin/python
TWIN_PORT ?= 18080
export TWIN_PORT

.PHONY: setup ingest update test evaluate optimize benchmark public admin report export-public live-chat
setup:
	uv venv --allow-existing --python 3.12 .local/env
	uv pip install --python $(PYTHON) -r requirements.txt
ingest:
	$(PYTHON) knowledge.py
export-public:
	$(PYTHON) export_public.py
live-chat:
	$(PYTHON) live_chat.py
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
public:
	$(PYTHON) public_test.py
	$(PYTHON) dialogues.py
	$(PYTHON) interview.py
	$(PYTHON) -c 'import json, pathlib; assert all(row["passed"] for name in ("public","dialogues","interview") for row in json.loads(pathlib.Path(".local",name+".json").read_text()))'
admin:
	$(PYTHON) admin.py
report:
	$(PYTHON) report.py
