# Python for Data Analysis Concept Atlas (Ch. 2-10)

Interactive infographic-style study website built from the topics covered in your uploaded *Python for Data Analysis* chapter PDFs (2-10).

## What this site does

- Shows a quick syntax-first summary card for each core concept
- Lets you expand each card inline for a short explanation
- Opens a deeper side guide when you click a concept
- Supports search, chapter filtering, tag filtering, and copy-to-clipboard
- Works as a **static site** (HTML/CSS/JS only) so it can be published on **GitHub Pages**

## Files

- `index.html` - page structure
- `styles.css` - infographic UI styling
- `data.js` - chapter + concept content dataset
- `script.js` - rendering and interactions
- `.nojekyll` - prevents GitHub Pages Jekyll processing (safe default)

## Run locally

```bash
cd "/Users/elijahang/Documents/Python Learning"
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Publish on GitHub Pages (No Build Step)

1. Create a GitHub repository (or use this existing repo).
2. Commit and push these files.
3. On GitHub, open **Settings** -> **Pages**.
4. Under **Build and deployment**, choose:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` (or `master`), folder `/ (root)`
5. Save, then wait for GitHub Pages to deploy.
6. Open the published URL GitHub shows (usually:
   - `https://<username>.github.io/<repo-name>/` for project pages, or
   - `https://<username>.github.io/` for a user site repo)

## Customize / Expand

- Add more concept cards in `data.js`
- Add your own examples or notes to each concept
- Adjust colors/fonts in `styles.css`
- Link concepts together using the `related` field in `data.js`

## Notes

- The content is organized as a study atlas / summary and not a verbatim reproduction of the textbook.
- If you want, this can be extended with quizzes, flashcards, or chapter practice tasks next.
