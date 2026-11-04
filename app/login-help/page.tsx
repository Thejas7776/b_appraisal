import Link from "next/link";

const helpItems = [
  {
    question: "I can’t sign in. What should I check?",
    answer:
      "Check that you entered your company email address correctly and that Caps Lock is off. If your account is inactive, contact HR.",
  },
  {
    question: "I forgot my password. Can this page reset it?",
    answer:
      "The app does not currently have a password reset flow. Contact your company’s HR or administrator for help. Never share your password or a one-time code.",
  },
  {
    question: "Who can register from this page?",
    answer:
      "Public registration is for employee accounts. HR and admin accounts are created by an authorized admin. Manager accounts are created by an authorized admin or HR user.",
  },
  {
    question: "I can’t find my team or manager during registration.",
    answer:
      "Choose your team first. If no manager is available for that team, contact HR so they can configure the reporting manager.",
  },
  {
    question: "I registered but still can’t access the app.",
    answer:
      "After registration, sign in with your company email and password. If your account is inactive or you still cannot sign in, contact HR or an administrator.",
  },
];

export default function LoginHelpPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/login"
          className="text-sm font-semibold text-blue-700 hover:underline"
        >
          ← Back to sign in
        </Link>

        <header className="mt-6">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
            Blanco Appraisals
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Login and signup help
          </h1>
          <p className="mt-3 text-slate-600">
            Find guidance for common sign-in and registration problems.
          </p>
        </header>

        <section className="mt-8 space-y-4">
          {helpItems.map((item) => (
            <article
              key={item.question}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="font-semibold text-slate-950">
                {item.question}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {item.answer}
              </p>
            </article>
          ))}
        </section>

        <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          For account-specific help, contact your HR team or administrator
          through your company’s usual support channel. Do not share your
          password or verification codes.
        </p>
      </div>
    </main>
  );
}