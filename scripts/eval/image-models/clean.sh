#!/bin/bash
# IMAGE_MODELS_PROBE_1: run any command that does not pay with every APP_* and *_KEY variable removed (Node 24 on the path).
unset_args=()
for name in $(env | cut -d= -f1 | grep -E '^APP_|_KEY$'); do unset_args+=("-u" "$name"); done
exec env "${unset_args[@]}" PATH="/opt/node24/bin:$PATH" "$@"
