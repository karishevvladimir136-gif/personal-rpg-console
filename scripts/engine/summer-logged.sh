#!/usr/bin/env bash
# ENGINE_2D_0 Part B: run one Summer command with the network log on.
#   scripts/engine/summer-logged.sh <label> <command...>
# Every HTTP(S) client is pointed at the logging proxy (scripts/engine/netlog-proxy.py on
# 127.0.0.1:8899, which chains to the session proxy); nothing is exempt, npm's registry
# included. strace records every connect() the process tree makes, to catch anything
# that bypasses the proxy. HOME is ../summer, so Summer's files stay beside the repo.
set -uo pipefail
LABEL="$1"; shift
LOGDIR="${SUMMER_NETLOG_DIR:-/home/user/summer-netlog}"
mkdir -p "$LOGDIR" /home/user/summer
echo "$LABEL" > "$LOGDIR/net.jsonl.label"
P=http://127.0.0.1:8899
env HOME=/home/user/summer \
  https_proxy=$P HTTPS_PROXY=$P http_proxy=$P HTTP_PROXY=$P \
  npm_config_https_proxy=$P npm_config_proxy=$P GLOBAL_AGENT_HTTPS_PROXY=$P GLOBAL_AGENT_HTTP_PROXY=$P \
  no_proxy=localhost,127.0.0.1 NO_PROXY=localhost,127.0.0.1 npm_config_noproxy=localhost,127.0.0.1 GLOBAL_AGENT_NO_PROXY=localhost,127.0.0.1 \
  NODE_USE_ENV_PROXY=1 \
  strace -f -qq -e trace=connect -o "$LOGDIR/strace-$LABEL.txt" "$@"
STATUS=$?
echo "" > "$LOGDIR/net.jsonl.label"
echo "[summer-logged] $LABEL exit=$STATUS" >&2
exit $STATUS
