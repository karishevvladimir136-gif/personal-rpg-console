#!/bin/bash
# MASK_COMPOSITE_1 Part 3: the one process that pays. A clean environment (env -i): the system basics, the proxy and its CA,
# and two keys passed by name — FAL_KEY from APP_FAL_KEY, OPENAI_API_KEY from APP_OPENAI_API_KEY. No value is printed or
# written. Every other command of the stage runs through clean.sh (every APP_* and *_KEY removed).
cd "$(dirname "$0")/../../.." || exit 1
exec env -i \
  PATH="/opt/node24/bin:/usr/local/bin:/usr/bin:/bin" HOME="$HOME" LANG=C.UTF-8 \
  HTTPS_PROXY="$HTTPS_PROXY" https_proxy="$https_proxy" NO_PROXY="$NO_PROXY" no_proxy="$no_proxy" \
  NODE_OPTIONS="$NODE_OPTIONS" NODE_EXTRA_CA_CERTS="$NODE_EXTRA_CA_CERTS" SSL_CERT_FILE="$SSL_CERT_FILE" \
  FAL_KEY="$APP_FAL_KEY" OPENAI_API_KEY="$APP_OPENAI_API_KEY" \
  node scripts/eval/mask-composite/proof.mjs "$@"
