#!/bin/sh
# Keys come from the BellTeam authentication broker (item named by the command; 2026-11-26).
set -eu
cd -- "$(dirname -- "$0")"
unset BASH_ENV ENV
unset OP_SERVICE_ACCOUNT_TOKEN
exec "$HOME/.local/bin/auth" exec python3 ./deploy-room.py
