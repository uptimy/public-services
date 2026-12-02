# Security policy

The targets in this repository are called from Uptimy's servers, so a file that gets around the rules matters.

## Reporting a vulnerability

Please **don't open a public issue**. Report it privately through GitHub: on the [Security tab](https://github.com/uptimy/public-services/security), choose **Report a vulnerability**.

You'll hear back within 3 working days. We'll keep you updated while we fix it, credit you if you'd like, and ask you to hold off on public disclosure until it's fixed.

## What's in scope

- a service file that passes validation and makes our servers call an internal address, or a host that isn't the service's
- anything in the workflows that lets a pull request reach a secret or write to the repository

Problems in Uptimy itself (the app, the API, upti.my/status) go to the [feedback repository's Security tab](https://github.com/uptimy/feedback/security).
