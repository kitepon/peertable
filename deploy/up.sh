#!/bin/sh
# No key is handed to this process: the acceptance probe uses `auth http peertable` (granted to this unit) and the room holds only a SHA-256.
set -eu
cd -- "$(dirname -- "$0")"
unset BASH_ENV ENV
unset OP_SERVICE_ACCOUNT_TOKEN
exec python3 ./deploy-room.py
