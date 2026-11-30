import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, registeredBusinessAddress } from "@/components/policy-page";
import "../policies.css";

export const metadata: Metadata = { title: "Privacy Notice" };

export default function PrivacyPage() {
  return (
    <PolicyPage title="Privacy Notice">
      <h2>{"Who we are"}</h2>
      <p>{"Tuvenaa is operated by "}<strong>{"TWINKLE DIGITAL SERVICE"}</strong>{", registration number "}<strong>{"9575769"}</strong>{". We are responsible for deciding how personal information used by Tuvenaa is handled."}</p>
      <p><strong>{"Website:"}</strong>{" https://tuvenaa.com"}<br /><strong>{"Business address:"}</strong> {registeredBusinessAddress}<br /><strong>{"Privacy and support enquiries:"}</strong>{" "}<a href={"mailto:legitupdate6@gmail.com"}>{"legitupdate6@gmail.com"}</a></p>
      <p>{"This notice explains what personal information we process, why we process it, how long we retain it and how you can exercise your privacy rights. It applies to visitors, customers and account holders of Tuvenaa."}</p>
      <h2>{"Information we collect"}</h2>
      <div className="policy-table">
        <table>
          <thead><tr><th scope="col">{"Category"}</th><th scope="col">{"Examples"}</th></tr></thead>
          <tbody>
            <tr><th scope="row">{"Account and profile"}</th><td>{"Name or username, email address, optional phone number if provided, verification and account status"}</td></tr>
            <tr><th scope="row">{"Authentication"}</th><td>{"Password information managed securely by our authentication provider, session information, verification and reset events"}</td></tr>
            <tr><th scope="row">{"Activity and membership"}</th><td>{"Membership status, activity answers and completion records, submissions where enabled, scores, TunePoints and account history"}</td></tr>
            <tr><th scope="row">{"Payment information (when live checkout is available)"}</th><td>{"Amount, currency, transaction reference, payment status and information necessary to confirm purchases and resolve disputes"}</td></tr>
            <tr><th scope="row">{"Support"}</th><td>{"Messages, contact details and information you choose to provide when asking for help"}</td></tr>
            <tr><th scope="row">{"Technical and security information"}</th><td>{"Information associated with requests, such as IP address, browser or device information, operational logs and security events, where collected for service operation or security"}</td></tr>
          </tbody>
        </table>
      </div>
      <p>{"We receive account information from you, usage and security information from your use of the website, and payment confirmation information from the payment provider when payment processing is enabled. We do not request your full payment card details in Tuvenaa's own forms or store your card security code. Paystack collects and processes payment credentials using its checkout."}</p>
      <p>{"If you choose manual bank transfer when available, we use the receipt and bank reference to check the credit, match it to your account, and resolve disputes. We retain the confirmation reference, amount, verification date and an administrator record. If you send your receipt via Telegram, Telegram handles that conversation as described below. Share only the information needed to identify the transfer."}</p>
      <p>{"Please do not submit government identity documents, confidential banking credentials, children's personal details or other sensitive information in activities or ordinary support messages."}</p>
      <h2>{"Why we use information and our lawful bases"}</h2>
      <div className="policy-table">
        <table>
          <thead><tr><th scope="col">{"Purpose"}</th><th scope="col">{"Basis for use"}</th></tr></thead>
          <tbody>
            <tr><th scope="row">{"Create accounts, verify email, authenticate users, maintain profiles and deliver membership access"}</th><td>{"Performance of our agreement with you or steps needed to provide the service you request"}</td></tr>
            <tr><th scope="row">{"Assess activities, maintain progress and award virtual points"}</th><td>{"Performance of the requested service"}</td></tr>
            <tr><th scope="row">{"Verify payments, grant purchased access and resolve transaction problems"}</th><td>{"Performance of the purchase agreement; legal obligations where applicable"}</td></tr>
            <tr><th scope="row">{"Respond to support and privacy requests"}</th><td>{"Performance of the agreement, legitimate interests in providing support, or legal obligations, as applicable"}</td></tr>
            <tr><th scope="row">{"Protect accounts, prevent fraud and abuse, investigate security incidents, maintain the website and necessary technical logs"}</th><td>{"Our legitimate interests in safe, reliable service, balanced against your rights; legal obligations where applicable"}</td></tr>
            <tr><th scope="row">{"Keep legally required financial records and respond to lawful regulatory requests"}</th><td>{"Compliance with applicable legal obligations"}</td></tr>
            <tr><th scope="row">{"Optional purposes for which consent is required, such as optional promotional messages or non-essential tracking if introduced"}</th><td>{"Your freely given consent, which you may withdraw"}</td></tr>
          </tbody>
        </table>
      </div>
      <p>{"We ask for the information necessary to provide each feature. Without an email address and necessary authentication information, we cannot provide a registered account. Optional information is not required to use the service. We will explain the purpose and necessity of any new required information before collection."}</p>
      <h2>{"Activity checks and automated processes"}</h2>
      <p>{"The platform may automatically check answers, record completed activities, grant eligible virtual points, verify payment confirmations and apply membership access rules. These processes determine access and activity progress, not employment eligibility, creditworthiness or cash earnings."}</p>
      <p>{"If you believe an automated check is incorrect, contact our support email to request human review, explain your circumstances and challenge the outcome. We do not make decisions about your eligibility for jobs, loans or investments."}</p>
      <h2>{"Cookies, technical storage and emails"}</h2>
      <p>{"We use essential session cookies and similar browser storage to keep you signed in, protect your account and operate the website. Blocking essential cookies may prevent sign-in and other features from functioning."}</p>
      <p>{"We send transactional emails, including account confirmations, password recovery and necessary service or security notifications. These messages are not marketing subscriptions."}</p>
      <p>{"If optional analytics, marketing cookies or other non-essential tracking are introduced, we will explain their purposes and provide the relevant choices and obtain consent where required. We do not use your personal information for unsolicited advertising or sell it to advertisers."}</p>
      <h2>{"Who receives information"}</h2>
      <p>{"Only authorized personnel and service providers may access information as needed for the purposes described above. Our service providers include:"}</p>
      <ul>
        <li><strong>{"Supabase:"}</strong>{" account authentication, database and private activity-media storage."}</li>
        <li><strong>{"Netlify:"}</strong>{" website hosting and infrastructure."}</li>
        <li><strong>{"Vercel:"}</strong>{" domain DNS and website hosting during the hosting transition."}</li>
        <li><strong>{"Resend:"}</strong>{" delivery of account verification, password recovery and other necessary transactional emails."}</li>
        <li><strong>{"Paystack:"}</strong>{" payment processing, verification and payment-related support when live checkout is enabled."}</li>
      </ul>
      <p>{"Payment processors may have their own legal obligations and privacy practices. See "}<a href={"https://paystack.com/privacy"}>{"Paystack's privacy information"}</a>{" for details of its handling of payment information."}</p>
      <p>{"If you contact us through our Telegram support link, Telegram also handles that conversation under its own privacy terms."}</p>
      <p>{"Authorized technical maintainers may access systems only as required for maintenance, security or troubleshooting. We may also disclose information when legally required or to protect rights, investigate fraud or resolve legitimate claims. We do not make account records or private activity data publicly available."}</p>
      <h2>{"International processing"}</h2>
      <p>{"Our production Supabase project is hosted in Ireland. Our hosting, database, email and payment providers may process or store information outside Nigeria. When personal information is transferred internationally, we will assess the destination and arrange a lawful transfer basis and appropriate protections required under applicable data protection law. You may contact us for information about relevant safeguards."}</p>
      <h2>{"Retention and account closure"}</h2>
      <p>{"We retain account, membership and activity information while your account is active and while it is needed to provide the service."}</p>
      <div className="policy-table">
        <table>
          <thead><tr><th scope="col">{"Information"}</th><th scope="col">{"Retention"}</th></tr></thead>
          <tbody>
            <tr><th scope="row">{"Account and activity information"}</th><td>{"While the account is active; following a valid closure or deletion request, remove or anonymize information that is no longer needed, normally within 30 days, subject to lawful exceptions and backup cycles"}</td></tr>
            <tr><th scope="row">{"Support correspondence"}</th><td>{"Up to 12 months following resolution, unless a genuine ongoing complaint, claim, security need or legal obligation requires longer"}</td></tr>
            <tr><th scope="row">{"Routine technical and security logs"}</th><td>{"Up to 90 days, except records needed for an ongoing investigation or legal obligation"}</td></tr>
            <tr><th scope="row">{"Transaction, refund and accounting records"}</th><td>{"Retained only for the applicable statutory accounting and record-keeping period, or for unresolved payment disputes and legal claims; the applicable period depends on the operator’s obligations"}</td></tr>
            <tr><th scope="row">{"Disaster-recovery backups"}</th><td>{"Removed through regular backup rotation within 90 days, unless a lawful preservation requirement applies"}</td></tr>
          </tbody>
        </table>
      </div>
      <p>{"Where information must be kept after account closure, we restrict its use to the remaining lawful purpose and delete or anonymize it when that purpose ends. Payment providers may retain records under their separate legal obligations."}</p>
      <p>{"To request account closure or deletion, contact "}<strong>{"legitupdate6@gmail.com"}</strong>{". We may verify your identity before acting on the request."}</p>
      <h2>{"Security"}</h2>
      <p>{"We use appropriate technical and organizational safeguards, including HTTPS, restricted roles, private storage and access controls. Passwords are handled by the authentication system rather than being made available to support staff."}</p>
      <p>{"No internet service can guarantee absolute security. Please protect your password and report suspected unauthorized access. If a personal data breach occurs, we will assess it, take appropriate steps and notify affected individuals and the relevant authority where required by law."}</p>
      <h2>{"Children's privacy"}</h2>
      <p>{"Accounts and purchases are intended for adults aged 18 and above. Educational games may be enjoyed under adult supervision, without children creating accounts or providing personal details."}</p>
      <p>{"We do not intentionally collect personal information from children. If we learn that a child's personal information has been collected inappropriately, we will investigate, restrict its use and remove it where appropriate. Contact our privacy email if you believe this has happened."}</p>
      <h2>{"Your privacy rights"}</h2>
      <p>{"Subject to the conditions and exceptions of applicable law, you may request:"}</p>
      <ul>
        <li>{"Confirmation of whether we process your personal information and access to or a copy of it."}</li>
        <li>{"Correction of inaccurate or incomplete information."}</li>
        <li>{"Deletion of information when it is no longer lawfully required."}</li>
        <li>{"Restriction of processing or objection to certain uses."}</li>
        <li>{"Withdrawal of consent where consent is the basis of processing."}</li>
        <li>{"Data portability where applicable."}</li>
        <li>{"Human review and challenge of relevant automated decisions."}</li>
      </ul>
      <p>{"To exercise these rights, email "}<strong>{"legitupdate6@gmail.com"}</strong>{". We aim to acknowledge your request within two business days and respond within the applicable legal timeframe. We may request proportionate identity verification to prevent unauthorized disclosure. Withdrawing consent does not affect processing that was lawful before withdrawal."}</p>
      <p>{"You may also lodge a data protection complaint with the Nigeria Data Protection Commission. Its official website is "}<a href={"https://ndpc.gov.ng/"}>{"ndpc.gov.ng"}</a>{"."}</p>
      <h2>{"Updates and contact"}</h2>
      <p>{"We may update this notice to reflect changes to our service, providers, legal requirements or data practices. We will publish the effective date and notify users of material changes as appropriate."}</p>
      <p>{"For privacy questions or requests, contact "}<strong>{"legitupdate6@gmail.com"}</strong>{"."}</p>
      <p><Link href="/terms">Terms of Use</Link></p>
    </PolicyPage>
  );
}
