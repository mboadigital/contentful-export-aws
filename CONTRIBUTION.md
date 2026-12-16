We appreciate any community contributions to this project, whether in the form of issues or Pull Requests.

This document outlines the we'd like you to follow in terms of commit messages and code style.

It also explains what to do in case you want to setup the project locally and run tests.

# Setup

This project is transpiled with Babel to the `dist` directory. `dist` is committed because the package is installed from git: run `npm run build` before committing a change in `lib`.

Run `npm install` to install all necessary dependencies. When running `npm install` locally, `dist` is not compiled.

# Code style

This project uses [standard](https://github.com/feross/standard). Install a relevant editor plugin if you'd like.

Everywhere where it isn't applicable, follow a style similar to the existing code.

# Running tests

- `npm test` runs the linter, the build and the unit tests, with a coverage report
- `npm run test:unit:watch` runs the unit tests in watch mode
- `npm run test:integration` runs a real export to S3 (see the README for the variables it needs)
