# Contributing to TWR CTRL India
 
Thanks for wanting to help. This project is small, so a good issue or a tidy pull request makes a real difference.
 
By taking part, you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md).
 
## Ways to contribute
 
- **Report a bug.** Something broke, looked wrong, or felt unfair in play.
- **Suggest a feature.** Gameplay ideas, quality of life changes, new aircraft types.
- **Add or fix airport data.** Layouts, stands, taxiways, holding points. This is some of the most valuable work.
- **Improve the code.** Fixes, refactors, performance, accessibility, tests.
- **Improve the docs.** If something confused you, it will confuse the next person too.
 
Not sure where to start? Look for issues labelled `good first issue` or `help wanted`.
 
## Before you start
 
1. Search [existing issues](https://github.com/DivyanshGarg380/LiveATC_CTRL/issues) and pull requests so you do not duplicate work.
2. For anything bigger than a small fix, open an issue first and describe what you want to do. It saves everyone from a rejected pull request.
3. Comment on the issue to say you are working on it.
 
## Development setup
 
You will need [Node.js](https://nodejs.org) (current LTS) and npm.
 
```bash
# fork the repo on GitHub, then:
git clone https://github.com/<your-username>/LiveATC_CTRL.git
cd LiveATC_CTRL
npm install
npm run dev
```
 
Useful commands:
 
| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run build` | Type check and create a production build |
| `npm run lint` | Run ESLint |
 
Please make sure `npm run lint` and `npm run build` pass before you open a pull request.
 
## Making changes
 
1. Create a branch from `main`. Use a short, descriptive name:
   - `fix/runway-occupancy-bug`
   - `feat/chennai-layout`
   - `docs/contributing-typos`
2. Keep each pull request focused on one thing. Several small pull requests are easier to review than one large one.
3. Test your change in the browser, not just in the type checker.
4. Commit with clear messages.
5. Push your branch and open a pull request against `main`.
 
### Commit messages
 
We loosely follow [Conventional Commits](https://www.conventionalcommits.org):
 
```
feat: add holding point markers to VABB
fix: stop aircraft spawning on occupied stands
docs: clarify airport data format
```
 
Write in the imperative mood and explain the why in the body if it is not obvious.
 
## Code style
 
- TypeScript everywhere. Avoid `any`; if you need it, leave a comment explaining why.
- Function components and hooks for React.
- Tailwind utility classes for styling. Avoid one-off inline styles.
- Keep game logic separate from rendering where you can. Logic should be testable without a browser.
- Prefer small, named functions over long ones with comments.
- Let ESLint be the judge on formatting. Do not reformat unrelated files in your pull request.
 
## Contributing airport data
 
Accuracy and licensing both matter here.
 
- Build layouts from sources you are allowed to use. **Do not copy charts verbatim from commercial or restricted publications.** Trace or redraw the geometry for gameplay and keep the result simplified.
- Use ICAO codes for airport identifiers (for example `VABB`).
- Include a note in your pull request on where the data came from.
- Add screenshots of the result in game.
- Remember this is a game, not a navigation tool. Say so, and keep it that way.
 
## Pull request checklist
 
Your pull request will be easier to merge if:
 
- [ ] It does one thing and the description says what and why
- [ ] `npm run lint` and `npm run build` pass
- [ ] You tested the change in the browser
- [ ] UI changes include a screenshot or short recording
- [ ] Airport data changes cite their source
- [ ] You did not commit secrets, large unneeded assets, or generated files
 
A maintainer will review as soon as possible. Expect some back and forth. It is a normal part of the process and not a judgement on you.
 
## Reporting bugs
 
Use the bug report template when you open an issue. The most useful reports include:
 
- What you expected, and what actually happened
- Steps to reproduce
- Browser and operating system
- A screenshot or recording if it is visual
 
## Security
 
Please do not report security issues in public. See [SECURITY.md](SECURITY.md).
 
## Questions
 
Open a GitHub issue and mark it as a question. There is no such thing as a silly one.
 
Thank you for helping keep the tower running.
 