import { BellAlertIcon, BoltIcon, EnvelopeIcon, SunIcon } from "@heroicons/react/24/outline";

/**
 * Alerts, before the backend that sends them exists.
 *
 * The page says plainly what is coming rather than showing controls that do
 * nothing. Delivering an alert needs a server job and somewhere to send it,
 * which Ratevo doesn't have yet.
 */
const PLANNED = [
	{
		icon: BellAlertIcon,
		title: "Tell me when a rate reaches my number",
		body: "For example, when 1 GBP gets you ₦1,800 or more.",
	},
	{
		icon: BoltIcon,
		title: "Tell me about unusual days",
		body: "When one of your pairs moves far more in a day than it normally does.",
	},
	{
		icon: SunIcon,
		title: "Morning brief",
		body: "One short note when your currencies have moved since yesterday.",
	},
	{
		icon: EnvelopeIcon,
		title: "Monday email",
		body: "Your week in currencies, in a few lines.",
	},
];

export default function AlertsPage() {
	return (
		<main className="mx-auto w-full max-w-screen-md pb-10 pt-6">
			<h1 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900">Alerts</h1>
			<p className="mt-2 max-w-[60ch] text-[16px] leading-relaxed text-slate-600">
				Alerts aren’t switched on yet. When they are, Ratevo will tell you when something you care about
				happens, so you don’t have to keep checking.
			</p>
			<ul className="mt-6 grid gap-3 sm:grid-cols-2">
				{PLANNED.map(({ icon: Icon, title, body }) => (
					<li key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
						<Icon aria-hidden="true" className="h-6 w-6 text-measured" />
						<h2 className="mt-3 text-[16px] font-semibold text-slate-900">{title}</h2>
						<p className="mt-1 text-[14.5px] leading-relaxed text-slate-600">{body}</p>
					</li>
				))}
			</ul>
			<p className="mt-6 text-[13px] text-slate-500">
				Ratevo describes past movement only. Alerts won’t tell you when to buy or sell.
			</p>
		</main>
	);
}
