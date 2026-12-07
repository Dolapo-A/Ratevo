/**
 * Everything the landing page says, in one place, so the visible page, the
 * FAQPage JSON-LD and llms.txt are built from the same words and cannot
 * disagree.
 *
 * Copy rules (PRODUCT.md): plain words, no em dashes, no invented numbers,
 * users, testimonials or press. Every figure on the page comes from the stored
 * snapshot (data/snapshot.json), never from this file.
 */

/** Common currencies for the hero's "Check a pair" form. The app has all 161. */
export const COMMON_CURRENCIES = [
	["USD", "US dollar"],
	["GBP", "British pound"],
	["EUR", "Euro"],
	["NGN", "Nigerian naira"],
	["CAD", "Canadian dollar"],
	["GHS", "Ghanaian cedi"],
	["KES", "Kenyan shilling"],
	["ZAR", "South African rand"],
	["XOF", "West African CFA franc"],
	["EGP", "Egyptian pound"],
	["AED", "UAE dirham"],
	["SAR", "Saudi riyal"],
	["INR", "Indian rupee"],
	["CNY", "Chinese yuan"],
	["JPY", "Japanese yen"],
	["AUD", "Australian dollar"],
	["CHF", "Swiss franc"],
	["SGD", "Singapore dollar"],
	["BRL", "Brazilian real"],
	["MXN", "Mexican peso"],
];

export const PLANNED = [
	{ title: "Rate alerts", body: "Tell me when a rate reaches the number I am waiting for." },
	{ title: "Unusual-day alerts", body: "Tell me when one of my pairs moves far more in a day than it normally does." },
	{ title: "Morning brief", body: "One short note when my currencies have moved since yesterday." },
	{ title: "Compare two pairs", body: "See two pairs side by side, measured the same way." },
	{ title: "What a past conversion is worth", body: "See what an amount I changed in the past would come to today." },
];

export const FAQ = [
	{
		q: "Are the rates live?",
		a: "No. Ratevo records rates once a day, and every pair shows the date its rate is from. It is built for checking where a rate stands, not for trading by the minute.",
	},
	{
		q: "Where do the rates come from?",
		a: "Ratevo uses mid-market rates from ExchangeRate-API. The mid-market rate is the midpoint between what banks pay for a currency and what they sell it for.",
	},
	{
		q: "Will I get this rate at my bank or money transfer service?",
		a: "Usually not exactly. Banks and money transfer services normally give you less than the mid-market rate, and some add fees. Ratevo shows the mid-market rate so you have a fair reference to compare their offer against.",
	},
	{
		q: "Is Ratevo financial advice?",
		a: "No. Ratevo is for information only. It never moves money and never tells you to buy, sell or wait. It shows where a rate stands so you can decide for yourself.",
	},
	{
		q: "How is the Ratevo Trend Score worked out?",
		a: "The score is a number from 0 to 100 that describes how a pair has moved over a period. It combines four parts with fixed weights: how far the rate moved (30%), whether it is speeding up or slowing down (25%), its direction (25%) and how steady it has been (20%). 50 means no clear direction, 100 means rising strongly and steadily, and 0 means falling strongly and steadily. It describes the past and does not predict the future.",
	},
	{
		q: "What does the AI do?",
		a: "Ratevo works out every figure itself first. The AI then turns those measured figures into a few plain sentences. It does not add numbers of its own and it does not give advice.",
	},
	{
		q: "What happens when a day of data is missing?",
		a: "Ratevo says so. A missing day is shown as missing rather than filled in, and a figure that needs more history than Ratevo has tells you so instead of guessing.",
	},
	{
		q: "Is Ratevo free?",
		a: "Yes. Ratevo is free to use and you do not need an account. The pairs you save are kept on your own device.",
	},
];
