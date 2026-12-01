#!/bin/bash
# ENGINE_2D_0: run one Summer command with the network log on. Usage: summer-run.sh <label> <command…>
# Clean environment (no app keys reach Summer), HOME beside the repo, all HTTP(S) through the log proxy (39400),
# and strace on connect/sendto for anything that bypasses the proxy (direct sockets, DNS).
SUMMER=${SUMMER_DIR:-$(cd "$(dirname "$0")/../../.." && pwd)/summer}
L=$SUMMER/netlog
label=$1; shift
P=http://127.0.0.1:39400
echo "{\"t\":\"$(date -u +%FT%TZ)\",\"kind\":\"command\",\"label\":\"$label\",\"argv\":\"$*\"}" >> $L/netlog.jsonl
env -i HOME=$SUMMER/home USER=root TERM=dumb LANG=C.UTF-8 \
  PATH=$SUMMER/cli/node_modules/.bin:/opt/node24/bin:/usr/local/bin:/usr/bin:/bin \
  HTTPS_PROXY=$P HTTP_PROXY=$P https_proxy=$P http_proxy=$P NODE_USE_ENV_PROXY=1 \
  NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt SSL_CERT_FILE=/root/.ccr/ca-bundle.crt REQUESTS_CA_BUNDLE=/root/.ccr/ca-bundle.crt \
  npm_config_cache=$SUMMER/npm-cache npm_config_cafile=/root/.ccr/ca-bundle.crt npm_config_https_proxy=$P npm_config_proxy=$P \
  npm_config_update_notifier=false npm_config_fund=false npm_config_audit=false \
  strace -f -qq -s 256 -e trace=connect,sendto,sendmsg -o "$L/$label.strace" "$@"
status=$?
echo "{\"t\":\"$(date -u +%FT%TZ)\",\"kind\":\"exit\",\"label\":\"$label\",\"status\":$status}" >> $L/netlog.jsonl
exit $status
