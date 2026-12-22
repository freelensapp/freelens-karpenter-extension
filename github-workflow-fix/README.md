# Proposed workflow changes

The token of the Claude workflow cannot push to `.github/workflows/`, so these
files are here instead. Each is the complete workflow: move it over the file of
the same name in `.github/workflows/`, and remove this directory.

- `integration-tests.yaml`: the matrix runs Freelens `v2.2.0` instead of
  `v2.1.0`, which refuses the extension since `engines.freelens` is `^2.2.0`.
  Nothing else changes. Until it is moved, the integration tests of the pull
  request fail.
