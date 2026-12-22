# Contributing

Thanks for helping. You know the services you depend on better than we do: which endpoint matters, and which one stays green while everything burns.

## The format

One file per service, `services/<slug>.json`:

```json
{
  "slug": "acme",
  "name": "Acme",
  "websiteUrl": "https://www.acme.com",
  "officialStatusUrl": "https://status.acme.com",
  "officialStatusLabel": "Acme's official status page",
  "domains": ["acme-cdn.net"],
  "probes": [
    {
      "key": "api",
      "label": "API",
      "meaning": "The Acme API is not answering. Integrations and the CLI fail.",
      "check": {
        "kind": "http",
        "target": "https://api.acme.com/health",
        "expectedStatusCode": 200,
        "intervalSeconds": 120
      }
    }
  ]
}
```

| Field | |
| --- | --- |
| `slug` | The file name and the page: `upti.my/status/<slug>`. Never changes. |
| `order` | Position in the catalog; leave it out for a new service. |
| `domains` | Other domains the service owns that its checks use. The website's own domain is always allowed. Under a shared domain (`fly.dev`, `workers.dev`, ...) list the full hostname. |
| `key` | Identifies the check for good; its history hangs on it. Reword the `label` freely instead. |
| `label` | What it checks. Use the vendor's own component names where you can. |
| `meaning` | One or two plain sentences: what's broken for people when this fails. |
| `kind` | `http`, `tcp` (with `port`), `dns` or `ssl`. |
| `target` | An https URL for `http`, a hostname for the others. |
| `expectedStatusCode` | Leave it out to accept any answer below 500. A `401` is a fine expectation: it shows the API is up without a key. |
| `headers` | `Accept` only. |
| `intervalSeconds` | 60 to 3600, 60 by default. Use 120 for most checks and 300 for pages like documentation. |
| `excludeRegions` | Regions a vendor refuses our checks from, by name ("Singapore"). |

## What makes a good check

- **It fails when users are affected.** An API, a region, a registry or a database endpoint says more than a marketing page.
- **It's public and meant to be called.** No login, no key, nothing that changes data.
- **It's light.** Small answers, sensible intervals, within the vendor's rate limits.
- **It answers the same way every time.** Not a page behind a bot challenge, which would read as an outage.
- **A region that doesn't exist must not answer.** If `zz9.example.com` resolves too, a check per region proves nothing.

One failing check is enough for a page to say the service is down, so leave out anything flaky.

## Pull requests

1. `npm run validate` and `npm test` pass. CI runs both, and doesn't call any target.
2. `npm run probe -- <slug>` answers as expected from your machine. Paste the output.
3. Say what the check catches that we miss today, and link the vendor's documentation for the endpoint if there is any.

A maintainer reviews every change: these targets are called from our servers, and the result is public. We may say no to a check that's reasonable but too heavy, or that a vendor has asked us not to run.

## Releases (maintainers)

```bash
git checkout master && git pull
git tag v2 && git push origin v2
```

The tag publishes a release with `services.json`, every service in one file. Uptimy's sync downloads it from the latest release, every six hours or when run from the admin, validates it again and applies it. It changes nothing when a file is invalid or more than 5 services would disappear. To undo a release, revert the change and release again.

Don't reuse or move a tag.

By contributing you agree your work is licensed under the [Apache 2.0 license](LICENSE).

Vendors: if a check is wrong, too frequent or unwelcome, [open an issue](https://github.com/uptimy/public-services/issues/new/choose) or write to support@upti.my and we'll change or remove it.
