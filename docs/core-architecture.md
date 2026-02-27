# Core Architecture

This repository implements a small, framework-agnostic "core" for retry + fallback across multiple providers/accounts/models. The core is designed to be integrated via thin adapters (to be implemented later) so it can run inside different runtimes without coupling to any specific host SDK.

## Components

- Policy
- Routing
- Health
- Session
- Orchestrator
- Vault
- Types

## Responsibilities

- Policy: owns the configuration that defines how many attempts to make, when to cooldown, and when to consider a target dead.
- Routing: selects the next target (provider/account/model) for a given attempt.
- Health: records outcomes and exposes health state for targets so routing can avoid unhealthy choices.
- Session: tracks per-request retry state (attempt index, tried targets, locks) so retries are consistent and safe.
- Orchestrator: coordinates the retry loop by combining policy + routing + health + session state.
- Vault: stores credentials/accounts/models inventory; adapters can query it to build routing inputs.
- Types: shared contracts that keep modules decoupled.

## Data Flow

1. An adapter receives a host request (e.g. a model invocation) and builds the core inputs (available accounts/models, the requested model, and policy overrides).
2. The orchestrator starts/continues a retry session, reading the current retry state from the session store.
3. The router selects a target for the current attempt using the inventory and any health signals.
4. The adapter executes the host call against the chosen target.
5. On success, the adapter reports success and the health registry is updated; the session can be finalized.
6. On failure, the adapter classifies the failure (retryable vs terminal) and reports it; the orchestrator decides whether to retry and which target to try next.

The core itself does not perform network calls; it only makes decisions and manages state.

## Integration With OpenCode (Adapters)

Integration should be implemented as a small adapter layer that:

- Maps host configuration into core types (policy, inventory, and optional per-request overrides).
- Loads credentials/inventory via the vault (or via host-provided secrets) and converts them into `AccountNode` entries.
- Wraps the host model invocation in a retry loop driven by the orchestrator.
- Translates host errors into a small set of categories used for health/session updates (e.g. rate-limit, auth, network, unknown).

Important: keep the adapter boundary conceptual. The core should not depend on any host-specific SDK contracts; adapters can evolve independently to match the host runtime.

## MVP vs Scalable

MVP (implemented / expected first):

- In-memory implementations for health/session stores.
- File-based vault implementation.
- A single router strategy suitable for a small matrix of providers/accounts/models.
- Simple policy validation and normalization.

Scalable (future-facing evolution points):

- Pluggable health/session stores (e.g. persistent storage, distributed locks).
- Multiple routing strategies (weighted, cost-aware, latency-aware, tenant-aware).
- More granular health signals and adaptive cooldown.
- Richer inventory management (dynamic discovery, per-model constraints, quotas).
- Adapter-specific observability (structured logs/metrics) without coupling the core.
