# Wedding Moments – QR photo & video sharing

Guests scan a QR code and can then:

- upload photos and videos, from their phone or straight from the camera, with no app or account needed
- add a message to each photo or video
- swipe through everything in a full-screen, Reels-style feed (videos autoplay, double-tap to like, tap for sound)

The couple gets:

- an **admin page** (`/admin`) to hide, approve or delete posts, see stats, and **download everything as ZIP files** together with a guestbook of all the messages
- a **QR card designer** (`/admin/qr`) with five designs, your own texts, and table cards or an A4 sign to print
- a **live slideshow** for the reception TV or projector (`/slideshow`), where new uploads appear within about 15 seconds

![The guest page, sharing a photo, and the full-screen viewer](docs/screens.jpg)

![Five QR card designs: classic, flowers, arch, bold and simple frame](docs/cards.jpg)

## Try it on your computer (no accounts needed)

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000 for the guest page and http://localhost:3000/admin (PIN `changeme`) for the admin page.
Without the cloud settings, the app runs in **demo mode** and saves files in the `.data/` folder.

## Put your own copy online

You need a computer with [Node.js](https://nodejs.org) 20 or newer, and about 15 minutes. You don't need to write any code.

```bash
npm install
```

```bash
npm run setup
```

The setup asks for your names, date and colours, then opens a browser window where you sign in to (or create) three accounts:

| Account | What it's for | Cost |
|---|---|---|
| [Convex](https://convex.dev) | names, messages, likes and comments | free plan |
| [Cloudflare R2](https://developers.cloudflare.com/r2/) | photos and videos | first 10 GB free, but a payment card is needed |
| [Vercel](https://vercel.com) | the website itself | free plan for personal use |

It creates everything in your accounts, generates the passwords and puts the website online. **One step is by hand:** copying a storage key from Cloudflare. The setup shows you where.

You can stop at any time and run it again to continue, or run it again later to change your admin PIN.

**To change names, date, greeting or colours, open `/admin` on your website** and choose Edit. Guests see the change straight away. Your answers and keys are saved in `.setup.json` on your computer. Keep that file private.

Stuck? Open this folder in an AI coding assistant such as [Claude Code](https://claude.com/claude-code) and ask it to help you run `npm run setup`. Don't paste your keys into the chat.

### Before the big day
- Open `/admin/qr`, check that the address is correct, and **print the cards**. You can pick a design, colours and QR style, and edit every text. To use Canva or Word instead, download just the QR code there (PNG or SVG).
- Do a test run with your own phone, both iPhone and Android if you can. Upload a photo and a video, then delete them in `/admin`.
- Open `/slideshow` on the laptop connected to the TV, and click once to go full screen.

## Settings

Names, date, greeting, colours and approval can be changed in `/admin`. What you save there replaces the values below.

| Setting | What it does |
|---|---|
| `COUPLE_NAMES`, `WEDDING_DATE`, `WELCOME_MESSAGE` | Text shown on the guest page, the cards and the slideshow |
| `THEME` | Colours: `rose` (default), `sage`, `sky` or `apricot` |
| `COVER_IMAGE_URL` | Optional photo behind the title |
| `ADMIN_PIN` | PIN for `/admin` (**change it**; the default is `changeme`) |
| `SESSION_SECRET` | Long random text used to sign login cookies |
| `EVENT_PIN` | Optional. Guests must enter it before viewing or uploading; it's printed on the cards |
| `REQUIRE_APPROVAL` | `true` keeps each upload hidden until you approve it in `/admin` |
| `MAX_IMAGE_MB`, `MAX_VIDEO_MB` | Upload size limits (defaults: 25 MB and 200 MB) |

## How it works

- **Uploads go straight from the phone to R2** through a short-lived signed link, so large videos never pass through the website. The signed link fixes the file size, so a guest can't sneak in a bigger file.
- **Photos are shrunk on the phone** to a maximum of 2560 px JPEG before uploading. This makes uploads 3–10× faster on venue Wi-Fi, and iPhone HEIC photos become JPEGs that every phone can display. A small thumbnail is made for the grid, and a still frame for videos.
- Uploads go **one at a time and retry automatically** up to 5 times, and each item can be retried by hand.
- **Privacy:** the site tells search engines not to index it, and file names are random IDs. For extra protection, set `EVENT_PIN`. Media links on R2 are public but impossible to guess.

## Downloading everything after the wedding
In `/admin`, click **Prepare download**. Large collections are split into ZIP parts of about 1 GB, and each ZIP includes `guestbook.txt` and `guestbook.csv`, with every message and the comments under each photo.
For a very large collection (50 GB or more), you can also copy the whole bucket with [rclone](https://rclone.org) or the Cloudflare dashboard.

## Setting it up by hand

Use this if you prefer the dashboards, or want Vercel to update from your own GitHub repository.

### 1. Convex (database)
1. Create a free account at https://convex.dev and create a project, e.g. `wedding`.
2. Switch to the project's **Production** deployment and open **Settings**.
3. Under **Environment Variables**, add `DATABASE_SECRET` with a long random text. Put the same value on Vercel later. It stops anyone but your website from reading or changing the data.
4. Generate a **Production Deploy Key** and copy it into `CONVEX_DEPLOY_KEY`. Keep it secret.

There are no tables to create: Vercel sets up the database on every deploy (see `vercel.json`).

### 2. Cloudflare R2 (photo and video storage)
1. In the Cloudflare dashboard, open **R2** and create a bucket, e.g. `wedding-media`.
2. In the bucket's **Settings**:
   - Under **Public access**, enable the **r2.dev subdomain**, or connect your own domain. Copy that URL into `R2_PUBLIC_URL`.
   - Under **CORS policy**, paste this. Uploads still need a signed link from your website, so `*` is fine:

     ```json
     [{ "AllowedOrigins": ["*"], "AllowedMethods": ["PUT", "GET", "HEAD"], "AllowedHeaders": ["Content-Type"], "MaxAgeSeconds": 3600 }]
     ```
3. Go to **R2 → Manage API tokens → Create token** and choose **Object Read & Write** for this bucket. Copy the **Access Key ID**, the **Secret Access Key** and your **Account ID**.

### 3. Vercel (website hosting)
1. Put this folder in a GitHub repository, then **Import** it at https://vercel.com/new.
2. Under **Environment Variables**, add everything from `.env.example`. At minimum set `ADMIN_PIN`, `SESSION_SECRET` and the Convex and R2 settings. Add `CONVEX_DEPLOY_KEY` for the **Production** environment only.
3. Deploy. If you add your own domain, set `SITE_URL` to it and redeploy, so the QR code uses it.

## Languages
The website is in English, Turkish and Norwegian (guest page, admin, slideshow and QR cards). It uses, in this order: the guest's own choice (switcher at the top), Turkish or Norwegian in the phone's language list, the phone's region, the country the guest is connecting from (on Vercel; no GPS or permission prompt), then English. Texts are in `lib/i18n/`.
Choose the language on `/admin/qr` before printing the cards.

## Good to know
- New photos and comments appear within a second or two through Convex. If that connection drops, the 20-second refresh still works.
- The database code is in `convex/`. To work on it, run `npx convex dev` next to `npm run dev`, and set the secret with `npx convex env set DATABASE_SECRET ...`.
- iPhone videos are often HEVC `.mov` files. They play on iPhones, Macs and most modern Android phones, but some older Android or Windows browsers can't play them. Photos are not affected.
- Uploads continue only while the guest keeps the page open. The button says so while it's uploading.
- The feed checks for new posts every 20 seconds. While a guest is swiping, new posts wait behind a "↑ N new" button so the feed doesn't jump under their finger.

## License

[MIT](LICENSE): free to use, change and share.
