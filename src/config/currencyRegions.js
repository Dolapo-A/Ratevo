/**
 * Which part of the world each supported currency belongs to, for the region
 * filter on the currency rankings.
 *
 * Hand-assigned. Currencies used across borders go where most of their users
 * are (EUR in Europe, XOF and XAF in Africa, XPF in Asia & Pacific). Caucasus
 * and Central Asian currencies sit in Asia & Pacific. Anything not listed falls
 * into "Other", so a new currency never disappears from the table.
 */

export const REGIONS = [
	{ id: "all", label: "All regions" },
	{ id: "africa", label: "Africa" },
	{ id: "americas", label: "Americas" },
	{ id: "asia", label: "Asia & Pacific" },
	{ id: "europe", label: "Europe" },
	{ id: "middle-east", label: "Middle East" },
	{ id: "other", label: "Other" },
];

const BY_REGION = {
	africa:
		"ZAR AOA BIF BWP CDF CVE DJF DZD EGP ERN ETB GHS GMD GNF KES KMF LRD LSL LYD MAD MGA MRU MUR MWK MZN NAD NGN RWF SCR SDG SHP SLE SLL SOS SSP STN SZL TND TZS UGX XAF XOF ZMW ZWL",
	americas:
		"USD CAD MXN BRL CLP COP ARS AWG ANG BBD BMD BOB BSD BZD CRC CUP DOP FKP GTQ GYD HNL HTG JMD KYD NIO PAB PEN PYG SRD TTD UYU VES XCD",
	asia:
		"JPY AUD CNY HKD NZD KRW SGD INR TWD THB IDR PHP MYR AFN AMD AZN BDT BND BTN FJD GEL KGS KHR KID KZT LAK LKR MMK MNT MOP MVR NPR PGK PKR SBD TJS TMT TOP TVD UZS VND VUV WST XPF",
	europe:
		"EUR GBP CHF SEK NOK DKK PLN HUF CZK RON RUB TRY ALL BAM BYN FOK GGP GIP HRK IMP ISK JEP MDL MKD RSD UAH",
	"middle-east": "AED SAR ILS BHD IQD IRR JOD KWD LBP OMR QAR SYP YER",
};

/** Every code above, for config/supportedCurrencies.js. */
export const REGION_CODES = Object.values(BY_REGION).flatMap((codes) => codes.split(" "));

const REGION_OF = Object.fromEntries(
	Object.entries(BY_REGION).flatMap(([region, codes]) =>
		codes.split(" ").map((code) => [code, region])
	)
);

export function regionOf(code) {
	return REGION_OF[code] || "other";
}
