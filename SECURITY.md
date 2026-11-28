# Security Policy

## Supported versions

Only the latest published major version of `nepali-tax-pro-max` receives fixes. Older versions remain on
npm but are not maintained.

## Reporting a vulnerability

**Do not open a public issue.** Use GitHub's private vulnerability reporting on this repository
(*Security* → *Report a vulnerability*), or email the maintainer through the contact address on
the npm package page.

Include:

- the affected version and package;
- a minimal reproduction (input and observed vs expected output);
- the impact you believe it has.

For these packages, correctness defects can be security-relevant: wrong tax or money values can
cause real financial harm, and malformed ID/address validation can defeat a KYC check. Treat a
wrong-result bug as a security report, not a normal bug report.

You should get an acknowledgement within 7 days. Once a fix is released, the advisory will be
published with the affected and fixed version ranges.
