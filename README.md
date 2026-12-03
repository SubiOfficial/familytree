# familytree

React (Vite) version of the Family Tree single-person card and partner card.

## Quick view (no install)

Open `dist/index.html` in your browser (double-click it). It is a prebuilt copy of the app.

> Note: the `index.html` in the project root is for Vite only. It shows a blank page if opened directly; use `npm run dev` for that one.

## Run in development

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

## Deploy to Vercel

1. Import this repository into Vercel and use **`familytree`** as the project name (or `familytree-subi` if that name is unavailable).
2. Keep the Vite build command as `npm run build` and the output directory as `dist`.
3. In the Vercel project, create a **private** Blob store and connect it to the project. Make sure the connection adds `BLOB_STORE_ID` and enables Vercel OIDC, or add `BLOB_READ_WRITE_TOKEN` as a server-side environment variable.
4. Redeploy after connecting the store.

The `/api/nodes` Vercel Function stores data in Blob instead of the deployment filesystem. When the Blob data file is first requested, it is initialized with the app's default root node. Existing records in `data/db.json` are not automatically migrated. The Blob itself is private, but the app currently has no login, so its API can be used by anyone who can reach the deployed site. Add authentication before using it for data that must be restricted.

## Structure

```
src/
  App.jsx                 canvas + state for the two default nodes
  data.js                 default nodes (id 5 "Unknown", id 1 "Grandpa & Grandma")
  styles.css              all card CSS, copied from the source
  components/
    Icons.jsx             shared #cam / #hrt SVG symbols
    Person.jsx            React version of personHTML()
    GenderBadge.jsx
    SingleCard.jsx        single-person node
    PartnerCard.jsx       partner node (root badge, heart, branch toggle)
```

## Interactions

- Click a photo circle to pick an image.
- Double-click a name to edit it; Enter or click away to save.
- + Child increases the child count; Collapse/Expand toggles the branch label.
- + Partner turns a single card into a partner card.
- Set as Root Node moves the root highlight to that card.
- Use the header switch to change between light and dark mode; the choice is saved in this browser.
- × deletes the card.
