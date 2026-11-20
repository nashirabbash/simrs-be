# Elysia with Bun runtime

## Development

Start the API:

```bash
bun run dev
```

## Robot Framework tests

Install [uv](https://docs.astral.sh/uv/) and run:

```bash
bun run test:robot
```

The tests expect the API at `http://localhost:3000/`. Start it in another terminal first.
