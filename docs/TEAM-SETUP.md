# Team setup: from an empty repo to everybody working

Repository: <https://github.com/E-Commerce-Smart/AmazonOpenAI>

## Part 1 — Wadea, once (about 30 minutes, on GitHub and in the consoles)

Do these in order. Nobody else can do them (they need admin rights on the repository or your Google account).

1. **Merge the open pull requests into `dev`** (for example `wadea/firebase-setup`). Until they are merged, `dev` is missing that work.
2. **Make `dev` the default branch:** GitHub → Settings → Branches → Default branch → `dev`.
3. **Invite the 6 teammates with write access** (not admin): Settings → Collaborators. If the repository is private they cannot clone before this.
4. **Protect `dev` and `main`:** Settings → Branches → Add rule, for both branches:
   - require a pull request before merging
   - require review from Code Owners
   - require branches to be up to date before merging
   - block force pushes and branch deletion
   - include administrators
5. **Firebase:** Eyad creates the project (see [`FIREBASE-SETUP.md`](FIREBASE-SETUP.md)), adds you as **Owner** and sends you the config. You paste it into `src/environments/environment.ts` (a frozen file) and the project id into `.firebaserc`.
6. **Database:** run `npm run seed -- <databaseURL>` once to fill the Realtime Database with the sample collections (see `mock-data/README.md`), then check `databaseURL` in `src/environments/environment.ts`.
7. **AI key:** copy `.env.example` to `.env` and paste the NVIDIA test key (the `.env` file is never committed). The dev proxy reads it when you run `npm start`.
8. **Send the team the message in Part 2.**
8. **After the teammates have merged their profile files** (each contains their GitHub username): on a branch run `npm run gen`, commit, open a pull request. This writes their usernames into `.github/CODEOWNERS`, so GitHub can ask the right owner for a review.
9. Your own tasks first: `npm run tasks` (github-setup, project-setup, ai-foundation, shared-ui-kit).

Until step 5 and 6 are done the app cannot show real data: login and the data pages fail. Pages that need no data still work, so the team can already build layouts and forms.

## Part 2 — every teammate, once

```powershell
git clone https://github.com/E-Commerce-Smart/AmazonOpenAI.git
cd AmazonOpenAI
git switch dev
npm install
```

Then open your AI tool (Claude Code, Cursor, Copilot, ...) **in that folder**. The AI reads `RULES.md` and runs `npm run begin` by itself. It will:

1. ask "Which team member are you?"
2. ask four short questions (name, GitHub username, experience level, language) and run the onboarding command for you
3. run `npm run sync` and create your own branch

Commit only the one new file `team/profiles/<your key>.json`, on your own branch, and open a pull request into `dev`.

**Only if you work with AI features:** copy `.env.example` to `.env` and paste the NVIDIA test key Wadea gives you (never commit `.env`). Without it, AI calls show "The AI is not available".

If you work without an AI, run the same commands yourself:

```powershell
npm run begin
npm run whoami -- <your key>
npm run onboard -- <your key>
```

Your key is one of: `wadea`, `alaa`, `eyad`, `taimaa`, `sara-aldoulat`, `sara-alrjoub`, `raghad`.

## Part 3 — the daily flow

| Step | Command |
|---|---|
| Start the day | `npm run begin` then `npm run sync` |
| See your tasks / one ready prompt | `npm run tasks` / `npm run task -- <page number or module slug>` |
| New branch for a task | `npm run branch -- <feature>-<task>` |
| Work, then check everything | `npm run verify` |
| Push and open a pull request **into `dev`** | `git push -u origin <your-branch>` |
| Run the app | `npm start` (http://localhost:4200) |

Never commit or push to `main` or `dev`, never force-push, never use `--no-verify`. The full rules are in [`../RULES.md`](../RULES.md).

## If something goes wrong

| Problem | What to do |
|---|---|
| `git clone` says "repository not found" | You are not invited yet: ask Wadea to add you as a collaborator. |
| You are on `main` after cloning | Run `git switch dev`. Wadea must set `dev` as the default branch. |
| `npm run sync` fails | Run `git status`, send the output to your AI or to Wadea. Never use `--force`. |
| The hook says "ZONE VIOLATION" | You changed a file that is not yours. Revert it and send a request file (`team/requests/`). |
| The app shows no data | Firebase / the database values are still `REPLACE_ME` in `src/environments/environment.ts`: ask Wadea (Firebase values come from Eyad). |
