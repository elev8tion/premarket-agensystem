# Contributing registry research

Registry changes should answer a specific integration question in the decision matrix. Inclusion records an evaluation candidate; it is not an endorsement.

## Record rules

- Submit one candidate per logical operator or venue record.
- Allocate the next neutral sequential identifier for its registry (`provider-NNNN`, `source-NNNN`, or `exchange-NNNN`). Never import an identifier from another project.
- Add new records as `candidate`. Promotion is a separate maintainer decision after evidence review.
- Use primary operator documentation. Providers require primary-documentation and legal-terms evidence; sources require primary-documentation evidence; exchanges require primary-documentation and market-calendar evidence.
- Keep links public and unauthenticated. Do not include credentials, account data, signed URLs, or secret-like query parameters.
- Record concise operational facts only. Copying prose, code, media, identifiers, ordering, or catalog selections from catalog repositories is prohibited.

Follow the independent procedure and boundaries in [docs/clean-room-boundary.md](docs/clean-room-boundary.md).

## Before opening a pull request

Run:

```sh
pnpm schemas:check
pnpm typecheck
pnpm validate
pnpm test
pnpm verify
pnpm validate:contribution -- --base-ref main
```

Complete every attestation in the pull request template and identify the decision criteria the research informs. Reviewers validate primary evidence and originality manually; automated checks do not replace that review.
