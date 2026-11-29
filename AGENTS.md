# OrbitCID repository workflow

- Commit and push routine OrbitCID changes directly to `main`. Open a pull request only when the owner explicitly requests one.
- Keep automated dependency update pull requests disabled. Apply dependency fixes manually and run `npm run audit:all` before pushing them.
- Production deployments are triggered by GitHub pushes to `main`. Keep Vercel Preview deployments disabled.
