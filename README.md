# Token Optimizer

A local TypeScript tool for comparing prompt token counts, applying optional mechanical edits, and estimating costs. The same engine powers a command-line tool and a loopback-only HTTP API. No model or external connector is needed after installing dependencies.

## Setup

Requires Node.js 22 or later and npm.

```sh
npm ci
npm run build
npm test
npm run lint
```

## Command line

```sh
printf 'Please summarize the following text.' | node dist/cli.js analyze
node dist/cli.js analyze --file prompt.txt --encoding cl100k_base --mode json --json
node dist/cli.js analyze --file prompt.txt --config examples/team.json --check
node dist/cli.js analyze --file prompt.txt --budget 1000 --input-price 2.50 --requests 1000 --output-tokens 200 --output-price 10 --json
node dist/cli.js --help
```

Input comes from a file or standard input. `--check` requires a token budget and returns exit code 2 when the result exceeds it; malformed input and configuration return 1. JSON reports include both original and result text: avoid redirecting them to unapproved logs or files. The maximum input size is 1 MiB.

Modes are `count` (default), `json` (whitespace outside strings), `prose` (whitespace cleanup), and `dedup` (remove exact duplicate paragraphs). Deduplication may change meaning and must be selected explicitly. Prose transformations skip fenced content. A candidate that does not reduce the selected token count is discarded. Always review changes before use.

## Local HTTP API

```sh
node dist/cli.js serve --port 8787 --config examples/team.json
curl -s http://127.0.0.1:8787/analyze \
  -H 'Content-Type: application/json' \
  -d '{"source":"hello world","options":{"mode":"count","budget":100}}'
```

`GET /health` returns status. `POST /analyze` accepts a JSON object with `source` and optional `options`; it returns the same report as the CLI. The server binds only to `127.0.0.1`, rejects requests carrying a browser `Origin`, accepts JSON only, has a 1 MiB request limit, and does not log or store request bodies. It has **no authentication**: other processes on the same machine can call it. Do not expose it through a network proxy or use it as a multi-user service without adding authentication, transport security, rate limiting and appropriate access controls. Response reports include original and result text.

## Team configuration

Copy `examples/team.json` to a version-controlled, non-secret configuration file. Fields are `encoding`, `mode`, `budget`, `inputPricePerMillion`, `requests`, `outputTokens`, `outputPricePerMillion`, and `allowedModes`. CLI flags and API request options override defaults except `allowedModes`, which is controlled by the loaded configuration. The budget is a configurable default, not a centrally enforced maximum; this local tool does not authenticate users or prevent them from using another configuration. Never commit real prompts, credentials, or confidential data.

Supported encodings are `o200k_base` and `cl100k_base` using `js-tiktoken` 1.0.21. These counts are for the selected encoding and text only, not a guarantee of the token usage of a particular API request. Message framing, tool schemas, cached input, image/audio input, and other charges are excluded. Prices are user-supplied USD per million tokens; output cost is included only if both output tokens and an output rate are supplied. Floating-point estimates are illustrative, not billing statements.

## Prototype and scope

The initial standalone HTML prototype is preserved locally as `reference/Token_Optimizer.html` and is excluded from Git because it bundles third-party assets. The implementation here is based on its behavior. The first milestone does not provide a hosted service, team accounts, shared dashboards, AI rewriting, or live pricing.

Tokenizer dependency: [js-tiktoken](https://www.npmjs.com/package/js-tiktoken), MIT license. See the dependency's upstream license and notices when redistributing bundled tokenizer assets.
