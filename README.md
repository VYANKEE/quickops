# QuickOps queue

This is a small app to manage requests. You can add a request and then run the assignment. After that every request shows who got it or why nobody got it.

It is made with Next.js and TypeScript. The data is saved in SQLite.

![Queue page](screenshots/queue.png)

## How to run

You need Node 22.13 or newer.

```bash
npm install
npm run dev
```

Now open http://localhost:3000 and click Run assignment.

To run the tests

```bash
npm test
```

To run the production build

```bash
npm run build
npm start
```

The seed data loads by itself the first time. Everything is saved in `data/quickops.db`. If you want to start again then stop the server and delete the `data` folder.

Node may show a warning that SQLite is experimental. You can ignore it.

## Screenshots

I added two requests of my own called vvk and venky to try it out.

This is venky just after adding it. It says Waiting for a run because the assignment has not run yet.

![New request added](screenshots/new-request.png)

This is what happens when you run the assignment again. Nothing new is assigned and the old ones stay the same.

![Second run](screenshots/second-run.png)

This is my terminal. All 31 tests pass and the server is running.

![Tests and server](screenshots/terminal.png)

## API routes

* `GET /api/agents` gives all agents and how many points they have left
* `GET /api/requests` gives all requests with the assigned agent or the reason
* `POST /api/requests` adds a new request
* `POST /api/assign` runs the assignment

To add a request send this

```json
{ "title": "Fix login page", "priority": 1, "skill": "ui", "effortPoints": 2 }
```

If something is wrong you get a 400 error that tells you what to fix. The server makes the id and the created time.

## Design Notes

**Data model**

There are two tables. One is for agents and one is for requests. Each request saves the agent who got it or the reason nobody got it. The points left for an agent are not saved. They are counted from the assigned requests each time so the number is always right.

**Algorithm**

1. Take the requests that are not assigned yet.
2. Sort them by priority. If that is the same then the older one goes first. If that is also the same then the lower id goes first.
3. Find the agents who have the skill. If nobody has it the reason is `no_matching_skill`.
4. From those keep the agents who have enough points. If nobody does the reason is `no_capacity`.
5. Give it to the agent with the most points left. If two agents are equal the lower id gets it.

Requests that are already assigned are skipped. That is why running it twice changes nothing.

With only the seed data 6 requests get assigned. R105 has no matching skill. R106 and R108 have no capacity.

**Assumptions**

* A request that was not assigned is tried again on every run
* Agent points do not reset
* A2 comes before A10 because ids are compared as numbers

**With more time**

I would add a way to mark a request as done so the agent gets the points back.

## Tests

The tests check skill mismatch and low capacity and ties and running it twice. They also check wrong input and that the data is still there after a restart.

## Status

Nothing from the required list is missing. There is no live deployment because it was optional. The page itself has no automated tests.

Time spent: FILL IN
