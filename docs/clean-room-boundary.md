# Clean-room registry boundary

## Purpose

These registries hold only the operational facts needed to make the project's Phase 0 integration choices. They are not a general resource catalog, directory, or recommendation list.

## Permitted inspiration

Contributors may use broad software-design patterns such as typed records, registries separated by subject, deterministic validation, explicit evidence requirements, and a human review workflow.

## Prohibited transfer

Do not transfer names chosen by another catalog, catalog membership, descriptions, taxonomy wording, source code, media, identifiers, item ordering, or branding. A record must arise from an operational need in this project and independent research, not from browsing a catalog for candidates.

## Independent research procedure

1. Assign the next neutral, sequential project ID.
2. Locate the operator's primary documentation independently.
3. Record only the operational fields required by the relevant schema.
4. Write rationale in new wording rather than copying source prose.
5. Attach factual evidence URLs and retrieval dates.
6. Submit the record with `candidate` status.

## Runtime boundary

No external catalog may be a dependency, input, fixture, generator source, fallback, or runtime lookup. Validation is local and never retrieves evidence links.

## Credential boundary

Registry records describe documented capabilities. They never contain credentials, account identifiers, authenticated links, or secret-bearing URLs.

## Review limitation

Automation detects structural and selected policy violations, but it cannot establish originality or factual accuracy. A reviewer must verify the evidence and the contributor attestations before approval.
