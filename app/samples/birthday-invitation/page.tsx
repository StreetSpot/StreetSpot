import Image from "next/image";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Birthday Invitation Sample | StreetSpot",
  description: "Preview a custom digital birthday invitation from StreetSpot. Personalized event invitation packs for celebrations worth sharing.",
  openGraph: {
    title: "Birthday Invitation Sample | StreetSpot",
    description: "A sample custom digital invitation made with StreetSpot.",
    images: ["/samples/birthday-invitation.svg"],
  },
};

export default function BirthdayInvitationSamplePage() {
  return (
    <main className="min-h-screen bg-[#f5f1e8] px-4 py-10 text-[#344b38] sm:py-14">
      <div className="mx-auto max-w-5xl">
        <header className="mx-auto mb-8 max-w-2xl text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-[#bd6a3e]">StreetSpot invitation portfolio</p>
          <h1 className="font-serif text-3xl sm:text-4xl">A celebration worth sharing.</h1>
          <p className="mt-3 text-sm leading-6 text-[#626b59] sm:text-base">
            Preview a custom digital birthday invitation. Your finished design can be personalized with your event details and shared with guests.
          </p>
        </header>
        <figure className="mx-auto max-w-[540px] overflow-hidden rounded-xl border border-[#d5c39e] bg-[#fffdf7] shadow-[0_24px_70px_rgba(52,75,56,0.14)]">
          <Image
            src="/samples/birthday-invitation.svg"
            alt="Cream and gold botanical birthday invitation with a two-tier orange and dark-green wave cake, three striped candles, and sample event details."
            className="block h-auto w-full"
            width={1080}
            height={1620}
            priority
            unoptimized
          />
        </figure>
        <p className="mx-auto mt-5 max-w-[540px] text-center text-xs leading-5 text-[#69705f]">
          Portfolio sample details are illustrative placeholders. Final invitations are customized with the customer&apos;s confirmed event information.
        </p>
      </div>
    </main>
  );
}
