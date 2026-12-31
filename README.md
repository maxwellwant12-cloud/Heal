# Healow website

| File | What it is |
|---|---|
| `vercel-details.env` | Your details and the payment switch, ready to import into Vercel |
| `details.js` | Fallback values, used for anything not set in Vercel |
| `index.html`, `prices.html`, `faq.html`, `pay.html` | The pages. Edit prices and specialties in `content.js` |
| `site.css`, `site.js` | Shared design and behavior |
| `guides.html`, `guides/`, `guides.css` | Healow's own articles. Check the visa guide every few months |
| `google-sheet/Code.gs` | Script that saves inquiries in your Google Sheet |
| `api/`, `lib/`, `build.js` | Code that runs on Vercel. No need to edit |

## Put it online

1. **GitHub:** this repository holds the site, with `index.html` at the top level.
2. **Vercel:** choose **Add New > Project** and import the repository. `vercel.json` already holds the build settings.
3. **Details:** edit `vercel-details.env`, then import or paste it under **Settings > Environment Variables**.
4. **Redeploy** from the **Deployments** tab. The build log says whether payment is on and which details are still blank.

From then on, every change on GitHub deploys by itself. After changing a value in Vercel, redeploy once.

## Connect the inquiry form to Google Sheets

1. Create a blank Google Sheet in the account that should own the inquiries. Name it "Healow inquiries".
2. Open **Extensions > Apps Script**, delete what is there, paste all of `google-sheet/Code.gs` and save.
3. Choose **setup** in the toolbar and press **Run**. Allow access. Google may say the app is not verified, because you wrote it yourself: choose **Advanced** and continue.
4. Copy the key after `GSHEET_SECRET =` in the Execution log.
5. **Deploy > New deployment > Web app**. Execute as **Me**, access **Anyone**. Copy the web app URL, which ends in `/exec`.
6. In Vercel, add `GSHEET_URL` and `GSHEET_SECRET`, then redeploy. The build log should say "Inquiry form: ON".
7. Send a test inquiry from the live site and check the Sheet.

"Anyone" lets the website reach the script. It does not open your Sheet, and requests without the key are refused.
Keep the Sheet itself private: under **Share**, General access must be **Restricted**.
If you edit the script later, use **Deploy > Manage deployments > Edit > New version**, so the URL stays the same.

**CSV:** open the Sheet and choose **File > Download > Comma-separated values (.csv)**.

## Turn payments on or off

- `PAYMENTS_ENABLED=false` hides every payment option. Clients see "Call us" with your number.
- `PAYMENTS_ENABLED=true` shows each gateway whose own switch, such as `PAYGLOCAL_ENABLED`, is also `true`.
- PayGlocal, Skydo, PayPal and `OTHER_GATEWAY` need a public payment page in their `_LINK`, starting with `https://`.
- If the switch is on but no gateway is ready, clients still see "Call us".

Link gateways do not check the invoice number or amount. Match each payment to its invoice in that gateway's dashboard.

## Razorpay

1. In Razorpay **Test Mode**, create API keys. Type `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` straight into Vercel. Never put the secret in a file, on GitHub, or in a chat.
2. Set `PAYMENTS_ENABLED` and `RAZORPAY_ENABLED` to `true` and redeploy.
3. Create an invoice with a unique number such as `HEALOW-0001` and the client's **email**. Describe it as "Healow coordination fee", with no medical details.
4. Look it up on `/pay` with the right email, then a wrong one. Pay it with a test card and look it up again: it should say it is already paid.
5. Switch to live keys, redeploy, and pay one small real invoice.

You can send clients `https://your-domain/pay?invoice=HEALOW-0001`. International cards must be activated on the Razorpay account before US clients can pay.
