# Wanderlust

A place to find, book, host and review holiday homes, inspired by Airbnb. Major project by
**Charchit Sahoo** (backend) and **Ayush Panda** (frontend). Payments go through Razorpay, in test mode until you add live keys.

- **Guests** search by place, dates, guests, price, category and rating, book and pay for a stay, cancel it, and review it afterwards.
- **Hosts** add listings with photos, follow their reservations, and refund guests who cancelled.
- **Accounts** use an email and password, "Continue with Google", or both.

## Architecture

```
Browser ──> Vercel: the React site  ──(everything that isn't a React page)──> Render: this backend ──> MongoDB Atlas
            /, /listing/:id, /wishlist                                        EJS pages, forms, /api      Cloudinary (photos)
                                                                                                          Razorpay (payments)
```

This repository is the **backend**: an Express server with its own pages, so it also works without the React site.
The React site shows listings with the read-only API. Logging in, booking, reviews, profiles and hosting
happen on the pages of the backend, so there is one set of rules for them.

| Folder | What is in it |
| --- | --- |
| `server.js`, `app.js` | Starts the server; the order in which requests are handled |
| `config/` | Settings, database, sessions, Cloudinary, Google, Razorpay |
| `routes/`, `controllers/` | Addresses, and what happens at each of them |
| `middleware/` | Login and permission checks, form tokens, limits, security headers, errors |
| `models/` | Users, listings, bookings with their payments, reviews |
| `utils/` | Shared rules: searching, dates, prices, payments, photos |
| `views/`, `public/` | EJS pages; styles, scripts and icons |
| `init/` | Sample data and one-time database scripts |

**Built with** Node.js, Express 5, MongoDB with Mongoose 9, EJS, express-session, Passport (Google), bcryptjs,
Multer and Cloudinary, Razorpay, Helmet, express-rate-limit.

### Loading, empty and error states

- **Nothing to show:** `views/partials/empty-state.ejs` says so and offers a next step, such as "Find a place".
- **Something went wrong:** `views/partials/error-state.ejs` explains it. "Try again" opens the same page again, and is only
  offered for pages, never for a form, so that nobody books or pays twice.
- **Still loading:** `public/js/page-loads.js` opens the pages with data in the background and shows a skeleton from
  `public/js/skeletons.js` until the server answers. A skeleton uses the classes of the real page, so change both together.
  Browsers without the Navigation API, or without JavaScript, open the pages the normal way.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.19 to 24 and a MongoDB database (see below).

```bash
npm install
cp .env.example .env     # then fill in MONGO_URI and SESSION_SECRET
node init/index.js       # loads 29 sample listings into an empty database
npm run dev              # http://localhost:8080
```

The sample listings have no host, so nobody can book them. Register, make your account a host, then give them to it:

```bash
node init/set-host.js you@example.com
node init/assign-owner.js you@example.com
```

Nobody can become a host on the website. You choose the hosts with `init/set-host.js`: without an email it lists them, and
`node init/set-host.js friend@example.com --remove` makes someone a guest again.

## Settings

All of them are environment variables. On your computer they are in `.env`, which must never be committed.

| Name | Needed | What it is |
| --- | --- | --- |
| `MONGO_URI` | Yes | The database address, with the database name: `...mongodb.net/wanderlust` |
| `SESSION_SECRET` | Yes | At least 32 random characters. Changing it logs everybody out |
| `NODE_ENV` | When deployed | `production` turns on secure cookies, which need HTTPS |
| `PORT` | No | 8080 if empty. Render sets it |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | For photo uploads | Without all three, photos can only be added by web address |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | For Google | Without all three, the Google button isn't shown |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | For payments | Without all three, guests send requests that the host answers, and nobody pays |
| `FRONTEND_URL` | For other websites | Who may call `/api` from a browser, separated by commas |

### MongoDB Atlas

