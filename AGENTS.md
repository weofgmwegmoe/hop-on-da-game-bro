# Standing rules

- Use Python 3.12 for the offline semantic benchmark. The Windows ONNX Runtime dependency lacked a compatible Python 3.15 wheel.
- Skip catalog data files and lockfiles when scanning the repository.
- Keep diffs surgical and limited to the requested task.
- Batch related edits together.
- Run one verification pass at the end.
- Keep costs strictly at $0. Never use paid APIs.
- Keep Python virtual environments, models, and LanceDB data out of Git.
