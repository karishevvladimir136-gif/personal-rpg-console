# OpenWorld execution audit

28 November 2026, America/Los_Angeles (PST). Linux, Node v24.22.3. Fresh adapter checkout `291cfbcb16820ad434a49c44d6729621457ab494` and external engine `19629aa4d5b3e16debe9e113663381b1182d1388`. Engine `npm ci` passed. No runtime source changes.

Use the commands in [README](README.md). The `tsx` CLI's IPC pipe was blocked by the audit host (`EPERM`); invoking the same installed TypeScript loader through `node --import` worked. The guide uses the command actually executed.

| Evidence | Result |
|---|---|
| [Engine/format/starter tests](verification/tests.txt) | 99/99 passed, 14 test files |
| [Firewood self-test](verification/selftest.txt) | PASS: quest completed, byte-identical logs and saves, reload works |
| [Talk self-test](verification/talk.txt) | PASS: dialogue and trade open/close |
| [Model-policy dry run](verification/model.txt) | Exit 0; 1,281 scripted calls; deliberate welfare stop in final episode |
| [Phase C dry run](verification/phasec.txt) | Exit 0; 3 × 250 turns, 1,500 scripted calls |

All displayed API costs are simulated ($0 actually billed). These runs verify the apparatus and its stop paths; they do not reproduce model findings. Live providers, the separate human-play interface branch, other games and browser rendering were not tested. Historical study records were not edited in their source branches.
