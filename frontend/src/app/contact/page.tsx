import type { Metadata } from "next";
import { AccentBar } from "@/components/AccentBar";
import { Card } from "@/components/Card";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Send a message to The Press Release team.",
  alternates: { canonical: "/contact" },
};

const SUBJECTS: Record<string, string> = {
  unpublish: "Please unpublish a release",
  delete: "Please delete my account",
};

export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const { topic } = await searchParams;
  const defaultSubject = typeof topic === "string" ? (SUBJECTS[topic] ?? "") : "";
  return (
    <div className="page-container py-10 sm:py-14">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="space-y-3">
          <AccentBar />
          <h1 className="text-3xl sm:text-4xl">Contact us</h1>
          <p className="text-lg text-charcoal">
            Send an enquiry to The Press Release team: questions about publishing, a release you
            would like unpublished, or a request to delete your account. We reply by email.
          </p>
        </div>
        <Card className="relative p-5 sm:p-8">
          <ContactForm defaultSubject={defaultSubject} />
        </Card>
      </div>
    </div>
  );
}
