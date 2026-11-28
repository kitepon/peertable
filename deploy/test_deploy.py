"""Host deployment boundary: up.sh starts deploy-room.py and hands it no key; no production changes."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

SOURCE = Path(__file__).resolve().parent


class DeploymentTests(unittest.TestCase):
    def test_up_runs_deploy_in_its_directory_without_any_key(self):
        with tempfile.TemporaryDirectory(prefix="peertable-deploy-") as directory:
            root = Path(directory)
            shutil.copyfile(SOURCE / "up.sh", root / "up.sh")
            bin_dir = root / "bin"
            bin_dir.mkdir()
            fake = bin_dir / "python3"
            fake.write_text('#!/bin/sh\n[ "$PWD" = "$EXPECTED_CWD" ] || exit 91\n'
                            '[ "${PEERTABLE_POST_TOKEN+x}${OP_SERVICE_ACCOUNT_TOKEN+x}" = "" ] || exit 93\n'
                            'printf "%s\\n" "$@" > "$EXPECTED_CWD/called"\n')
            fake.chmod(0o700)
            env = os.environ.copy()
            env.update(PATH=str(bin_dir) + os.pathsep + env["PATH"], EXPECTED_CWD=str(root),
                       OP_SERVICE_ACCOUNT_TOKEN="shared-fixture-must-not-be-used")
            env.pop("PEERTABLE_POST_TOKEN", None)
            self.assertEqual(subprocess.run(["sh", str(root / "up.sh")], env=env, capture_output=True).returncode, 0)
            self.assertEqual((root / "called").read_text().splitlines(), ["./deploy-room.py"])


if __name__ == "__main__":
    unittest.main()