1. Create a free **M0** cluster at [cloud.mongodb.com](https://cloud.mongodb.com).
2. **Database Access**: add a user with a long random password and the role *Read and write to any database*.
3. **Network Access**: add your own IP address. Render's free plan has no fixed address, so for Render you need `0.0.0.0/0`
   (anywhere). The password is then the only protection, so make it long and never share it.
4. **Connect > Drivers**: copy the address into `MONGO_URI`, put in the password, and add `/wanderlust` before the `?`.
   Characters such as `@` or `/` in the password must be [percent-encoded](https://www.mongodb.com/docs/atlas/troubleshoot-connection/).

The indexes are created when the server starts. They also prevent double bookings, double reviews and double accounts.

A database from an early version of this project needs these scripts once. They can safely be run again:
`node init/migrate-phase-2.js`, then `node init/assign-owner.js <email>`.

### Cloudinary

Create a free account at [cloudinary.com](https://cloudinary.com) and copy the three values from **Settings > API Keys**.
Photos go straight from memory to Cloudinary and are never written to the server's disk, which Render empties at every restart.

### Google sign-in

In the [Google Cloud Console](https://console.cloud.google.com):

1. Create a project, open **Google Auth Platform**, and fill in the app name and a support email. Choose **External**.
2. **Data Access**: only `openid`, `email` and `profile` are needed.
3. **Clients > Create client > Web application**, with the addresses that you use:

   | | Authorized JavaScript origins | Authorized redirect URIs |
   | --- | --- | --- |
   | Your computer | `http://localhost:8080` | `http://localhost:8080/auth/google/callback` |
   | Render | `https://YOUR-BACKEND.onrender.com` | `https://YOUR-BACKEND.onrender.com/auth/google/callback` |
   | Vercel | `https://air-bnb-ochre.vercel.app` | `https://air-bnb-ochre.vercel.app/auth/google/callback` |

4. Copy the client ID and secret into the settings. `GOOGLE_CALLBACK_URL` must be one of the redirect URIs, letter for letter,
   and on the address that **visitors** use: the Vercel one once both sites are connected.
5. **Audience > Publish app**. Until then, only the test users you add there can sign in.

If someone already has an account with the same email, they enter their password once to connect Google to it. This site doesn't
check email addresses at registration, so without the password a stranger could prepare an account with somebody else's address.

### Razorpay

Everything below works in **test mode**, which needs no business documents and never moves real money.

1. Create an account at [dashboard.razorpay.com](https://dashboard.razorpay.com) and switch the Dashboard to **Test Mode**.
2. **Account & Settings > Websites & API keys > Generate Key**. Copy the Key ID (`rzp_test_...`) and the Key Secret into the settings.
   The secret is only shown once.
3. Make up a webhook secret, for example with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`,
   and save it as `RAZORPAY_WEBHOOK_SECRET`.
4. **Account & Settings > Webhooks > Add New Webhook**, once the backend is on Render:
   - URL: `https://YOUR-BACKEND.onrender.com/webhooks/razorpay` (the Render address, not the Vercel one)
   - Secret: the one from step 3
   - Events: `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, `refund.failed`
   - In test mode, Razorpay asks for a code. It is always [754081](https://razorpay.com/docs/webhooks/setup-edit-payments/).

If the free Render server was asleep, the first try can fail. Razorpay then sends the message again for up to 24 hours.

Razorpay can't send webhooks to `localhost`. Paying still works there, because the server also asks Razorpay itself.
A refund then stays "On its way", because only the webhook says when it is done.

**Try it** with these [test details](https://razorpay.com/docs/payments/payments/test-card-details/). Never enter a real card in test mode.

| | Works | Fails |
| --- | --- | --- |
| UPI | `success@razorpay` | `failure@razorpay` |
| Card | `4100 2800 0000 1007`, any future date, any CVV, and a code of 4 to 10 digits | The same, with a code of fewer than 4 digits |

**What happens when someone books**

1. The server checks the dates, works out the price and saves the booking as `pending`. It holds the dates for 15 minutes.
   MongoDB allows one booking for each night of a place, so two guests can never hold or pay for the same dates.
2. The server creates one Razorpay order for the booking. Trying again uses the same order, which can only be paid once.
3. The guest pays in Razorpay's window. The browser then sends the payment ID, order ID and signature to the server.
4. The server checks the signature and asks Razorpay for the order, amount, currency and status. Only then the payment
   becomes `paid` and the booking `confirmed`. The webhook does the same if the guest closed the browser too early.
5. Unpaid bookings become `expired`, and their dates are free again. This happens 3 minutes after the time is over, so that a
   payment in the last second still counts. Nothing runs in the background: old bookings are released when someone searches or books.
6. If money arrives when the dates are gone, or after the guest cancelled, the booking stays unconfirmed and the full amount is sent back.

**Refunds.** Cancelling a paid stay never refunds it by itself, because there is no refund policy yet. The host of the place decides, and
sends back all or part of the money on the page of the booking. It counts as refunded once Razorpay confirms it.

**Real payments** need a verified Razorpay account, and then live keys and a second webhook in Live Mode. Razorpay pays out to the owner
of that account, not to the hosts, so a real marketplace also needs a way to pay them.

## Deploy the backend on Render

1. Push this code to GitHub. In [Render](https://dashboard.render.com): **New > Blueprint**, and choose this repository and branch.
   It reads [`render.yaml`](render.yaml).
2. Fill in the values it asks for. Leave the Cloudinary, Google and Razorpay ones empty if you don't have them yet: you can add them
   later under **Environment**. `SESSION_SECRET` is made for you.
3. When the deploy is finished, open `https://YOUR-BACKEND.onrender.com/health`. It should say `{"status":"ok","database":"connected"}`.
4. If the database is empty, load the sample listings from your own computer, with the Atlas address in `.env`: `node init/index.js`

Without the Blueprint: **New > Web Service**, build command `npm ci --omit=dev`, start command `node server.js`, health check path `/health`,
and the settings from the table above.

The free plan sleeps after 15 quiet minutes, and then the first visit takes about a minute. People stay logged in, because sessions are in MongoDB.

## Connect the React site

The React site passes every address that isn't one of its own pages to the backend, with `vercel.json`:

```json
{
  "rewrites": [
    { "source": "/listing/:id", "destination": "/index.html" },
    { "source": "/wishlist", "destination": "/index.html" },
    { "source": "/:path*", "destination": "https://YOUR-BACKEND.onrender.com/:path*" }
  ]
}
```

To the browser it is all one website. The login cookie therefore works everywhere, and it can stay `SameSite=Lax`, which protects
against forms on other websites. Browsers often block cookies between two different websites, so this is safer than calling Render directly.

1. Put the real Render address in `vercel.json`, and deploy the React site.
2. Set `GOOGLE_CALLBACK_URL` to `https://<the Vercel address>/auth/google/callback`, and add that address in the Google Cloud Console.
3. `FRONTEND_URL` is only for websites that call `https://YOUR-BACKEND.onrender.com/api` directly. They can read public data.

## API

Read-only JSON. Errors look like `{ "error": "..." }` with a matching status (400, 404, 429, 500, 503).

| Address | Answer |
| --- | --- |
| `GET /api/listings` | One page of listings, with `total`, `page`, `totalPages`, `notices`, `categories`, `priceRange` |
| `GET /api/listings/saved?ids=a,b` | These listings, in this order (at most 100) |
| `GET /api/listings/:id` | One listing with its host, `ratings` and `bookedDates` |
| `GET /api/listings/:id/reviews?page=1` | Six reviews, newest first |
| `GET /api/session` | Who is logged in (`user` or `null`), and the token for forms |
| `GET /health` | 200 if the database is connected, otherwise 503 |

`/api/listings` takes the same filters as the search page: `title`, `location`, `country`, `category`, `minPrice`, `maxPrice`, `guests`,
`minRating`, `checkIn` and `checkOut` (as `2027-01-05`), `sort` (`price-asc`, `price-desc`, `rating`) and `page`.

### Pages and forms

Every form needs the hidden `_csrf` field. Browsers can only send GET and POST, so PUT and DELETE are `POST ...?_method=PUT`.

| Address | Who | What |
| --- | --- | --- |
| `GET /`, `/listings`, `/listings/:id`, `/help`, `/privacy`, `/terms` | Everyone | Pages and search |
| `GET, POST /register`, `/login`; `GET /auth/google` | Logged out | Accounts |
| `POST /logout`; `GET, PUT /profile`; `GET /profile/edit` | Logged in | Own profile |
| `GET /host/register` | Everyone | Explains that hosts are chosen |
| `GET /host/dashboard`, `/host/listings`, `/host/bookings` | Hosts | Own listings and requests |
| `POST /host/bookings/:id/confirm`, `/reject` | The listing's host | Answer a request without payment |
| `POST /host/bookings/:id/refund` | The listing's host | Refund a cancelled booking |
| `GET /listings/new`; `POST /listings` | Hosts | Add a listing |
| `GET /listings/:id/edit`; `PUT, DELETE /listings/:id` | The owner | Change a listing |
| `POST /listings/:id/images`; `PUT, DELETE /listings/:id/images/:imageId` | The owner | Photos |
| `GET, POST /listings/:id/book` | Logged in | Book a stay |
| `GET /bookings`, `/bookings/:id`; `POST /bookings/:id/cancel` | The guest | Own bookings |
| `GET /bookings/:id/pay`, `/pay/success`, `/pay/failed`; `GET /bookings/payments` | The guest | Payment pages and history |
| `POST /bookings/:id/pay/order`, `/pay/verify` | The guest | JSON for the payment page |
| `POST /bookings/:id/pay/check` | The guest | Ask Razorpay for a missing payment |
| `POST /webhooks/razorpay` | Razorpay, by its signature | Messages about payments and refunds |
| `POST /listings/:id/reviews` | A guest after the stay | Write a review |
| `GET /listings/:id/reviews/:reviewId/edit`; `PUT, DELETE /listings/:id/reviews/:reviewId` | The author | Change a review |

## Security

- Passwords are stored as bcrypt hashes. The login session changes at every login and lives in MongoDB.
- The login cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` in production. Every form carries a token.
- Ownership, prices, dates and capacity are checked on the server, never taken from the page.
- Ten wrong passwords for one account stop further tries for 15 minutes. Registrations and uploads are limited too.
- A strict Content Security Policy only allows scripts from this website. Only the payment page also allows Razorpay's.
- A booking is only confirmed by a payment that Razorpay itself reports. Card and bank details never reach this server.

**Not included:** emails, invoices, a refund policy, payouts to hosts, an admin area, password reset and email verification.
