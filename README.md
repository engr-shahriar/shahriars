# Which Shahriar?

A page that asks visitors whose portfolio they want, and opens it in a new tab.

- Page: https://engr-shahriar.github.io/shahriars/
- Editor: https://engr-shahriar.github.io/shahriars/admin/

## Turn it on (once)

1. In this repository on GitHub: Settings → Pages → Source "Deploy from a branch", branch `main`, folder `/ (root)`, Save.
2. For "Sign in with GitHub": GitHub → Settings → Developer settings → OAuth Apps → your app. Set
   "Authorization callback URL" to `https://engr-shahriar.github.io/`. This also keeps the main portfolio's editor working.

## Editing

Sign in to the editor, change anything, watch the preview, then press Publish. The live page updates in about a minute.

- **Page content**: add headings, text boxes, links, pictures and lines; drag rows to reorder them.
- **YouTube video** (in Page content): paste a public or unlisted link, choose its size, shape and position, and switch Autoplay on or off.
  Browsers only allow autoplay without sound, so those videos start muted.
- **People**: photos, names, job titles, portfolio addresses and order.
- **Look**: layout, theme, colours and font.
- **Editor access**: who may sign in to this page's editor. This list is separate from the two portfolios' lists.

All text and settings are in `data/content.json`; pictures are in `assets/uploads/`.
After the first publish from the editor, run `git pull` before changing files on your computer.

Google sign-in uses the shared sign-in helper. Its setup is in section 5 of SETUP-GUIDE.md in the engr-shahriar.github.io repository.

- **People → Photo frame**: a frame for each person's photo.
- **Editor access → Sign-in settings**: client IDs and worker address (saved in `data/signin.json`).
- **Domain & SSL**: steps for a custom domain or another server.
