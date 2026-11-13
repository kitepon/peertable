#!/bin/sh
# The host wrapper resolves references without passing its credential to the child.
set -eu
cd -- "$(dirname -- "$0")"
unset BASH_ENV ENV
unset OP_SERVICE_ACCOUNT_TOKEN
exec "$HOME/.local/bin/dotagents-op-run" --env-file op.env -- python3 ./deploy-room.py
