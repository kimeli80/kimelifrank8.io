# Frank Kimeli Rono portfolio

This is a static portfolio website. To preview it, open `index.html` in a modern browser.

## Publish with GitHub Pages

The `docs/` folder at the repository root is the ready-to-publish copy. Commit and push the repository to GitHub, then open **Settings → Pages** and choose **Deploy from a branch**, your publishing branch (usually `main`), and the **`/docs`** folder. Save; GitHub will provide the published site address in the Pages settings.

Keep the website files together in `docs/`: `index.html`, `styles.css`, `script.js`, and `assets/`.

## Project library storage

The project library stores uploaded files in IndexedDB in the browser that added them. Folder names are saved in that browser's local storage. Files stay on that device and are not sent to GitHub or shown to visitors on other devices. To make uploads public across devices, add server storage and access controls, or place finished work in `docs/assets/` and push the updated site.
