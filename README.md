<p align="center">
  <a href="https://www.upti.my/?utm_source=github&utm_medium=readme&utm_campaign=public-services">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://www.upti.my/brand/uptimy-logo-white.svg">
      <img src="https://www.upti.my/brand/uptimy-logo.svg" alt="Uptimy" height="48">
    </picture>
  </a>
</p>

<h3 align="center">Uptimy public services</h3>

<p align="center">
  The checks behind <a href="https://www.upti.my/status">Is it down?</a><br>
  What we measure for GitHub, AWS, Stripe, OpenAI and other services, one JSON file each.
</p>

<p align="center">
  <a href="https://github.com/uptimy/public-services/actions/workflows/ci.yml"><img src="https://github.com/uptimy/public-services/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/uptimy/public-services" alt="License"></a>
</p>

---

[Uptimy](https://www.upti.my) checks these services from several regions and shows the results at [upti.my/status](https://www.upti.my/status). The checks are our own, not user reports and not what the vendor says. This repository is the list of them: add a service, add a check we're missing, or fix one that's wrong.

Reading results needs no account: [`/status/github`](https://www.upti.my/status/github), [`/status/github.json`](https://www.upti.my/status/github.json) or [`/status/github.md`](https://www.upti.my/status/github.md).

## Add or change a check

Edit `services/<slug>.json` and open a pull request. [CONTRIBUTING.md](CONTRIBUTING.md) has the format and what makes a good check. Not up for that? [Open an issue](https://github.com/uptimy/public-services/issues/new/choose) and tell us what's missing.

```bash
npm run validate          # the rules CI runs
npm run probe -- github   # try a service's targets once from your machine
```

There's nothing to install: the scripts need only Node 20+.

## What happens after a merge

Nothing, at first. Merged changes go live with the next [release](https://github.com/uptimy/public-services/releases): Uptimy applies the latest one within six hours. A new service also gets its page text and share cards then.

## Help & support

- **Questions:** ask in [Discord](https://www.upti.my/discord), in the **#help** forum.
- **A wrong or missing check:** [open an issue](https://github.com/uptimy/public-services/issues/new/choose).
- **Security issues:** report them privately, see [SECURITY.md](SECURITY.md).
- **Uptimy account or billing:** [support@upti.my](mailto:support@upti.my).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[Apache-2.0](LICENSE). Service names are used only to say what is measured, and belong to their owners. Uptimy is not affiliated with them.
