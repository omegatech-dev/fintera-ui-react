## Purpose

Defines how client-side reads share, display, refresh, and discard server data without exposing stale data across accounts or after a successful write.

## ADDED Requirements

### Requirement: Identical in-flight reads are shared
Concurrent reads with the same normalized endpoint and parameters SHALL share one in-flight request. Reads with different parameters SHALL use separate cache entries.

#### Scenario: Two components request the same resource
- **WHEN** two mounted components request the same read while it is in flight
- **THEN** one network request is made and both receive its validated result

#### Scenario: Filter changes
- **WHEN** a read's filter parameters change
- **THEN** the new parameters form a distinct read and do not reuse another filter's entry

### Requirement: Cached data follows explicit revalidation behavior
Reads SHALL use documented per-query revalidation settings. Cached data may be shown while a refresh is in flight where that behavior is configured; initial loading, empty, and error states SHALL remain distinguishable. Revalidation SHALL NOT be triggered on every render or by a single global cache lifetime.

#### Scenario: First load
- **WHEN** a read has no cached data
- **THEN** the screen shows its loading state until data arrives or an error occurs

#### Scenario: Background revalidation
- **WHEN** a read with background refresh enabled has cached data and becomes eligible for revalidation
- **THEN** the cached data remains visible while the refresh runs and is replaced if validation succeeds

#### Scenario: Failed refresh
- **WHEN** a refresh fails while earlier validated data is available
- **THEN** the earlier data is retained and the refresh error is exposed without clearing the screen

### Requirement: Successful writes invalidate affected reads
After a successful mutation, cached reads for the affected resource SHALL be invalidated, and an active or subsequent read SHALL fetch current data. Service-worker API cache entries SHALL continue to be purged so offline fallback cannot serve pre-mutation data.

#### Scenario: Mutation followed by a read
- **WHEN** a mutation succeeds and a read of that resource is mounted or remounted
- **THEN** the read requests the resource again and displays the refreshed result

#### Scenario: Unrelated cached resource
- **WHEN** a write affects one resource
- **THEN** identically keyed reads for unrelated resources are not discarded merely because the write succeeded

### Requirement: Session changes discard client data
Login, logout, and impersonation changes SHALL clear in-memory server data so one session cannot observe another session's cached reads. No client-read cache SHALL be persisted across page loads.

#### Scenario: Logout or impersonation
- **WHEN** the active session changes
- **THEN** cached client reads are cleared and subsequent screens fetch using the new session

### Requirement: Retry and offline behavior preserve correctness
Validation failures and client errors SHALL NOT be retried as transient failures. Transient network or server failures MAY be retried with a bounded policy. When offline, previously validated data may remain visible with a refresh error, but mutations SHALL still fail and SHALL NOT be queued.

#### Scenario: Invalid response is not retried
- **WHEN** a read receives a response that fails schema validation
- **THEN** it is reported as a validation error and not repeatedly requested by retry logic

#### Scenario: Offline refresh
- **WHEN** a refresh fails because the network is unavailable and validated data was already shown
- **THEN** the existing data remains visible, the refresh error is available, and a mutation attempt still fails

### Requirement: Downloads and one-off operations are not cached reads
File downloads, report generation, and direct mutation calls SHALL remain imperative request operations outside the client read cache.

#### Scenario: Download request
- **WHEN** a user requests a file download
- **THEN** it is fetched directly and no client-read cache entry is created
