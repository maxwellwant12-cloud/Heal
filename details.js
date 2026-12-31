/*
  DEFAULT BUSINESS DETAILS. A value set in Vercel (Settings > Environment Variables)
  replaces the one here, so you can leave this file alone and edit everything in Vercel.
  Change only the text between the quotes on the right. Keep every quote and comma.

  PAYMENTS
  paymentsEnabled  true  = clients can pay online with the methods switched on below
                   false = all payment options are hidden and clients see your phone number instead
                   Write true or false without quotes.
  paymentMethods   "enabled": true or false for each gateway, and its public payment page in "link" (https://...).
                   Razorpay can stay "invoice-lookup": the site then finds the client's invoice by itself.
                   Add another gateway by copying a line. Commas go between lines, not after the last one.
  phone            your real number, for example "+1 (888) 000-0000"

  Never put passwords, secret keys or bank details here: anyone can read this file.
  Secret keys go in Vercel, under Settings > Environment Variables.

  formEndpoint  Leave empty. The form turns on by itself when the Google Sheet is connected in Vercel.
  googleTagId   AW-XXXXXXXXXX or G-XXXXXXXXXX. Empty = no Google tag is loaded.
*/
var HEALO = {
  "paymentsEnabled": false,
  "paymentMethods": [
    { "name": "Razorpay",  "enabled": false, "link": "invoice-lookup" },
    { "name": "PayGlocal", "enabled": false, "link": "" },
    { "name": "Skydo",     "enabled": false, "link": "" },
    { "name": "PayPal",    "enabled": false, "link": "" }
  ],

  "companyName": "Healow",
  "gstin": "05XXXXX572N1ZV",
  "registeredOffice": "111 Salempur Mahdood, Bahadarabad Haridwar 249402",
  "email": "care@haelowpey.com",
  "phone": "(800) 427-1271",

  "privacyContact": "Privacy Officer, care@haelowpey.com",
  "policyDate": "January 1, 2027",
  "retentionPeriod": "12 months",
  "howHealoIsPaid": "a consultancy fee for coordination, agreed with you in writing and shown on your invoice before you pay",
  "refundTerms": "Ask for a refund by email. The fee is refundable until Healow has sent your file to a hospital, and not after that. Refunds go back to the original payment method.",
  "legalTerms": "These terms are governed by the laws of India, and disputes go first to good-faith discussion and then to the courts at Haridwar.",

  "formEndpoint": "/api/inquiry",
  "googleTagId": ""
};

// Leave this line: it lets the server read the same switch.
if (typeof module === 'object') module.exports = HEALO;
