# Security Policy

City Metro Maps is part of City Metro, a fictional transportation brand. Its
websites, accounts and related systems are real and operational, so we take
security reports seriously.

## Supported Versions

This repository (`city-metro-maps`) contains the City Metro Maps website, its
editor portal and its API Worker. Only the latest version deployed from the
`main` branch receives security fixes.

| Version | Supported |
| ------- | --------- |
| Latest (`main`) | :white_check_mark: |
| Older commits and branches | :x: |

## Reporting a Vulnerability

Please report vulnerabilities by emailing **securityreports@citymetro.xyz** with
as much detail as you can: what you found, where, steps to reproduce, and the
potential impact. Please do not open a public GitHub issue for security
problems.

What to expect:

- **Acknowledgement:** we aim to reply within 3 business days.
- **Updates:** we aim to send a status update at least every 7 days while the
  report is being investigated.
- **If accepted:** we will work on a fix, tell you when it is deployed, and
  credit you if you would like.
- **If declined:** we will explain why, for example if it is out of scope, not
  reproducible, or not a security issue.

## Scope

In scope:

- The City Metro Maps website and the editor portal (`/editor.html`).
- The City Metro Maps API Worker, including the admin endpoints under
  `/api/maps/admin/*` and the read-only transit proxy under
  `/api/maps/transit/*`.
- Problems such as authentication or authorization bypass, access to the
  editor or admin API without the admin token, injection, cross-site scripting,
  CORS misconfiguration, leaked secrets, and the proxy being used to reach
  anything other than the City Metro Trip Planner API.

Out of scope:

- The City Metro Trip Planner and its Worker, which are covered by their own
  security policy.
- Third-party services we use (Cloudflare, Authentik, Google, GitHub),
  social engineering, spam, and denial-of-service testing.
- Map content itself. Roads, businesses and addresses are fictional, so
  inaccurate or missing map data is not a security issue. Please report it
  through the normal City Metro support channels instead.

## Handling of Secrets

The editor portal is protected by an admin token stored as a Cloudflare Worker
secret. No credentials or tokens are committed to this repository. If you find
a secret, key or token in the repository or in a deployed page, please report
it right away and do not use it.

## Good-Faith Research

We will not pursue action against researchers who act in good faith, follow
this policy, avoid accessing or changing other people's data, do not modify or
delete map data, and give us reasonable time to fix an issue before disclosing
it publicly. This policy is the published security policy referred to in the
City Metro Terms of Service.

Thank you for helping keep City Metro safe.
