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
	{ title: "Rate alerts", body: "Tell me when a rate reaches the number I'm waiting for." },
	{ title: "Unusual-day alerts", body: "Tell me when one of my pairs moves far more in a day than it normally does." },
	{ title: "Morning brief", body: "One short note when my currencies have moved since yesterday." },
	{ title: "What a past conversion is worth now", body: "See what money I changed in the past would get me today." },
];

export const FAQ = [
	{
		q: "Are the rates live?",
		a: "No. Ratevo saves rates once a day, and every pair shows the date its rate is from. That's enough to check where a rate stands, but too slow for trading by the minute.",
	},
	{
		q: "Where do the rates come from?",
		a: "They're mid-market rates from ExchangeRate-API. The mid-market rate is the midpoint between what banks pay for a currency and what they sell it for.",
	},
	{
		q: "Will I get this rate at my bank or money transfer service?",
		a: "Probably not exactly. Banks and money transfer services normally give you less than the mid-market rate, and some add fees. Ratevo shows the mid-market rate so you have something fair to compare their offer with.",
	},
	{
		q: "Is Ratevo financial advice?",
		a: "No. Ratevo is for information only. It never moves money and never tells you to buy, sell or wait. It shows you where a rate stands, and the decision is yours.",
	},
	{
		q: "How is the Ratevo Trend Score worked out?",
		a: "It's a number from 0 to 100 that describes how a pair has moved over a period. Four things go into it, each with a fixed weight: how far the rate moved (30%), whether it's speeding up or slowing down (25%), its direction (25%) and how steady it's been (20%). A score of 50 means no clear direction, 100 means rising strongly and steadily, and 0 means falling strongly and steadily. It describes the past and doesn't predict the future.",
	},
	{
		q: "What does the AI do?",
		a: "Ratevo works out every figure first. The AI then turns those figures into a few plain sentences. It doesn't add numbers of its own, and it doesn't give advice.",
	},
	{
		q: "What happens when a day of data is missing?",
		a: "Ratevo tells you. The day shows as missing and is never filled in. If a figure needs more history than Ratevo has, you'll see a note saying so instead of a guess.",
	},
	{
		q: "Is Ratevo free?",
		a: "Yes. Checking rates is free without an account. If you want to save your pairs, you can sign in with a free account.",
	},
];
