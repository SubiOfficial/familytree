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

The `/api/nodes` Vercel Function stores the tree, including compressed node profile images, in a private Blob at `familytree/db.json`; `/api/family-deities` stores gallery images in a separate private Blob. Blob data is outside the deployment filesystem and remains available after redeployments. Connect the Blob store before deploying; the local `data/db.json` file is not automatically migrated to Blob. The Blobs themselves are private, but the app currently has no login, so its APIs can be used by anyone who can reach the deployed site. Add authentication before using them for data that must be restricted.

## Structure

```
src/
  App.jsx                 canvas + state for the two default nodes
  data.js                 default nodes (id 5 "Unknown", id 1 "Grandpa & Grandma")
  styles.css              all card CSS, copied from the source
  components/
    FamilyDeityPicker.jsx family deity selector in the main header
    FamilyDeityGallery.jsx dedicated family deity image gallery
    DeleteConfirmDialog.jsx
    Icons.jsx             shared #cam / #hrt SVG symbols
    Person.jsx            person profile and image upload
    GenderBadge.jsx
    SingleCard.jsx        single-person node
    PartnerCard.jsx       partner node (root badge, heart, branch toggle)
  genderLabel.js          shared English/Tamil gender labels
  imageProcessing.js     shared WebP image compression
```

## Interactions

- Click an empty photo circle to choose an image, then crop, rotate, and save it. Click an existing photo to change or remove it; the same controls work in the focused family view.
- Double-click a name to edit it; Enter or click away to save.
- Right-click a node and choose **Add Tamil Name** or **Edit Tamil Name** to save exact Tamil spellings for each person on that node. Choose Tamil in the header to view those names in Canvas and Table View; the language selection and Tamil names persist across refreshes.
- Right-click the Generation 5 Karuppa Samy & Rama Lakshami node (ID 25) and choose **View Family** to open the focused page. It displays the supplied Krishnan/Karuppayammal hierarchy, with Gnaniyar & Backiyam stored as a separate top-level `additionalCouples` entry to the root couple's right. The visible family tree is centered in the viewport; both couple cards and their lower nodes meet one shared, edge-measured connector branch. The **Ramalakshmi Family** banner includes the shared **Family Deity** picker, including **பத்திரகாளி அம்மன்** only in this page, and the **← Back to Tree** button; returning from the deity gallery returns to this family view. Names, photos, partners, children, branch state, and card positions save with the focused family data separately from the full tree.
- With Tamil selected, node generation badges and gender labels use Tamil in Canvas and Table View.
- + Child increases the child count; Collapse/Expand toggles the branch label.
- Drag the empty dotted board in Family View to pan the focused family freely in any direction; drag a node by its handle to reposition it without board-edge limits.
- + Partner turns a single card into a partner card.
- Set as Root Node moves the root highlight to that card.
- Use the header switch to change between light and dark mode; the choice is saved in this browser.
- Choose a Family Deity from the main header menu to open its image gallery. Images are compressed and saved by the server; adjust tile size with the zoom percentage slider. Desktop cards follow each photo's aspect ratio and show a ratio label, while the mobile layout remains centered. Each image's options menu can save a location, paste a Google Maps share URL, open that exact link, or delete the image. No Maps API key is required.
- × deletes the card.
