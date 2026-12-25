# Wedding QR photos

A website where wedding guests scan a QR code and share their photos, videos and wishes. No app, no account. You host your own copy, so everything stays in your own accounts.

**[Try the live demo](https://ugur93.github.io/wedding-qr-photos/)** (made-up photos; nothing you add leaves your browser)

![The guest page, sharing a photo, and the full-screen viewer](docs/screens.jpg)

![Five QR card designs: classic, flowers, arch, bold and simple frame](docs/cards.jpg)

![The live slideshow, with hearts floating up when guests like a photo](docs/slideshow.jpg)

## What it does

**Your guests can**
- share photos and videos from their phone or straight from the camera, with a message
- leave a **voice message** that only you can hear
- swipe through everything full screen, like Reels, with likes and comments
- use it in English, Turkish or Norwegian, chosen automatically

**You get**
- an **admin page** to change names, date and colours, approve or hide posts, and pick **highlights**
- a **QR card designer** with five designs, for table cards or an A4 sign
- a **live slideshow** for the TV or projector, where new photos appear by themselves and hearts float up when guests like something
- a **thank-you page** to switch on after the wedding
- a **download** of every photo, video, voice message and wish

## Contents

1. [What you need](#1-what-you-need)
2. [Put your website online](#2-put-your-website-online)
3. [Make it yours](#3-make-it-yours)
   - [Use your own domain or a subdomain](#use-your-own-domain-optional)
4. [Print the QR cards](#4-print-the-qr-cards)
5. [Test it before the wedding](#5-test-it-before-the-wedding)
6. [On the day](#6-on-the-day)
7. [After the wedding](#7-after-the-wedding)
8. [Problems and answers](#problems-and-answers)
9. [For developers](#for-developers): try it locally, settings, setting it up by hand, languages, how it works

## 1. What you need

- A computer (Windows, Mac or Linux) with [Node.js](https://nodejs.org) 20 or newer. Choose the version marked LTS and install it like any other program.
- About 15 minutes. You don't write any code.
- Three accounts. The setup helps you create them:

| Account | What it's for | Cost |
|---|---|---|
| [Convex](https://convex.dev) | names, messages, likes and comments | free plan |
| [Cloudflare R2](https://developers.cloudflare.com/r2/) | photos, videos and voice messages | first 10 GB free, but a payment card is needed |
| [Vercel](https://vercel.com) | the website itself | free plan for personal use |

10 GB is roughly 5,000 photos, or fewer if guests share many videos. Check each company's current prices and limits before a very large wedding.

## 2. Put your website online

**Get the files.** On the [project page](https://github.com/ugur93/wedding-qr-photos), press **Code → Download ZIP** and unzip it. Or, if you use Git:

```bash
git clone https://github.com/ugur93/wedding-qr-photos.git
```

**Open a terminal in that folder.**
- Windows: open the folder, click the address bar, type `cmd` and press Enter.
- Mac: open the Terminal app, type `cd ` (with a space), drag the folder into the window and press Enter.

**Run these two commands**, one at a time:

```bash
npm install
```

```bash
npm run setup
```

The setup then guides you:

1. **Your wedding:** names, date, colours, whether you want to approve photos first, and a PIN for your admin page. **Write the PIN down.** It also asks for a short name, which becomes your web address, such as `anna-and-james.vercel.app`.
2. **Database:** a browser window opens where you sign in to Convex or create an account.
3. **Photo storage:** you sign in to Cloudflare. The first time, you switch on R2 there and add a card. Then you create one key and copy its two parts into the terminal; the setup shows you where to click.
4. **Website:** you sign in to Vercel, and a minute or two later your website is online.

You can stop at any time. Run `npm run setup` again and it carries on where you left off.

> **Keep `.setup.json` private.** The setup saves your answers and keys in this file, on your computer only. Don't share it or upload it anywhere.

## 3. Make it yours

Open your web address with `/admin` at the end, such as `anna-and-james.vercel.app/admin`, and type your PIN.

Under **Wedding details**, press **Edit** to change names, date, greeting, colours and approval. Press **Save**, and guests see it straight away.

### Use your own domain (optional)

Your free `.vercel.app` address works fine, so you can skip this. If you want your own address, set it up **before you print the QR cards**, because the code contains the address.

**Do you already have a website on your domain, such as a wedding invitation?** You don't need to buy a second one. Put the photo website on a *subdomain*. It's free, and your other website stays as it is, even if it's hosted by another company:

| Address | What guests see |
|---|---|
| `example.com` | your invitation, unchanged |
| `photos.example.com` | this photo website |

Replace `example.com` with your own domain in the steps below. You can use another word than `photos`.

**1. Add the address on Vercel**

1. Sign in to [Vercel](https://vercel.com) and open your photo project.
2. Go to **Settings → Domains** and add `photos.example.com`. Add only this, not `example.com` itself.
3. Vercel shows a DNS record of the type **CNAME**. Keep the page open.

**2. Add the record where your domain is managed**

1. Sign in where you bought the domain and open its **DNS** settings. If another company runs your DNS, such as Cloudflare, do this there instead.
2. Add a new record:

   | Field | What to enter |
   |---|---|
   | Type | `CNAME` |
   | Name (or Host) | `photos` |
   | Value (or Target) | exactly what Vercel shows you |
   | TTL | leave it as it is |

3. Save. **Don't change or delete the other records**, because your invitation and email may use them.

**3. Wait until Vercel accepts it**

This often takes a few minutes, but can take longer. Vercel then marks the address as valid and sets up the secure `https://` connection by itself. Open `https://photos.example.com` to check that your photo website appears.

**4. Make the QR code use the new address**

1. On Vercel, go to the photo project's **Settings → Environment Variables**.
2. Add one with the name `SITE_URL` and the value `https://photos.example.com`, for **Production**.
3. Put the website online again, so the change takes effect: run `npm run setup` in your project folder, or press **Redeploy** on the latest production deployment on Vercel.
4. Open `https://photos.example.com/admin/qr` and check that the new address is shown at the top. Now you can print.

The old `.vercel.app` address keeps working. You can also put a button on your invitation that links to `https://photos.example.com`.

**Does Vercel still say "Invalid Configuration"?**
- The name should usually be only `photos`, not the full address. Some companies want the full `photos.example.com`; follow the hint next to the field.
- Look for another record named `photos` (type A, AAAA or CNAME). Two records for the same name conflict, so remove the old one if nothing else uses it.
- On Cloudflare, set the record to **DNS only** (grey cloud).
- Still waiting? DNS changes can take up to a day or two to reach everyone.

Vercel's own guide: [Add a custom domain](https://vercel.com/docs/domains/working-with-domains/add-a-domain).

## 4. Print the QR cards

1. In `/admin`, press **QR cards**.
2. Check that the address shown at the top is your real one. The code opens exactly that address.
3. Choose the language, a design, colours and the QR style. Change any text, or empty a field to leave it out.
4. Choose four table cards per page or one large A4 sign, then press **Print or save as PDF**.

Prefer Canva or Word? Download just the QR code on the same page (PNG, or SVG for print shops). Keep the white border and print it at least 3 × 3 cm.

**Print one page first and scan it with two different phones** before you print the rest.

## 5. Test it before the wedding

Do this with an iPhone and an Android phone if you can:

- [ ] Scan the printed code with the normal camera
- [ ] Share a photo and a video with a message
- [ ] Record a voice message, and listen to it in `/admin`
- [ ] Like and comment on something
- [ ] Open `/slideshow` on the computer you'll use at the venue
- [ ] Check that phones have mobile signal or Wi-Fi in the room
- [ ] Delete your test posts in `/admin`

## 6. On the day

**Cards:** put one on every table and a sign near the entrance. A short announcement helps more than anything: "Scan the card on your table and share your photos!"

**Slideshow:** connect a computer to the TV or projector, open your address with `/slideshow` and click once for full screen. New photos come up next by themselves. Videos play without sound, and voice messages are never shown.

**Something you don't want shown?** Open `/admin` on your phone and press **Hide** or **Delete**. If you'd rather check everything first, switch on approval under **Wedding details**.

**What guests do:** scan the code, press **Share photos & videos**, choose their pictures and press **Share**. They need to keep the page open until it says the photos have been shared.

## 7. After the wedding

1. **Pick highlights:** in `/admin`, tap the star on your favourites. They appear at the top of the guest page.
2. **Say thank you:** under **Wedding details → Edit**, tick **The wedding is over** and write a message. Your highlights now come first. Guests can still add photos they forgot.
3. **Download everything:** press **Prepare download**. Large collections come in ZIP files of about 1 GB. They include your voice messages and a guestbook with every message and comment. You can put the files on Google Drive or a USB stick.
4. **Take it down when you're done:** check your download first, because this can't be undone. Then delete the project on Vercel, the bucket on Cloudflare and the project on Convex.

## Problems and answers

**I forgot the admin PIN, or want to change it.** Run `npm run setup` again in the same folder and answer yes to "Change your admin PIN?".

**The setup stopped with an error.** Read the last message, then run `npm run setup` again; nothing is lost. Still stuck? Open the folder in an AI coding assistant such as [Claude Code](https://claude.com/claude-code) and ask for help, or [open an issue](https://github.com/ugur93/wedding-qr-photos/issues). Never paste your keys or `.setup.json`.

**`npm` is not recognised or not found.** Install [Node.js](https://nodejs.org), then close and reopen the terminal.

**The QR code opens the wrong page.** It was made before the address was final. Open `/admin/qr` on your real website and print it again.

**Can I use the domain of my wedding invitation?** Yes, with a subdomain such as `photos.example.com`. See [Use your own domain](#use-your-own-domain-optional).

**A guest can't record a voice message.** The phone has to allow the microphone. If the page was opened inside another app, such as Instagram, open it in Safari or Chrome.

**A guest's upload fails.** Usually it's the signal. Uploads retry by themselves, and the guest can press **Try again**. Photos can be up to 25 MB and videos up to 200 MB.

**A video or voice message won't play on one device.** iPhones and Android phones record in different formats, and some older devices can't play all of them. The file is still in your download.

**Who can see the photos?** Anyone with your link. The site asks search engines not to list it. For more privacy, set an event PIN (`EVENT_PIN`) that guests type in. Voice messages are shown only in your admin page.

**How do I get a newer version?** Download the new files into a new folder, copy your `.setup.json` into it, and run `npm install` and `npm run setup`. With Git: `git pull`, then the same two commands. Your photos and details stay as they are.

## For developers

### Try it on your computer

No accounts needed:

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000 for the guest page and http://localhost:3000/admin (PIN `changeme`) for the admin page. Without the cloud settings, everything is saved in the `.data/` folder.

### Settings

These environment variables are the starting values (see `.env.example`). What is saved in `/admin` replaces the names, date, greeting, colours and approval.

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

After changing a variable on Vercel, redeploy.

### Setting it up by hand

Use this if you prefer the dashboards, or want Vercel to update from your own GitHub repository.

#### 1. Convex (database)
1. Create a free account at https://convex.dev and create a project, e.g. `wedding`.
2. Switch to the project's **Production** deployment and open **Settings**.
3. Under **Environment Variables**, add `DATABASE_SECRET` with a long random text. Put the same value on Vercel later. It stops anyone but your website from reading or changing the data.
4. Generate a **Production Deploy Key** and copy it into `CONVEX_DEPLOY_KEY`. Keep it secret.

There are no tables to create: Vercel sets up the database on every deploy (see `vercel.json`).

#### 2. Cloudflare R2 (photo and video storage)
1. In the Cloudflare dashboard, open **R2** and create a bucket, e.g. `wedding-media`.
2. In the bucket's **Settings**:
   - Under **Public access**, enable the **r2.dev subdomain**, or connect your own domain. Copy that URL into `R2_PUBLIC_URL`.
   - Under **CORS policy**, paste this. Uploads still need a signed link from your website, so `*` is fine:

     ```json
     [{ "AllowedOrigins": ["*"], "AllowedMethods": ["PUT", "GET", "HEAD"], "AllowedHeaders": ["Content-Type"], "MaxAgeSeconds": 3600 }]
     ```
3. Go to **R2 → Manage API tokens → Create token** and choose **Object Read & Write** for this bucket. Copy the **Access Key ID**, the **Secret Access Key** and your **Account ID**.

#### 3. Vercel (website hosting)
1. Put this folder in a GitHub repository, then **Import** it at https://vercel.com/new.
2. Under **Environment Variables**, add everything from `.env.example`. At minimum set `ADMIN_PIN`, `SESSION_SECRET` and the Convex and R2 settings. Add `CONVEX_DEPLOY_KEY` for the **Production** environment only.
3. Deploy. To use your own domain, see [Use your own domain](#use-your-own-domain-optional).

### Languages

Texts are in `lib/i18n/`. The website uses, in this order: the guest's own choice, Turkish or Norwegian in the phone's language list, the phone's region, the country the guest connects from (on Vercel; no GPS or permission prompt), then English.

To add a language, copy `en.ts`, translate it, and add it to `index.ts` and `detect.ts`. TypeScript points out anything that's missing.

### How it works

- **Uploads go straight from the phone to R2** through a short-lived signed link, so large videos never pass through the website. The signed link fixes the file size, so a guest can't sneak in a bigger file.
- **Photos are shrunk on the phone** to a maximum of 2560 px JPEG before uploading. This makes uploads 3–10× faster on venue Wi-Fi, and iPhone HEIC photos become JPEGs that every phone can display. A small thumbnail is made for the grid, and a still frame for videos.
- Uploads go **one at a time and retry automatically** up to 5 times, and each item can be retried by hand.
- **Privacy:** the site tells search engines not to index it, and file names are random IDs. For extra protection, set `EVENT_PIN`. Media links on R2 are public but impossible to guess.
- **Live updates:** new posts and hearts arrive through Convex within a second or two. If that connection drops, pages still refresh every 15 to 20 seconds.
- **While a guest is swiping**, new posts wait behind a "↑ N new" button so nothing jumps under their finger.

### Where things are

| Folder | What's in it |
|---|---|
| `app/` | pages and API routes (Next.js) |
| `components/` | the guest page, viewer, admin, slideshow and card designer |
| `convex/` | the database; run `npx convex dev` next to `npm run dev` to work on it |
| `lib/` | storage, settings, languages and helpers |
| `setup/` | the script behind `npm run setup` |
| `demo/` | the live demo: the same pages with a pretend server in the browser |

### The live demo

```bash
npm run demo
```

This builds the demo as plain files in `.demo/out`. In this repository, `.github/workflows/demo.yml` publishes it to GitHub Pages after every change. GitHub Pages can only host the demo; the real website needs a server.

### Contributing

Ideas, translations and fixes are welcome: [open an issue](https://github.com/ugur93/wedding-qr-photos/issues) or a pull request. Run `npm run typecheck` and `npm run build` first, and never commit photos of real guests or any keys.

## License

[MIT](LICENSE): free to use, change and share.
