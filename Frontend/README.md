# MicroBlog frontend

React app built with [Vite](https://vite.dev). Setup and deployment are described in the [main README](../README.md).

| Command | What it does |
|---|---|
| `npm start` | Development server on http://localhost:3000 |
| `npm test` | Runs the tests once (`npm run test:watch` reruns them on changes) |
| `npm run lint` | Checks the code with ESLint |
| `npm run build` | Production build in `build/` |
| `npm run preview` | Serves the production build locally on port 3000 |

Files that contain JSX end in `.jsx`.

`VITE_API_URL` sets the address of the API at build time. By default it is port 4999 on the address the page was opened on.
