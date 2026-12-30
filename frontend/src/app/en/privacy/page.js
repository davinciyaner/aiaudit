import Link from 'next/link'

export const metadata = {
    title: 'Privacy Policy',
    description: 'Privacy policy for Scanora under the GDPR.',
    robots: { index: false },
    alternates: { canonical: 'https://www.scanora.ai/en/privacy' },
}

function Section({ title, children }) {
    return (
        <section className="mb-10">
            <h2 className="text-(--text-white) font-semibold text-base mb-3 pb-2 border-b border-(--line)">{title}</h2>
            <div className="text-(--text-muted) text-sm leading-relaxed space-y-3">{children}</div>
        </section>
    )
}

function Sub({ title, children }) {
    return (
        <div className="mt-5">
            <h3 className="text-(--text-body) font-medium mb-2">{title}</h3>
            <div className="text-(--text-muted) text-sm leading-relaxed space-y-2">{children}</div>
        </div>
    )
}

const linkClass = 'text-(--accent-ink) hover:text-(--accent-ink)'
const codeClass = 'text-(--accent-ink) text-xs bg-(--accent-soft) px-1.5 py-0.5 rounded'

export default function PrivacyPage() {
    return (
        <div className="min-h-screen bg-(--bg-base) text-(--text-body)">
            <div className="max-w-3xl mx-auto px-5 sm:px-8 py-20">

                <div className="mb-12">
                    <Link href="/en" className="inline-flex items-center gap-2 text-sm">
                        <svg className="w-4 h-4 text-(--accent-ink)" viewBox="0 0 192 192" fill="none"><circle cx="96" cy="96" r="50" stroke="currentColor" strokeWidth="14" /><circle cx="110" cy="82" r="13" fill="currentColor" /></svg>
                        <span className="text-(--text-white) font-bold">Scanora</span>
                    </Link>
                    <h1 className="text-[clamp(34px,4.4vw,54px)] leading-[1.05] tracking-[-0.038em] font-bold text-(--text-white) mt-6 mb-3">Privacy Policy</h1>
                    <p className="text-(--text-faint) text-sm">Last updated: October 2026 · Under the GDPR, BDSG and TTDSG</p>
                    <p className="text-(--text-faint) text-sm mt-2">
                        This is a translation of our German privacy policy. In case of any discrepancy, the <Link href="/datenschutz" className={linkClass}>German version</Link> prevails.
                    </p>
                </div>

                <div className="space-y-2">

                    <Section title="1. Controller">
                        <p>
                            Controller within the meaning of the GDPR for the processing of personal data on this website:
                        </p>
                        <p className="bg-(--card) border border-(--line) rounded-xl p-4 not-prose">
                            Finn Paustian<br />
                            Am Rund 6<br />
                            23566 Lübeck<br />
                            Germany<br />
                            Email: <a href="mailto:scanoraai@gmail.com" className={linkClass}>scanoraai@gmail.com</a>
                        </p>
                    </Section>

                    <Section title="2. Data collected and purposes of processing">
                        <Sub title="2.1 Registration and account">
                            <p>When you register, the following data is collected and processed:</p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>Name (first name, last name)</li>
                                <li>Email address</li>
                                <li>Password (stored encrypted, not viewable)</li>
                            </ul>
                            <p>
                                <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(b) GDPR (performance of a contract).<br />
                                <strong className="text-(--text-body)">Purpose:</strong> Providing the user account, authentication, storing audit reports.<br />
                                <strong className="text-(--text-body)">Retention:</strong> Until the account is deleted on request.
                            </p>
                        </Sub>

                        <Sub title="2.2 Website audit data">
                            <p>
                                To run an audit, the website URL you enter is processed. The URL is passed to the following services:
                            </p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>Internally: technical analysis (SEO, performance, GEO); our crawler fetches publicly accessible pages of the website and takes screenshots of the home page</li>
                                <li><strong className="text-(--text-body)">Claude API (Anthropic, Inc.):</strong> Only on the Pro and Agency plans, to create the AI-generated report (see section 5)</li>
                            </ul>
                            <p>
                                <strong className="text-(--text-body)">Logged-in users:</strong> Audit results (URL, analysis results, screenshots, and where applicable the AI report and PDF) are stored in the database and linked to your account so you can open them again in the dashboard.
                            </p>
                            <p>
                                <strong className="text-(--text-body)">Users who are not logged in:</strong> A free audit without an account is also stored in the database (URL, analysis results, screenshots of the home page, time), but without being linked to a person or IP address. We also store the audited domain to enforce that each domain can only be checked once for free without an account. To limit free audits, your IP address is additionally held in our server&apos;s memory (for at most 24 days, deleted earlier when the server restarts). In your browser, we remember the domains you have already checked in LocalStorage (<code className={codeClass}>audited_domains</code>); this information does not leave your browser.
                            </p>
                            <p>
                                For every audit, the operator receives an internal email notification containing the audited URL, the plan and, if logged in, the account&apos;s email address.
                            </p>
                            <p>
                                <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(b) GDPR (performance of a contract) or Art. 6(1)(f) GDPR (legitimate interest in providing the service and in limiting free usage).<br />
                                <strong className="text-(--text-body)">Retention:</strong> Audit results of logged-in users for as long as the account exists. Audit results without an account and the stored domains 12 months, then automatically deleted (the domain can then be checked once for free again). On request via <Link href="/en/support" className={linkClass}>our support form</Link>, we delete your account including its audits, or individual audits.
                            </p>
                        </Sub>

                        <Sub title="2.3 SEO automation data">
                            <p>
                                Users of the SEO automation enter domains and keywords for which weekly Google ranking positions are retrieved. The following data is processed and stored:
                            </p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>Domain name of the tracked website</li>
                                <li>Keywords entered (search terms)</li>
                                <li>Google ranking positions per keyword (weekly)</li>
                                <li>Ranking URL (the page on the domain that ranks)</li>
                                <li>Position changes over time</li>
                            </ul>
                            <p>
                                To determine Google positions, keywords and domain are passed to the <strong className="text-(--text-body)">DataForSEO API</strong> (see section 5a). No personal data of searchers is collected.
                            </p>
                            <p>
                                <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(b) GDPR (performance of a contract).<br />
                                <strong className="text-(--text-body)">Retention:</strong> Ranking data is stored for the duration of the active subscription and deleted within 30 days of cancellation.<br />
                                <strong className="text-(--text-body)">Data processing on behalf:</strong> Where personal data is processed on behalf of the user, the <Link href="/avv" className={linkClass}>data processing agreement (DPA)</Link> under Art. 28 GDPR applies.
                            </p>
                        </Sub>

                        <Sub title="2.4 GEO automation data">
                            <p>
                                Users of the GEO automation enter domains and keywords/prompts for which we automatically check whether and how they are mentioned in answers from AI models. The following data is processed and stored:
                            </p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>Domain name of the tracked website</li>
                                <li>Keywords/prompts entered</li>
                                <li>Mention (yes/no) per AI platform (ChatGPT, Claude, Gemini, Perplexity, Google AI Overview)</li>
                                <li>Excerpts from AI answers (context of the mention), detected citations and competitor domains</li>
                                <li>Automated sentiment classification of the mention</li>
                            </ul>
                            <p>
                                To determine AI mentions, keywords/prompts and domain are passed to the <strong className="text-(--text-body)">DataForSEO API</strong> (see section 5a). For the sentiment classification of individual answer excerpts, the <strong className="text-(--text-body)">Claude API by Anthropic</strong> is also used (see section 5). No personal data of the end users of the AI models is collected.
                            </p>
                            <p>
                                <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(b) GDPR (performance of a contract).<br />
                                <strong className="text-(--text-body)">Retention:</strong> Same as SEO ranking data: for the duration of the active subscription, then deleted within 30 days.<br />
                                <strong className="text-(--text-body)">Data processing on behalf:</strong> Where personal data is processed on behalf of the user, the <Link href="/avv" className={linkClass}>data processing agreement (DPA)</Link> under Art. 28 GDPR applies.
                            </p>
                        </Sub>

                        <Sub title="2.5 Lead tracking">
                            <p>
                                Users of the GEO automation can embed a tracking snippet on their own website to attribute incoming leads (e.g. contact form submissions) to the AI source through which the visit came about. The following data is processed and stored:
                            </p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>Email address of the lead</li>
                                <li>Automatically detected AI source (ChatGPT, Perplexity, Claude, Gemini)</li>
                                <li>Referrer URL and landing page visited</li>
                                <li>Timestamp of collection</li>
                            </ul>
                            <p>
                                The data subjects here are the website visitors of the respective Scanora user, not the users of Scanora itself. The respective Scanora user, as the controller for their own website, is responsible for the legal basis of collecting data on that website (e.g. any consent under the TTDSG/ePrivacy rules).
                            </p>
                            <p>
                                <strong className="text-(--text-body)">Legal basis (processing by Scanora on behalf):</strong> Art. 28 GDPR in conjunction with the <Link href="/avv" className={linkClass}>data processing agreement (DPA)</Link>.<br />
                                <strong className="text-(--text-body)">Retention:</strong> 12 months, then automatically deleted. The Scanora user can view individual records in their dashboard at any time (Art. 15 GDPR) or delete them early (Art. 17 GDPR).
                            </p>
                        </Sub>

                        <Sub title="2.6 Server data / access logs">
                            <p>
                                For technical reasons, the following data is temporarily processed on every page view:
                            </p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>IP address (anonymized)</li>
                                <li>Date and time of access</li>
                                <li>URL requested</li>
                                <li>Browser type and operating system (user agent)</li>
                            </ul>
                            <p>
                                <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(f) GDPR (legitimate interest in secure operation).<br />
                                <strong className="text-(--text-body)">Retention:</strong> At most 7 days, then automatically deleted.
                            </p>
                        </Sub>

                        <Sub title="2.7 Scanora connector for Claude (MCP)">
                            <p>
                                With the Scanora connector, users of Claude (an AI assistant by Anthropic, PBC) can run a free website audit directly in the chat, without a Scanora account. Claude calls our server at <strong className="text-(--text-body)">mcp.scanora.ai</strong> on the user&apos;s behalf.
                            </p>
                            <p>We only receive the inputs of the respective tool and process:</p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>the website URL or domain provided, the requested number of pages and the language of the result</li>
                                <li>the audit result (scores, issues found, affected pages) and the time of the audit</li>
                                <li>a randomly generated technical session identifier of the connection, solely to enforce usage limits; it does not allow any conclusions about a person</li>
                                <li>the IP address of the calling server (usually Anthropic&apos;s servers), briefly in memory to prevent overload and abuse</li>
                            </ul>
                            <p>
                                We do <strong className="text-(--text-body)">not receive or store any conversation content</strong>, chat histories, content from Claude&apos;s memory, or names, email addresses or account data of Claude users. Audit results are not linked to any person.
                            </p>
                            <p>
                                For the audit, our crawler fetches publicly accessible pages of the specified website. The result is reused for 24 hours for further requests about the same domain and is included, anonymized, in averages that we show as a benchmark. For connector audits we do not send any data to the Claude API (section 5 does not apply to them).
                            </p>
                            <p>
                                How Anthropic processes conversations in Claude is governed by <a href="https://www.anthropic.com/privacy" className={linkClass} target="_blank" rel="noopener noreferrer">Anthropic&apos;s privacy policy</a>; we have no influence on this.
                            </p>
                            <p>
                                <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(f) GDPR (legitimate interest in providing a free audit and in protection against abuse).<br />
                                <strong className="text-(--text-body)">Retention:</strong> Audit results 30 days, usage counters (including the session identifier) at most 48 hours, IP addresses in memory at most 1 minute; then automatically deleted.
                            </p>
                        </Sub>
                    </Section>

                    <Section title="3. Cookies, LocalStorage and consent management">

                        <Sub title="3.1 Technically necessary storage and cookies (no consent required)">
                            <p>
                                The following data is stored in your browser&apos;s <strong className="text-(--text-body)">LocalStorage</strong> and is technically necessary to operate the service:
                            </p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li><code className={codeClass}>token</code> - JWT authentication token (valid for 7 days)</li>
                                <li><code className={codeClass}>user</code> - Name and email of the logged-in user (local only)</li>
                                <li><code className={codeClass}>cookie_consent</code> - Your consent decision (granted/denied)</li>
                            </ul>
                            <p>
                                This data does not leave your browser, is not passed to third parties and is used solely for authentication and for storing your privacy decision.
                            </p>
                            <p>
                                In addition, we set the <strong className="text-(--text-body)">cookie</strong> <code className={codeClass}>locale_redirected</code> (value &quot;1&quot;, valid for 12 months) as soon as you open the English version or are automatically redirected to it. It only remembers that a language has already been chosen, so that a later manual switch back to the German version is not redirected again. The cookie is sent to our server with page requests and is not passed to third parties. For the automatic redirect, we evaluate the country that our hosting provider Vercel derives from your IP address (only visitors from the USA are directed to the English version); we do not store the country or the IP address.
                            </p>
                            <p>
                                <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(b) GDPR (performance of a contract), Section 25(2) no. 2 TTDSG (technically necessary).
                            </p>
                        </Sub>

                        <Sub title="3.2 Analytics and marketing cookies - only with consent">
                            <p>
                                The following services are activated <strong className="text-(--text-body)">only after your explicit consent</strong> via the cookie banner:
                            </p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li><strong className="text-(--text-body)">Microsoft Clarity</strong> - Heatmaps and session recordings to optimize the website (details: section 8)</li>
                                <li><strong className="text-(--text-body)">Google Ads</strong> - Conversion tracking for advertisements (details: section 9)</li>
                            </ul>
                            <p>
                                If you decline, neither Clarity nor Google Ads is loaded. The website works fully without these services.
                            </p>
                            <p>
                                You can withdraw your consent at any time by deleting the LocalStorage entry <code className={codeClass}>cookie_consent</code> in your browser&apos;s developer tools (F12 → Application → Local Storage) and reloading the page. The cookie banner then appears again.
                            </p>
                            <p>
                                <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(a) GDPR (consent), Section 25(1) TTDSG.
                            </p>
                        </Sub>

                        <Sub title="3.3 Our own AI referral lead tracking on scanora.ai">
                            <p>
                                Unlike the lead tracking described in section 2.5 (processing on behalf of our users on their own websites), we also use the same technology on our own website <strong className="text-(--text-body)">scanora.ai</strong>. Here we are the controller ourselves (Art. 4(7) GDPR), not a processor.
                            </p>
                            <p>
                                Only after your consent via the cookie banner do we detect whether you came to our site via ChatGPT, Claude, Perplexity or Gemini (based on the referrer header, stored in LocalStorage). If you then register for a Scanora account, we link your email address to this detected source.
                            </p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>Email address (only after successful registration)</li>
                                <li>Automatically detected AI source, referrer URL and landing page visited</li>
                                <li>Timestamp of collection</li>
                            </ul>
                            <p>
                                If you decline or withdraw consent, no detection or attribution takes place at all - not even if you use the contact form afterwards.
                            </p>
                            <p>
                                <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(a) GDPR (consent), Section 25(1) TTDSG.<br />
                                <strong className="text-(--text-body)">Retention:</strong> 12 months, then automatically deleted.<br />
                                <strong className="text-(--text-body)">Your rights:</strong> You can exercise your rights of access (Art. 15 GDPR) and erasure (Art. 17 GDPR) at any time via <Link href="/en/support" className={linkClass}>our support form</Link>.
                            </p>
                        </Sub>

                        <Sub title="3.4 Example report download (lead magnet)">
                            <p>
                                On <strong className="text-(--text-body)">scanora.ai/en/example-report</strong> you can request an example report by email. Sending the report itself is purely transactional - no separate consent is needed; it is sent automatically after you enter your email address.
                            </p>
                            <p>
                                In addition, we send you a separate email asking whether you would also like to receive occasional tips and reminders about your AI visibility from us (double opt-in). Only if you click the confirmation link in this email do we use your address for such updates. Without a click, nothing else happens.
                            </p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>Email address and selected language</li>
                                <li>IP address and timestamp of the request and - if it happened - of the confirmation click (proof of valid consent)</li>
                                <li>Confirmation and unsubscribe status</li>
                            </ul>
                            <p>
                                Every update email contains an unsubscribe link that immediately ends the use of your address for tips and reminders.
                            </p>
                            <p>
                                <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(b) GDPR for sending the requested report; Art. 6(1)(a) GDPR (consent) for tips and reminders after confirmed opt-in.<br />
                                <strong className="text-(--text-body)">Retention:</strong> Until withdrawal/unsubscribe or on request via our support form.<br />
                                <strong className="text-(--text-body)">Your rights:</strong> You can exercise your rights of access (Art. 15 GDPR) and erasure (Art. 17 GDPR) at any time via <Link href="/en/support" className={linkClass}>our support form</Link>.
                            </p>
                        </Sub>

                        <Sub title="3.5 Waitlist for the SEO agent">
                            <p>
                                On <strong className="text-(--text-body)">scanora.ai/en/seo-agent</strong> you can join a waitlist for the planned SEO agent. We then send you an email with a confirmation link (double opt-in). Only once you click it are you on the waitlist, and we may inform you as soon as you can try the agent. Without a click, nothing else happens.
                            </p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>Email address and selected language</li>
                                <li>Optional: your website and which planned features interest you</li>
                                <li>IP address and timestamp of the sign-up and - if it happened - of the confirmation click (proof of valid consent)</li>
                                <li>Confirmation and unsubscribe status</li>
                            </ul>
                            <p>
                                Every waitlist email contains an unsubscribe link that removes you immediately.
                            </p>
                            <p>
                                <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(a) GDPR (consent).<br />
                                <strong className="text-(--text-body)">Retention:</strong> Until you unsubscribe, until the SEO agent launches or is discontinued, or on request via our support form.<br />
                                <strong className="text-(--text-body)">Your rights:</strong> You can exercise your rights of access (Art. 15 GDPR) and erasure (Art. 17 GDPR) at any time via <Link href="/en/support" className={linkClass}>our support form</Link>.
                            </p>
                        </Sub>

                    </Section>

                    <Section title="4. Payment processing via PayPal">
                        <p>
                            For paid subscriptions (Pro and Agency), Scanora uses <strong className="text-(--text-body)">PayPal</strong> as its payment service provider.
                        </p>
                        <p>
                            Provider: PayPal (Europe) S.à.r.l. et Cie, S.C.A., 22-24 Boulevard Royal, 2449 Luxembourg.
                        </p>
                        <p>
                            When paying via PayPal, Scanora passes the following data to PayPal:
                        </p>
                        <ul className="list-disc list-inside space-y-1 ml-2">
                            <li>The selected subscription plan</li>
                            <li>The subscription ID to verify the payment</li>
                        </ul>
                        <p>
                            The actual payment processing (bank details, card details, etc.) takes place exclusively on PayPal&apos;s servers. Scanora does <strong className="text-(--text-body)">not receive or store any payment data</strong>. Only the PayPal subscription ID and the plan status are stored.
                        </p>
                        <p>
                            <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(b) GDPR (performance of a contract).<br />
                            More information: <a href="https://www.paypal.com/us/legalhub/privacy-full" className={linkClass} target="_blank" rel="noopener noreferrer">PayPal Privacy Statement</a>
                        </p>
                    </Section>

                    <Section title="5. Use of the Claude API (Anthropic)">
                        <p>
                            Scanora uses the <strong className="text-(--text-body)">Claude API by Anthropic, Inc.</strong> to create AI-generated website analyses and reports and for the automated sentiment classification of individual AI answer excerpts as part of the GEO automation (see section 2.4).
                        </p>
                        <p>
                            Provider: Anthropic, Inc., 548 Market Street, San Francisco, CA 94104, USA.
                        </p>
                        <Sub title="What is sent to Anthropic?">
                            <p>To create the AI report and for sentiment classification, the following data is sent to Anthropic&apos;s servers:</p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>The website URL being analyzed</li>
                                <li>The technical analysis results (SEO data, performance data, GEO data)</li>
                                <li>Excerpts from answers of other AI models found for a registered domain (GEO automation)</li>
                            </ul>
                            <p>
                                <strong className="text-(--text-body)">No personal user data</strong> (name, email, etc.) is sent to Anthropic.
                            </p>
                        </Sub>
                        <Sub title="Data processing in the USA">
                            <p>
                                Anthropic processes data in the USA. The transfer is based on standard contractual clauses under Art. 46(2)(c) GDPR. More information: <a href="https://www.anthropic.com/privacy" className={linkClass} target="_blank" rel="noopener noreferrer">Anthropic Privacy Policy</a>
                            </p>
                        </Sub>
                        <Sub title="Note on the use of AI">
                            <p>
                                The reports and recommendations created via the Claude API are AI-generated and serve solely as non-binding guidance. No liability is accepted for the accuracy, completeness or timeliness of AI-generated content. Use is at your own risk.
                            </p>
                        </Sub>
                        <p>
                            <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(b) GDPR (performance of a contract - the AI report is part of the service offered).
                        </p>
                    </Section>

                    <Section title="5a. Use of the DataForSEO API">
                        <p>
                            Scanora uses the <strong className="text-(--text-body)">DataForSEO API</strong> to determine Google search rankings as part of the SEO automation.
                        </p>
                        <p>
                            Provider: DataForSEO Ltd., Vilnius, Lithuania (EU).
                        </p>
                        <Sub title="What is sent to DataForSEO?">
                            <p>To determine keyword positions, the following data is sent to DataForSEO:</p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>The keyword to check (search term)</li>
                                <li>The search location (e.g. &quot;Germany&quot;)</li>
                                <li>The language code (e.g. &quot;de&quot;)</li>
                            </ul>
                            <p>
                                <strong className="text-(--text-body)">No personal user data</strong> (name, email, IP address) is sent to DataForSEO. The domain is matched against the returned SERP results on our servers; it does not leave our own servers.
                            </p>
                        </Sub>
                        <p>
                            As DataForSEO operates as an EU provider, no transfer to a third country is required. More information: <a href="https://dataforseo.com/privacy-policy" className={linkClass} target="_blank" rel="noopener noreferrer">DataForSEO Privacy Policy</a>
                        </p>
                        <p>
                            <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(b) GDPR (performance of a contract - the ranking check is part of the SEO automation offered).
                        </p>
                    </Section>

                    <Section title="6. Data storage (MongoDB)">
                        <p>
                            All user data (account data, audit reports, subscription data) is stored in a MongoDB database hosted via MongoDB Atlas.
                        </p>
                        <p>
                            Provider: MongoDB, Inc., 1633 Broadway, New York, NY 10019, USA. The database is password-protected and access is restricted to authorized servers. Passwords are stored exclusively in encrypted form (bcrypt).
                        </p>
                        <p>
                            <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(b) GDPR.
                        </p>
                    </Section>

                    <Section title="7. Vercel Analytics and Speed Insights">
                        <p>
                            Scanora uses <strong className="text-(--text-body)">Vercel Analytics</strong> and <strong className="text-(--text-body)">Vercel Speed Insights</strong> to analyze page views and performance metrics.
                        </p>
                        <p>
                            Provider: Vercel Inc., 340 Pine Street, Suite 701, San Francisco, CA 94104, USA.
                        </p>
                        <Sub title="What is collected?">
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>Pages viewed (anonymized)</li>
                                <li>Country of origin and device type (aggregated)</li>
                                <li>Performance metrics (Core Web Vitals: LCP, FID, CLS)</li>
                                <li>Referrer URL</li>
                            </ul>
                            <p>
                                <strong className="text-(--text-body)">No cookies are set</strong> and no personal data (name, email, IP) is stored. All data is processed in aggregated and anonymized form.
                            </p>
                        </Sub>
                        <p>
                            The data is processed on Vercel Inc. servers in the USA. The transfer is based on standard contractual clauses under Art. 46(2)(c) GDPR.
                        </p>
                        <p>
                            <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(f) GDPR (legitimate interest in improving the service). As no personal data is processed, consent is not required.<br />
                            More information: <a href="https://vercel.com/legal/privacy-policy" className={linkClass} target="_blank" rel="noopener noreferrer">Vercel Privacy Policy</a>
                        </p>
                    </Section>

                    <Section title="8. Microsoft Clarity - heatmaps and session analysis">
                        <p>
                            With your consent, Scanora uses <strong className="text-(--text-body)">Microsoft Clarity</strong>, an analytics tool to improve the website&apos;s usability.
                        </p>
                        <p>
                            Provider: Microsoft Corporation, One Microsoft Way, Redmond, WA 98052-6399, USA.
                        </p>
                        <Sub title="What is collected?">
                            <p>Microsoft Clarity collects the following usage data:</p>
                            <ul className="list-disc list-inside space-y-1 ml-2">
                                <li>Mouse clicks and mouse movements (heatmaps)</li>
                                <li>Scroll depth and scroll behavior</li>
                                <li>Page interactions and click paths</li>
                                <li>Anonymized session recordings</li>
                                <li>Device information (browser, operating system, screen size)</li>
                            </ul>
                            <p>
                                <strong className="text-(--text-body)">Important:</strong> Microsoft Clarity automatically masks sensitive inputs (passwords, payment fields). IP addresses are anonymized. No personal data such as name or email is collected.
                            </p>
                        </Sub>
                        <Sub title="Purpose of processing">
                            <p>
                                The collected data is used solely to understand user behavior on the website and to improve usability and the presentation of content. It is not passed to third parties for advertising purposes.
                            </p>
                        </Sub>
                        <Sub title="Consent and withdrawal">
                            <p>
                                Microsoft Clarity is <strong className="text-(--text-body)">only loaded if you have actively consented in the cookie banner</strong>. Without consent, no data at all is sent to Microsoft.
                            </p>
                            <p>
                                You can withdraw your consent at any time: open your browser&apos;s developer tools (F12) → Application → Local Storage → delete the entry <code className={codeClass}>cookie_consent</code> → reload the page. The cookie banner appears again and you can decline.
                            </p>
                            <p>
                                Alternatively, Clarity can be disabled across websites via the <a href="https://clarity.microsoft.com/opt-out" className={linkClass} target="_blank" rel="noopener noreferrer">Microsoft Clarity opt-out</a>.
                            </p>
                        </Sub>
                        <p>
                            Data processing takes place in the USA on the basis of standard contractual clauses under Art. 46(2)(c) GDPR.<br />
                            <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(a) GDPR (consent), Section 25(1) TTDSG.<br />
                            More information: <a href="https://privacy.microsoft.com/en-us/privacystatement" className={linkClass} target="_blank" rel="noopener noreferrer">Microsoft Privacy Statement</a>
                        </p>
                    </Section>

                    <Section title="9. Google Ads - conversion tracking">
                        <p>
                            With your consent, Scanora uses <strong className="text-(--text-body)">Google Ads conversion tracking</strong> solely to measure the effectiveness of advertisements.
                        </p>
                        <p>
                            Provider: Google LLC, 1600 Amphitheatre Parkway, Mountain View, CA 94043, USA.
                        </p>
                        <ul className="list-disc list-inside space-y-1 ml-2">
                            <li>Purpose: measuring conversions from Google ads (e.g. registrations after an ad click)</li>
                            <li>Retention: up to 90 days (on Google&apos;s side)</li>
                            <li>Data processing: USA (standard contractual clauses under Art. 46(2)(c) GDPR)</li>
                        </ul>
                        <p>
                            If you decline, Google Ads tracking remains completely disabled (<strong className="text-(--text-body)">Google Consent Mode v2</strong>: <code className={codeClass}>ad_storage: denied</code>, <code className={codeClass}>analytics_storage: denied</code>).
                        </p>
                        <p>
                            <strong className="text-(--text-body)">Legal basis:</strong> Art. 6(1)(a) GDPR (consent), Section 25(1) TTDSG.<br />
                            More information: <a href="https://policies.google.com/privacy" className={linkClass} target="_blank" rel="noopener noreferrer">Google Privacy Policy</a>
                        </p>
                    </Section>

                    <Section title="10. No disclosure to third parties">
                        <p>
                            Personal data is not sold, rented or otherwise passed on to third parties, except:
                        </p>
                        <ul className="list-disc list-inside space-y-1 ml-2">
                            <li>Service providers required to perform the contract (PayPal, Anthropic, MongoDB, Vercel, DataForSEO - as described above)</li>
                            <li>Microsoft Corporation - only with consent (Microsoft Clarity)</li>
                            <li>Google LLC - only with consent (Google Ads conversion tracking)</li>
                            <li>Where required by law</li>
                        </ul>
                        <p>User data is never sold.</p>
                    </Section>

                    <Section title="11. Your rights under the GDPR">
                        <p>You have the following rights regarding your personal data:</p>
                        <ul className="space-y-2 ml-2">
                            <li><strong className="text-(--text-body)">Access</strong> (Art. 15 GDPR): Which data about you is stored.</li>
                            <li><strong className="text-(--text-body)">Rectification</strong> (Art. 16 GDPR): Correction of inaccurate or incomplete data.</li>
                            <li><strong className="text-(--text-body)">Erasure</strong> (Art. 17 GDPR): Complete deletion of your account and all stored data.</li>
                            <li><strong className="text-(--text-body)">Restriction</strong> (Art. 18 GDPR): Restriction of the processing of your data.</li>
                            <li><strong className="text-(--text-body)">Data portability</strong> (Art. 20 GDPR): Receiving your data in a machine-readable format.</li>
                            <li><strong className="text-(--text-body)">Objection</strong> (Art. 21 GDPR): Objecting to certain processing.</li>
                            <li><strong className="text-(--text-body)">Withdrawal of consent</strong> (Art. 7(3) GDPR): Possible at any time for Clarity and Google Ads - see sections 8 and 9.</li>
                            <li><strong className="text-(--text-body)">Complaint</strong>: You have the right to lodge a complaint with a data protection supervisory authority. The competent authority is the Unabhängiges Landeszentrum für Datenschutz Schleswig-Holstein (ULD), Holstenstraße 98, 24103 Kiel, Germany, <a href="https://www.datenschutzzentrum.de" className={linkClass} target="_blank" rel="noopener noreferrer">datenschutzzentrum.de</a>.</li>
                        </ul>
                        <p>
                            To exercise these rights, email: <a href="mailto:scanoraai@gmail.com" className={linkClass}>scanoraai@gmail.com</a>. Requests are answered within 30 days.
                        </p>
                    </Section>

                    <Section title="12. Data security">
                        <p>
                            Scanora uses technical and organizational measures to protect your data:
                        </p>
                        <ul className="list-disc list-inside space-y-1 ml-2">
                            <li>Encrypted data transfer via HTTPS (TLS)</li>
                            <li>Passwords are stored exclusively as bcrypt hashes</li>
                            <li>JWT tokens with limited validity (7 days)</li>
                            <li>Database access only from authorized server instances</li>
                            <li>HTTP security headers (HSTS, CSP, X-Frame-Options, etc.)</li>
                            <li>No tracking services are loaded without explicit consent</li>
                        </ul>
                    </Section>

                    <Section title="13. Changes to this privacy policy">
                        <p>
                            This privacy policy may be updated when the service or legal requirements change. The current version is always available at <a href="https://www.scanora.ai/en/privacy" className={linkClass}>scanora.ai/en/privacy</a>. Registered users are informed by email about material changes.
                        </p>
                    </Section>

                    <div className="border-t border-(--line) pt-8 flex flex-wrap gap-6 text-(--text-faint) text-xs">
                        <Link href="/en" className="hover:text-(--text-muted) transition-colors">Home</Link>
                        <Link href="/impressum" className="hover:text-(--text-muted) transition-colors">Imprint</Link>
                        <Link href="/agb" className="hover:text-(--text-muted) transition-colors">Terms &amp; Conditions</Link>
                        <Link href="/avv" className="hover:text-(--text-muted) transition-colors">DPA</Link>
                        <Link href="/nutzungsbedingungen" className="hover:text-(--text-muted) transition-colors">Terms of Service</Link>
                    </div>
                </div>
            </div>
        </div>
    )
}
