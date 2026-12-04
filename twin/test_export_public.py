import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import export_public


class PublicExportTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.home = Path(temporary.name)
        self.root = self.home / "kb"
        self.source = self.root / "99-maintenance/public.jsonl"
        self.source.parent.mkdir(parents=True)
        self.checksum = self.home / "public-index.json.sha256"
        self.row = {
            "id": "lf-001",
            "visibility": "public",
            "title": "示例",
            "content": "我喜欢写代码。",
        }
        self.text = json.dumps(self.row) + "\n"
        self.source.write_text(self.text)

    def test_expired_release_invalidates_old_index(self):
        def render(root):
            return self.text, []

        with patch("runpy.run_path", return_value={"render": render}):
            export_public.export(self.root, self.home, "")
            self.assertTrue(self.checksum.exists())
            self.source.write_text(self.text + self.text)
            with self.assertRaises(ValueError):
                export_public.export(self.root, self.home, "")
            self.assertFalse(self.checksum.exists())

    def test_rejects_private_fields_even_if_public_flag_is_present(self):
        for field in ({"visibility": "internal"}, {"path": "source.md"}):
            with patch.object(
                export_public, "verified_lines", return_value=[json.dumps(self.row | field)]
            ), self.assertRaises(ValueError):
                export_public.export(self.root, self.home, "")

    def test_revocation_during_embedding_disables_access(self):
        with patch.object(
            export_public, "verified_lines", side_effect=[[self.text], []]
        ), patch.object(
            export_public, "encode", return_value=export_public.np.ones((1, 4))
        ), self.assertRaises(ValueError):
            export_public.export(self.root, self.home, "local")
        self.assertFalse(self.checksum.exists())
